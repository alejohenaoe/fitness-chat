"""Fase L: límite de intentos de inicio de sesión y de registro."""
from datetime import timedelta

from django.test import RequestFactory, TestCase
from django.utils import timezone

from apps.users.models import LoginAttempt
from apps.users.throttle import client_ip, normalize_email, prune, record_attempt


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
