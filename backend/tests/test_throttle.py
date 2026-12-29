"""Fase L: límite de intentos de inicio de sesión y de registro."""
from datetime import timedelta

from django.test import RequestFactory, TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from apps.users.models import LoginAttempt
from apps.users.throttle import (
    LOCKOUT_MESSAGE, REGISTER_LIMIT_MESSAGE, client_ip, normalize_email, prune, record_attempt,
)
from .helpers import make_user


def _request(**meta):
    return RequestFactory().post("/api/v1/auth/login/", **meta)


class ClientIpTests(TestCase):
    """L.1: de dónde sale la IP (medido en producción el 2026-12-28)."""

    def test_uses_the_vercel_header(self):
        req = _request(HTTP_X_VERCEL_FORWARDED_FOR="186.83.1.2", REMOTE_ADDR="10.0.0.1")
        self.assertEqual(client_ip(req), "186.83.1.2")

    def test_ignores_other_headers_the_client_can_send(self):
        # x-forwarded-for y x-real-ip no se leen: solo la cabecera de Vercel o la conexión.
        req = _request(HTTP_X_FORWARDED_FOR="1.2.3.4", HTTP_X_REAL_IP="1.2.3.4", REMOTE_ADDR="186.83.1.2")
        self.assertEqual(client_ip(req), "186.83.1.2")

    def test_without_the_vercel_header_uses_the_connection(self):
        self.assertEqual(client_ip(_request(REMOTE_ADDR="127.0.0.1")), "127.0.0.1")

    def test_takes_the_first_of_several(self):
        req = _request(HTTP_X_VERCEL_FORWARDED_FOR="186.83.1.2, 76.76.21.21")
        self.assertEqual(client_ip(req), "186.83.1.2")

    def test_ipv6(self):
        req = _request(HTTP_X_VERCEL_FORWARDED_FOR="2800:e2:0:0::1")
        self.assertEqual(client_ip(req), "2800:e2::1")

    def test_invalid_values_give_none(self):
        for value in ("no-es-una-ip", "999.1.1.1", " ", "1.2.3.4; DROP TABLE"):
            self.assertIsNone(client_ip(_request(HTTP_X_VERCEL_FORWARDED_FOR=value, REMOTE_ADDR="")), value)


class NormalizeEmailTests(TestCase):
    def test_spaces_and_capitals(self):
        self.assertEqual(normalize_email("  Ana.Perez@Example.COM "), "ana.perez@example.com")

    def test_empty_or_missing(self):
        self.assertEqual(normalize_email(None), "")
        self.assertEqual(normalize_email(""), "")

    def test_not_a_string(self):
        self.assertEqual(normalize_email(12345), "12345")

    def test_long_values_are_cut(self):
        self.assertEqual(len(normalize_email("a" * 400)), 254)


class RecordAndPruneTests(TestCase):
    def test_record_saves_normalized_email_and_ip(self):
        row = record_attempt("login_failed", " Ana@Example.com", "186.83.1.2")
        row.refresh_from_db()
        self.assertEqual((row.kind, row.email, row.ip), ("login_failed", "ana@example.com", "186.83.1.2"))

    def test_record_without_ip(self):
        self.assertIsNone(record_attempt("login_failed", "ana@example.com", None).ip)

    def test_prune_deletes_only_older_than_one_day(self):
        now = timezone.now()
        old = LoginAttempt.objects.create(kind="login_failed", email="a@example.com",
                                          created_at=now - timedelta(days=1, minutes=1))
        recent = LoginAttempt.objects.create(kind="register", email="b@example.com",
                                             created_at=now - timedelta(hours=23))
        prune(now)
        self.assertFalse(LoginAttempt.objects.filter(pk=old.pk).exists())
        self.assertTrue(LoginAttempt.objects.filter(pk=recent.pk).exists())

    def test_recording_cleans_old_rows(self):
        LoginAttempt.objects.create(kind="login_failed", email="a@example.com",
                                    created_at=timezone.now() - timedelta(days=3))
        record_attempt("login_failed", "b@example.com", "186.83.1.2")
        self.assertEqual(list(LoginAttempt.objects.values_list("email", flat=True)), ["b@example.com"])

    def test_admin_is_read_only(self):
        from django.contrib.auth.models import User
        admin = User.objects.create_superuser("admin", "admin@example.com", "x")
        self.client.force_login(admin)
        record_attempt("login_failed", "ana@example.com", "186.83.1.2")
        self.assertEqual(self.client.get("/admin/users/loginattempt/").status_code, 200)
        self.assertEqual(self.client.get("/admin/users/loginattempt/add/").status_code, 403)


@override_settings(LOGIN_FAILURE_LIMIT_EMAIL=5, LOGIN_FAILURE_LIMIT_IP=20, LOGIN_FAILURE_WINDOW_MINUTES=15)
class LoginLimitTests(TestCase):
    """L.2: 5 fallos por correo o 20 por IP en 15 minutos → 429 durante la espera."""

    def setUp(self):
        make_user(email="ana@example.com", password="clave-buena")

    def _login(self, email="ana@example.com", password="mala", ip="186.83.1.2"):
        return APIClient().post("/api/v1/auth/login/", {"email": email, "password": password}, format="json",
                                HTTP_X_VERCEL_FORWARDED_FOR=ip)

    def _fail(self, n, **kw):
        for _ in range(n):
            self.assertEqual(self._login(**kw).status_code, 401)

    def test_wrong_password_keeps_its_401(self):
        resp = self._login()
        self.assertEqual(resp.status_code, 401)
        self.assertEqual(resp.json(), {"error": "Credenciales invalidas"})

    def test_four_failures_still_let_you_in(self):
        self._fail(4)
        self.assertEqual(self._login(password="clave-buena").status_code, 200)

    def test_five_failures_block_even_the_right_password(self):
        self._fail(5)
        resp = self._login(password="clave-buena")
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(resp.json(), {"detail": LOCKOUT_MESSAGE})
        self.assertEqual(LOCKOUT_MESSAGE, "Demasiados intentos. Espera 15 minutos e intenta de nuevo.")

    def test_blocked_attempts_are_not_counted(self):
        self._fail(5)
        for _ in range(3):
            self.assertEqual(self._login().status_code, 429)
        self.assertEqual(LoginAttempt.objects.count(), 5)

    def test_block_ends_when_the_window_passes(self):
        self._fail(5)
        LoginAttempt.objects.update(created_at=timezone.now() - timedelta(minutes=16))
        self.assertEqual(self._login(password="clave-buena").status_code, 200)

    def test_a_success_clears_the_failures(self):
        self._fail(4)
        self.assertEqual(self._login(password="clave-buena").status_code, 200)
        self.assertEqual(LoginAttempt.objects.count(), 0)
        self._fail(4)
        self.assertEqual(self._login(password="clave-buena").status_code, 200)

    def test_unknown_email_gets_the_same_answers(self):
        # No revela si el correo existe: 401 iguales y el mismo 429.
        for _ in range(5):
            resp = self._login(email="nadie@example.com")
            self.assertEqual((resp.status_code, resp.json()), (401, {"error": "Credenciales invalidas"}))
        self.assertEqual(self._login(email="nadie@example.com").json(), {"detail": LOCKOUT_MESSAGE})

    def test_capitals_and_spaces_count_as_the_same_email(self):
        for email in ("ana@example.com", "ANA@example.com", " Ana@Example.com ", "ana@EXAMPLE.com", "ana@example.com"):
            self._login(email=email)
        self.assertEqual(self._login(password="clave-buena").status_code, 429)

    def test_other_users_are_not_affected_by_one_email(self):
        make_user(email="luis@example.com", password="otra-clave")
        self._fail(5)
        resp = self._login(email="luis@example.com", password="otra-clave", ip="181.50.9.9")
        self.assertEqual(resp.status_code, 200)

    def test_twenty_failures_from_one_ip_block_that_ip(self):
        for i in range(20):
            self.assertEqual(self._login(email=f"prueba{i}@example.com").status_code, 401)
        self.assertEqual(self._login(password="clave-buena").status_code, 429)
        # Desde otra IP, la cuenta entra (su correo no tiene fallos).
        self.assertEqual(self._login(password="clave-buena", ip="181.50.9.9").status_code, 200)

    def test_failures_save_email_and_ip(self):
        self._login(email=" Ana@Example.com")
        row = LoginAttempt.objects.get()
        self.assertEqual((row.kind, row.email, row.ip), ("login_failed", "ana@example.com", "186.83.1.2"))

    @override_settings(LOGIN_FAILURE_LIMIT_EMAIL=0, LOGIN_FAILURE_LIMIT_IP=0)
    def test_zero_turns_the_limit_off(self):
        self._fail(25)
        self.assertEqual(self._login(password="clave-buena").status_code, 200)

    def test_without_email_only_the_ip_counts(self):
        for _ in range(6):
            self.assertEqual(APIClient().post("/api/v1/auth/login/", {"password": "x"}, format="json",
                                              HTTP_X_VERCEL_FORWARDED_FOR="186.83.1.2").status_code, 401)


@override_settings(LOGIN_FAILURE_LIMIT_EMAIL=5, LOGIN_FAILURE_LIMIT_IP=20, LOGIN_FAILURE_WINDOW_MINUTES=15)
class AdminLoginLimitTests(TestCase):
    """L.3: el panel de administración usa el mismo contador (L4)."""

    def setUp(self):
        from django.contrib.auth.models import User
        User.objects.create_superuser("admin", "admin@example.com", "clave-admin")

    def _admin_login(self, password="mala", username="admin", ip="186.83.1.2"):
        from django.test import Client
        return Client().post("/admin/login/?next=/admin/", {"username": username, "password": password},
                             HTTP_X_VERCEL_FORWARDED_FOR=ip)

    def test_right_password_still_works(self):
        resp = self._admin_login(password="clave-admin")
        self.assertEqual(resp.status_code, 302)
        self.assertEqual(resp["Location"], "/admin/")

    def test_wrong_password_shows_the_usual_error_and_counts(self):
        resp = self._admin_login()
        self.assertEqual(resp.status_code, 200)
        self.assertNotContains(resp, LOCKOUT_MESSAGE)
        self.assertEqual(LoginAttempt.objects.get().email, "admin")

    def test_five_failures_block_even_the_right_password(self):
        for _ in range(5):
            self._admin_login()
        resp = self._admin_login(password="clave-admin")
        self.assertEqual(resp.status_code, 200)
        self.assertContains(resp, LOCKOUT_MESSAGE)
        self.assertNotIn("_auth_user_id", resp.wsgi_request.session)
        self.assertEqual(LoginAttempt.objects.count(), 5)

    def test_a_real_login_clears_the_failures(self):
        for _ in range(4):
            self._admin_login()
        self.assertEqual(self._admin_login(password="clave-admin").status_code, 302)
        self.assertEqual(LoginAttempt.objects.count(), 0)

    def test_an_empty_password_does_not_clear_the_failures(self):
        for _ in range(4):
            self._admin_login()
        self._admin_login(password="")
        self.assertEqual(LoginAttempt.objects.count(), 4)
        self._admin_login()
        self.assertContains(self._admin_login(password="clave-admin"), LOCKOUT_MESSAGE)

    def test_a_user_without_admin_access_counts_as_a_failure(self):
        make_user(email="ana@example.com", password="clave-buena")
        resp = self._admin_login(username="ana@example.com", password="clave-buena")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(LoginAttempt.objects.get().email, "ana@example.com")

    def test_api_and_admin_share_the_ip_counter(self):
        for i in range(19):
            APIClient().post("/api/v1/auth/login/", {"email": f"p{i}@example.com", "password": "x"}, format="json",
                             HTTP_X_VERCEL_FORWARDED_FOR="186.83.1.2")
        self._admin_login(username="otro")
        self.assertContains(self._admin_login(password="clave-admin"), LOCKOUT_MESSAGE)



@override_settings(REGISTER_LIMIT_IP=5)
class RegisterLimitTests(TestCase):
    """L.4: máximo 5 cuentas nuevas por IP en 24 horas (L5)."""

    def _register(self, i, ip="186.83.1.2", **extra):
        return APIClient().post("/api/v1/auth/register/", {"name": "Prueba", "email": f"cuenta{i}@example.com",
                                                          "password": "clave-segura", **extra},
                                format="json", HTTP_X_VERCEL_FORWARDED_FOR=ip)

    def test_five_accounts_are_allowed_and_the_sixth_is_not(self):
        from django.contrib.auth.models import User
        for i in range(5):
            self.assertEqual(self._register(i).status_code, 200)
        resp = self._register(5)
        self.assertEqual(resp.status_code, 429)
        self.assertEqual(resp.json(), {"detail": REGISTER_LIMIT_MESSAGE})
        self.assertFalse(User.objects.filter(username="cuenta5@example.com").exists())

    def test_saves_email_and_ip_of_each_new_account(self):
        self._register(0)
        row = LoginAttempt.objects.get()
        self.assertEqual((row.kind, row.email, row.ip), ("register", "cuenta0@example.com", "186.83.1.2"))

    def test_failed_registrations_do_not_count(self):
        for i in range(8):
            self.assertEqual(self._register(i, name="").status_code, 400)
        self.assertEqual(self._register(99).status_code, 200)

    def test_another_ip_can_still_register(self):
        for i in range(5):
            self._register(i)
        self.assertEqual(self._register(5, ip="181.50.9.9").status_code, 200)

    def test_the_limit_resets_after_24_hours(self):
        for i in range(5):
            self._register(i)
        LoginAttempt.objects.update(created_at=timezone.now() - timedelta(hours=24, minutes=1))
        self.assertEqual(self._register(5).status_code, 200)

    def test_login_failures_do_not_count_as_accounts(self):
        for i in range(10):
            APIClient().post("/api/v1/auth/login/", {"email": f"x{i}@example.com", "password": "x"}, format="json",
                             HTTP_X_VERCEL_FORWARDED_FOR="186.83.1.2")
        self.assertEqual(self._register(0).status_code, 200)

    @override_settings(REGISTER_LIMIT_IP=0)
    def test_zero_turns_the_limit_off(self):
        for i in range(7):
            self.assertEqual(self._register(i).status_code, 200)
