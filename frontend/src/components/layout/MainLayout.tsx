import { Fragment, useEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { NAV_ITEMS } from '../../constants/navigation';
import { Wordmark } from '../brand/Logo';
import { CapiTabSlot, TAB_BAR_ROW, useSyncGordito } from '../capi/CapiCompanion';
import { CapiLeadAndCelebration } from '../capi/CapiMoments';
import { useAppStore } from '../../stores/useAppStore';
import { useCapi } from '../../stores/useCapi';
import { useCapiPrefs } from '../../stores/useCapiPrefs';
import { useIsDesktop } from '../../hooks/useScreen';

/** En la barra de abajo, Capi va después de las dos primeras pestañas (Hoy y Progreso). */
const CAPI_AFTER = 2;

const touch = () => useCapi.getState().touch();

export const MainLayout = () => {
  const desktop = useIsDesktop();

  // Capi saluda la primera vez que ve una sesión (al entrar, al registrarse o al abrir con la sesión guardada).
  const userId = useAppStore((s) => s.user?.id);
  const greetedFor = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (userId == null || greetedFor.current === userId) return;
    greetedFor.current = userId;
    useCapi.getState().play('saluda');
  }, [userId]);

  // Gordito (regla de la V2b) y las preferencias de Capi guardadas en el navegador.
  useSyncGordito(userId != null);
  useEffect(() => {
    useCapiPrefs.getState().load();
  }, []);

  // Capi camina al cambiar de sección (no al abrir la app). Un día del Diario sigue siendo Diario.
  const section = useLocation().pathname.split('/')[1] ?? '';
  const lastSection = useRef(section);
  useEffect(() => {
    if (section !== lastSection.current) useCapi.getState().play('camina');
    lastSection.current = section;
  }, [section]);

  // Cada toque o tecla cuenta para que Capi no se duerma.
  useEffect(() => {
    window.addEventListener('keydown', touch);
    return () => window.removeEventListener('keydown', touch);
  }, []);

  useEffect(() => {
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isIOS) return;

    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => document.documentElement.style.setProperty('--app-height', `${vv.height}px`);
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, []);

  return (
    // overflow-clip: la página nunca hace scroll; cada sección tiene el suyo (el de <main> o el del chat).
    <div
      className="relative flex flex-col overflow-clip bg-paper text-ink lg:flex-row"
      style={{ height: 'var(--app-height, 100dvh)' }}
      onPointerDown={touch}
    >
      {/* Barra lateral: solo escritorio */}
      <aside className="hidden w-56 flex-none flex-col border-r border-line px-3 pb-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] lg:flex">
        <div className="mb-6 px-3">
          <Wordmark size={28} />
        </div>
        {/* Capi arriba del menú: aquí destaca y se ven sus acciones (en computador no hay barra de abajo). */}
        {desktop && (
          <div className="mb-6">
            <CapiTabSlot place="side" />
          </div>
        )}
        <nav aria-label="Secciones" className="flex flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-full px-3 py-2 text-[15px] font-semibold transition-colors ${
                  isActive ? 'bg-volt text-ink' : 'text-muted hover:bg-line-2 hover:text-ink'
                }`
              }
            >
              <Icon className="h-[22px] w-[22px]" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      {/* relative: lo que va en posición absoluta (p. ej. los textos para lector de pantalla de los
          recibos) se ubica dentro de <main> y no alarga la página (scroll infinito en la barra lateral). */}
      <main className="relative min-h-0 flex-1 overflow-y-auto pt-[env(safe-area-inset-top)] lg:pt-0">
        <Outlet />
      </main>

      {/* Barra de pestañas: celular y tablet */}
      <nav
        aria-label="Secciones"
        className="relative grid flex-none grid-cols-5 border-t border-line bg-paper px-1.5 pt-1.5 pb-[max(env(safe-area-inset-bottom),16px)] lg:hidden"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon }, index) => (
          <Fragment key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-[3px] py-1 text-[11.5px] font-semibold ${isActive ? 'text-ink' : 'text-muted'}`
              }
              style={{ minHeight: TAB_BAR_ROW }}
            >
              {({ isActive }) => (
                <>
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 ${isActive ? 'bg-volt' : ''}`}>
                    <Icon className="h-[22px] w-[22px]" />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
            {/* Capi en el centro, entre Progreso y Diario (como en la app). */}
            {index === CAPI_AFTER - 1 && !desktop && <CapiTabSlot place="bar" />}
          </Fragment>
        ))}
      </nav>

      {/* Comer, anotar, correr y la celebración grande, encima de todo (también de la barra). */}
      <CapiLeadAndCelebration />
    </div>
  );
};
