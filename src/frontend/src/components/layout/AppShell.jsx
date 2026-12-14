import { useEffect, useState } from 'react';
import {
  Upload,
  BarChart3,
  Sparkles,
  Clock,
  User,
  Settings,
  Menu,
  X,
  LogOut,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { Link, useRouter } from '../../lib/router.jsx';
import { useAppState } from '../../context/AppStateContext.jsx';
import { APP_CONFIG } from '../../config/env.js';
import { Badge } from '../ui/index.js';
import { Avatar } from '../ui/Kit.jsx';
import { useT } from '../../lib/i18n.jsx';

function Brand({ compact = false }) {
  const { t } = useT();
  return (
    <Link to="/" className="flex items-center gap-3">
      <img
        src="/logo.png"
        alt=""
        className={compact ? 'h-9 w-9 rounded-full' : 'h-11 w-11 rounded-full'}
      />
      <div className="leading-tight">
        <span className="block text-[17px] font-bold tracking-tight text-ink">Career Copilot</span>
        {!compact && <span className="block text-xs text-slate-400">{t('AI career & salary')}</span>}
      </div>
    </Link>
  );
}

export function AppShell({ activeRoute, children }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, authConfigured, activeAnalysis, signOut, profilePhoto } = useAppState();
  const { navigate } = useRouter();
  const { t } = useT();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileMenuOpen]);

  const currentId = activeAnalysis ? encodeURIComponent(activeAnalysis.analysisId) : null;
  // Results and the Copilot open the current analysis; with none yet they lead to History to pick one
  const nav = [
    { id: 'analyze', label: 'New analysis', to: '/analyze', icon: Upload },
    { id: 'results', label: 'Results', to: currentId ? `/results/${currentId}` : '/history', icon: BarChart3 },
    { id: 'prepare', label: 'Application Copilot', to: currentId ? `/prepare/${currentId}` : '/history', icon: Sparkles },
    { id: 'history', label: 'History', to: '/history', icon: Clock },
    { id: 'account', label: 'Profile', to: '/account', icon: User },
    { id: 'settings', label: 'Settings', to: '/settings', icon: Settings },
  ];

  const renderNav = (onNavigate) => (
    <div className="space-y-1">
      <p className="px-3 pb-2 text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">{t('Menu')}</p>
      {nav.map((item) => {
        const Icon = item.icon;
        const isActive = activeRoute === item.id;
        return (
          <Link
            key={item.id}
            to={item.to}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-colors ${
              isActive
                ? 'bg-brand-50 font-semibold text-brand-600'
                : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
            }`}
          >
            <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            <span>{t(item.label)}</span>
          </Link>
        );
      })}
    </div>
  );

  const renderFooter = (onNavigate) => (
    <div className="space-y-4 p-5">
      <div className="rounded-2xl border border-transparent bg-night p-4 text-white dark:border-slate-200">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-300" aria-hidden="true" />
          <span className="text-sm font-semibold">{t('Private & secure')}</span>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
          {t('Your CV is stored privately on AWS S3 and never shared.')}
        </p>
      </div>

      {!authConfigured && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
          <b>{t('Preview mode:')}</b> {APP_CONFIG.isApiConfigured ? t('API connected') : t('API URL not configured')}
        </div>
      )}

      {user ? (
        <div className="flex items-center gap-3">
          <Link to="/account" onClick={onNavigate} aria-label={t('Profile')}><Avatar name={user.name} photo={profilePhoto} size={40} /></Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              signOut();
              navigate('/login');
            }}
            aria-label={t('Sign out')}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-ink"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <Link
          to="/login"
          onClick={onNavigate}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          <span>{t('Sign in')}</span>
        </Link>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('Skip to main content')}
      </a>

      {/* Desktop sidebar */}
      <aside
        aria-label={t('Primary navigation')}
        className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-e border-slate-200 bg-surface lg:flex"
      >
        <div className="px-6 pt-7 pb-8">
          <Brand />
        </div>
        <nav className="flex-1 overflow-y-auto px-4">{renderNav()}</nav>
        {renderFooter()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <Brand compact />
          <div className="flex items-center gap-2">
            {activeAnalysis?.isDemoData && <Badge tone="warning">{t('Demo')}</Badge>}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileMenuOpen ? t('Close navigation menu') : t('Open navigation menu')}
              className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="fixed inset-0 bg-night/50" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
            <aside
              id="mobile-nav-drawer"
              aria-label={t('Mobile navigation')}
              className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-xl"
            >
              <div className="flex items-center justify-between px-5 py-5">
                <Brand compact />
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label={t('Close navigation menu')}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto px-4">{renderNav(() => setMobileMenuOpen(false))}</nav>
              {renderFooter(() => setMobileMenuOpen(false))}
            </aside>
          </div>
        )}

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-9">
          {children}
        </main>

        <footer className="px-6 py-5 text-xs text-slate-400 lg:px-10">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2">
            <span>Career Copilot &middot; {t('Guidance and estimates are informational only.')}</span>
            <span>{t('Scores and salary ranges are estimates, not guarantees.')}</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
