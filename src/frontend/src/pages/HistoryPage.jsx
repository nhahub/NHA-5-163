import { useEffect, useMemo, useState } from 'react';
import { FileText, Target, Coins, TrendingUp, TrendingDown, Minus, Search, Briefcase, ArrowRight, Trash2, Plus, FlaskConical } from 'lucide-react';
import { Link } from '../lib/router.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { APP_CONFIG } from '../config/env.js';
import { deleteAnalysis, listAnalysisHistory } from '../services/analysisApi.js';
import { Alert, Card, Skeleton } from '../components/ui/index.js';
import { IconTile, PageHeader, matchColor } from '../components/ui/Kit.jsx';
import { formatDate, useT } from '../lib/i18n.jsx';
import { computeMatchProgress } from '../utils/progress.js';

const num = (n) => (Number.isFinite(n) ? Math.round(n).toLocaleString('en-US') : '—');

function Stat({ icon, tone, label, value, note, valueClass = '' }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <IconTile icon={icon} tone={tone} size={48} />
      <div className="min-w-0">
        <p className="text-xs text-slate-400">{label}</p>
        <p className="flex flex-wrap items-baseline gap-x-2 truncate">
          <span className={`text-2xl font-extrabold tracking-tight ${valueClass}`}>{value}</span>
          {note && <span className="truncate text-xs text-slate-500">{note}</span>}
        </p>
      </div>
    </Card>
  );
}

/** Change of the match score versus the previous analysis of the same job. */
function DeltaBadge({ value, t }) {
  const up = value > 0;
  const down = value < 0;
  const Icon = up ? TrendingUp : down ? TrendingDown : Minus;
  const tone = up
    ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
    : down
      ? 'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]'
      : 'border-slate-200 bg-slate-50 text-slate-500';
  return (
    <span title={t('Change since the previous analysis of this job')}
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span dir="ltr">{up ? `+${value}` : down ? `−${Math.abs(value)}` : value}</span>
      <span className="font-medium opacity-70">{t('pts')}</span>
    </span>
  );
}

export function HistoryPage() {
  const { authToken, removeAnalyses } = useAppState();
  const [state, setState] = useState({ loading: true, configured: true, isDemoData: false, items: [] });
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [confirmId, setConfirmId] = useState(null);
  const [demo, setDemo] = useState(false);
  const { t, lang } = useT();

  useEffect(() => {
    let alive = true;
    (async () => {
      setState((s) => ({ ...s, loading: true }));
      try {
        const res = await listAnalysisHistory({ token: authToken, useDemoMode: demo });
        if (alive) setState({ loading: false, ...res });
      } catch (e) {
        if (alive) {
          setError(t(e?.message || 'Could not load your history.'));
          setState((s) => ({ ...s, loading: false }));
        }
      }
    })();
    return () => { alive = false; };
  }, [authToken, demo]);

  const items = state.items;
  const stats = useMemo(() => {
    if (!items.length) return null;
    const now = new Date();
    const thisMonth = items.filter((i) => { const d = new Date(i.createdAt); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).length;
    const best = items.reduce((b, i) => ((i.matchScore ?? -1) > (b.matchScore ?? -1) ? i : b), items[0]);
    const top = items.reduce((b, i) => ((i.salary?.average ?? -1) > (b.salary?.average ?? -1) ? i : b), items[0]);
    return { thisMonth, best, top };
  }, [items]);

  const progress = useMemo(() => computeMatchProgress(items), [items]);
  const imp = progress.summary;

  // Same bands as the match engine: Strong 75+, Good 50–74, Needs work below 50
  const band = (i) => {
    const label = String(i.matchLabel || '').toLowerCase();
    const sc = Number(i.matchScore);
    if (label.startsWith('strong') || sc >= 75) return 'strong';
    if (label.startsWith('good') || sc >= 50) return 'good';
    return 'work';
  };
  const searched = items.filter((i) => !query.trim() || (i.jobTitle || '').toLowerCase().includes(query.trim().toLowerCase()));
  const counts = searched.reduce((c, i) => ({ ...c, [band(i)]: (c[band(i)] || 0) + 1 }), { all: searched.length });
  const shown = filter === 'all' ? searched : searched.filter((i) => band(i) === filter);

  const remove = async (id) => {
    if (confirmId !== id) { setConfirmId(id); return; }
    try {
      await deleteAnalysis(id, { token: authToken });
      removeAnalyses([id]);
      setState((s) => ({ ...s, items: s.items.filter((i) => i.analysisId !== id) }));
    } catch (e) {
      setError(t(e?.message || 'Could not delete this analysis.'));
    } finally {
      setConfirmId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('History')}
        subtitle={t('All your past analyses — reopen any report.')}
        actions={
          <Link to="/analyze" className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(79,70,229,0.8)] hover:bg-brand-700">
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('New analysis')}
          </Link>
        }
      />
      {error && <Alert variant="error" className="mb-5">{error}</Alert>}
      {state.isDemoData && <Alert variant="warning" className="mb-5">{t('Sample history — not real data.')}</Alert>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={FileText} tone="brand" label={t('Analyses')} value={items.length} note={stats ? t('{n} this month', { n: stats.thisMonth }) : ''} />
        <Stat icon={Target} tone="teal" label={t('Best match')} value={stats?.best?.matchScore != null ? `${stats.best.matchScore}%` : '—'} note={stats?.best?.jobTitle} />
        <Stat icon={Coins} tone="amber" label={t('Highest typical salary')} value={stats?.top?.salary?.average ? t('EGP {n}', { n: num(stats.top.salary.average) }) : '—'} note={t('/ month')} />
        <Stat icon={TrendingUp} tone="violet" label={t('Match improvement')}
          value={imp ? t('{d} pts', { d: `${imp.delta > 0 ? '+' : ''}${imp.delta}` }) : '—'}
          valueClass={imp ? (imp.delta > 0 ? 'text-[#0D9488]' : imp.delta < 0 ? 'text-[#E11D48]' : '') : ''}
          note={imp ? t('{job}: {a}% → {b}%', { job: imp.jobTitle || t('same job'), a: imp.from, b: imp.to }) : t('Analyse the same job again with an updated CV')} />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <label htmlFor="hsearch" className="sr-only">{t('Search job titles')}</label>
            <input id="hsearch" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search job titles…')}
              className="w-full rounded-xl border border-slate-300 bg-surface py-3 pe-3 ps-10 text-sm focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none" />
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t('Filter')}>
            {[['all', 'All'], ['strong', 'Strong match'], ['good', 'Good match'], ['work', 'Needs work']].map(([id, l]) => (
              <button key={id} type="button" role="radio" aria-checked={filter === id} onClick={() => setFilter(id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium ${filter === id ? 'border-brand-600 bg-brand-50 text-brand-600' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                {t(l)}
                <span className={`rounded-full px-1.5 text-xs ${filter === id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'}`}>{counts[id] || 0}</span>
              </button>
            ))}
          </div>
        </div>

        {state.loading ? (
          <div className="space-y-3 p-6 pt-0">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-16" />)}</div>
        ) : !state.configured && !state.isDemoData ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t('History needs the live API.')}{' '}
            {APP_CONFIG.enableDevDemo && (
              <button type="button" onClick={() => setDemo(true)} className="inline-flex items-center gap-1 font-semibold text-brand-600"><FlaskConical className="h-4 w-4" aria-hidden="true" />{t('Show sample history')}</button>
            )}
          </div>
        ) : shown.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-semibold">{!items.length ? t('No analyses yet') : filter === 'strong' ? t('No strong matches yet') : t('No analyses match this filter')}</p>
            <p className="mt-1 text-sm text-slate-500">
              {!items.length ? t('Your reports will appear here after your first analysis.')
                : filter === 'strong' ? t('A strong match means 75% or more of the skills match. Close your skill gaps, update your CV and analyse the job again.')
                : t('Try another search or filter.')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-start text-sm">
              <thead className="bg-slate-50 text-[11px] font-bold tracking-widest text-slate-400 uppercase [&_th]:text-start">
                <tr>
                  <th className="px-6 py-4">{t('Job')}</th>
                  <th className="px-4 py-4">{t('Date')}</th>
                  <th className="px-4 py-4">{t('Match')}</th>
                  <th className="px-4 py-4">{t('Salary range (EGP / month)')}</th>
                  <th className="px-6 py-4"><span className="sr-only">{t('Actions')}</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {shown.map((i) => (
                  <tr key={i.analysisId} className="hover:bg-slate-50/60">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <IconTile icon={Briefcase} tone="slate" size={40} />
                        <div>
                          <p className="font-semibold">{i.jobTitle || t('Role analysis')}</p>
                          <p className="text-xs text-slate-400">{[i.location && t(i.location), i.level && t(i.level)].filter(Boolean).join(' · ') || '—'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-600">{formatDate(i.createdAt, lang)}</td>
                    <td className="px-4 py-4">
                      {i.matchScore != null ? (
                        <div className="flex items-center gap-3 whitespace-nowrap">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${i.matchScore}%`, background: matchColor(i.matchScore) }} /></div>
                          <span className="font-semibold">{i.matchScore}%</span>
                          {progress.byId[i.analysisId] != null && <DeltaBadge value={progress.byId[i.analysisId]} t={t} />}
                        </div>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-4 text-slate-600">{i.salary ? `${num(i.salary.min)} – ${num(i.salary.max)}` : '—'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <Link to={`/results/${encodeURIComponent(i.analysisId)}`} className="inline-flex items-center gap-1.5 font-semibold text-brand-600 hover:text-brand-700">
                          {t('Open report')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        {!state.isDemoData && (
                          <button type="button" onClick={() => remove(i.analysisId)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold ${confirmId === i.analysisId ? 'bg-[#FFE4E6] text-[#BE123C]' : 'text-slate-400 hover:bg-slate-100 hover:text-[#BE123C]'}`}
                            aria-label={confirmId === i.analysisId ? t('Confirm delete') : t('Delete {x}', { x: i.jobTitle || t('analysis') })}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" />{confirmId === i.analysisId && t('Confirm')}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
