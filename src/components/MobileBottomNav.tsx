import { Link, useLocation } from 'react-router-dom';
import { Home, ListOrdered, Radio, Shield, Star } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import type { TranslationKey } from '../lib/i18n';

const TABS: Array<{ to: string; key: TranslationKey | null; fallback: string; icon: typeof Home }> = [
  { to: '/', key: 'navHome', fallback: 'Inicio', icon: Home },
  { to: '/directo', key: 'navLive', fallback: 'Directo', icon: Radio },
  { to: '/clasificaciones', key: 'navStandings', fallback: 'Tablas', icon: ListOrdered },
  { to: '/equipos', key: 'navTeams', fallback: 'Equipos', icon: Shield },
  { to: '/favoritos', key: 'navFavorites', fallback: 'Favoritos', icon: Star },
];

export function MobileBottomNav() {
  const { pathname } = useLocation();
  const { t } = useLocale();

  return (
    <nav
      aria-label="Navegación móvil"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 min-h-[56px] pb-[env(safe-area-inset-bottom)] bg-[#05080f]/95 backdrop-blur-md border-t border-[#1d2c4a]"
    >
      <div className="grid grid-cols-5 h-full">
        {TABS.map((tab) => {
          const active =
            tab.to === '/'
              ? pathname === '/'
              : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
          const Icon = tab.icon;
          const label = tab.key ? t(tab.key) : tab.fallback;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                active ? 'text-[#f5c451]' : 'text-slate-400 hover:text-white'
              }`}
            >
              {active && (
                <span className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-gradient-to-r from-[#0066ff] to-[#f5c451]" />
              )}
              <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#00a3ff]' : ''}`} />
              <span className="truncate max-w-[68px]">{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
