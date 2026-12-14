import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mail, MessageSquare, BookOpen, RefreshCw, X, Plus, ShieldCheck, Sparkles, Copy, Download,
  Check, FileText, Loader2, Clock, Target, Coins, ThumbsUp, Lightbulb, Wand2,
} from 'lucide-react';
import { Link } from '../lib/router.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { APP_CONFIG } from '../config/env.js';
import { generateAnswerFeedback, generateCoverLetter, generateInterviewQuestions, generateSkillPlan, getAnalysisResult } from '../services/analysisApi.js';
import { loadPlanProgress, loadPractice, savePlanProgress, savePractice } from '../lib/preferences.js';
import { useT } from '../lib/i18n.jsx';
import { GuideDialog, GuideList } from '../components/guides/GuideDialog.jsx';
import { guideIdFromSource } from '../content/guides.js';
import { Alert, Card, Skeleton } from '../components/ui/index.js';
import { Bar, Chip, IconTile, PageHeader, SegTabs } from '../components/ui/Kit.jsx';

const TABS = [
  { id: 'cover', label: 'Cover letter', icon: Mail },
  { id: 'interview', label: 'Interview prep', icon: MessageSquare },
  { id: 'plan', label: 'Skill plan', icon: BookOpen },
];
const CATEGORY_TONE = { technical: 'brand', 'your cv': 'matched', behavioural: 'partial', behavioral: 'partial', gap: 'missing' };
const sourceName = (s) => String(s?.title || s?.name || s?.uri || s?.location || s || '').split('/').pop();

function BedrockNote() {
  const { t } = useT();
  return (
    <div className="rounded-2xl bg-[#F3E8FF] p-4 dark:bg-brand-50">
      <p className="flex items-center gap-2 text-sm font-semibold text-[#7E22CE] dark:text-brand-300">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" /> {t('Generated with Amazon Bedrock')}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        {t('Guardrails block personal data and unsafe content. Always review AI text before you send it.')}
      </p>
    </div>
  );
}

function Sources({ sources, onOpen }) {
  const { t } = useT();
  const names = [...new Set((sources || []).map(sourceName).filter(Boolean))];
  if (!names.length) return null;
  return (
    <Card className="p-5">
      <p className="text-sm font-bold">{t('Knowledge base sources')}</p>
      <ul className="mt-3 space-y-2">
        {names.map((n) => {
          const id = guideIdFromSource(n);
          return (
            <li key={n}>
              {id ? (
                <button type="button" onClick={() => onOpen(id)} className="flex items-center gap-2 text-xs font-medium text-brand-600 hover:underline">
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />{n}
                </button>
              ) : (
                <span className="flex items-center gap-2 text-xs text-slate-500"><FileText className="h-3.5 w-3.5" aria-hidden="true" />{n}</span>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

const VERDICT = { strong: ['Strong answer', 'matched'], good: ['Good start', 'brand'], weak: ['Needs work', 'partial'] };

/** Feedback card under a practice answer. */
function Feedback({ fb, onUse }) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  const [label, tone] = VERDICT[fb.verdict] || VERDICT.good;
  const color = fb.score >= 8 ? '#0D9488' : fb.score >= 5 ? '#4F46E5' : '#D97706';
  return (
    <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-4" aria-live="polite">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-2xl font-extrabold" style={{ color }}>{fb.score}<span className="text-sm font-semibold text-slate-400">/10</span></span>
        <Chip tone={tone} className="!py-0.5 !text-xs">{t(label)}</Chip>
        <span className="ms-auto text-[11px] text-slate-400">{fb.source === 'ai' ? t('AI feedback · Amazon Bedrock') : t('Quick check · AI feedback unavailable right now')}</span>
      </div>
      <Bar value={fb.score * 10} color={color} className="mt-3" />
      {fb.strengths.length > 0 && (
        <div className="mt-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#0F766E]"><ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />{t('What works')}</p>
          <ul className="mt-1.5 space-y-1 text-sm text-slate-600">{fb.strengths.map((x, i) => <li key={i} className="flex gap-2"><Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9488]" aria-hidden="true" />{x}</li>)}</ul>
        </div>
      )}
      {fb.improvements.length > 0 && (
        <div className="mt-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-[#B45309]"><Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />{t('How to improve')}</p>
          <ul className="mt-1.5 space-y-1 text-sm text-slate-600">{fb.improvements.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D97706]" />{x}</li>)}</ul>
        </div>
      )}
      {fb.improvedAnswer && (
        <div className="mt-4">
          <button type="button" onClick={() => setShow(!show)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
            <Wand2 className="h-4 w-4" aria-hidden="true" />{show ? t('Hide the stronger version') : t('Show a stronger version')}
          </button>
          {show && (
            <div className="mt-2 rounded-xl bg-surface p-3 text-sm leading-relaxed text-slate-600">
              <p className="whitespace-pre-line">{fb.improvedAnswer}</p>
              <button type="button" onClick={() => onUse(fb.improvedAnswer)} className="mt-2 text-xs font-semibold text-brand-600 hover:underline">{t('Use this as my answer')}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GenerateEmpty({ icon, title, text, busy, onClick, label }) {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 px-6 py-14 text-center">
      <IconTile icon={icon} tone="brand" size={52} />
      <p className="mt-4 font-bold">{t(title)}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{t(text)}</p>
      <button type="button" onClick={onClick} disabled={busy}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        {busy ? t('Writing…') : t(label)}
      </button>
    </div>
  );
}

export function PreparationPage({ routeId }) {
  const { authToken, analysesById, activeAnalysis, saveAnalysis, updateAnalysisFields } = useAppState();
  const { t, lang } = useT();
  const [guide, setGuide] = useState(null);
  const targetId = routeId || activeAnalysis?.analysisId || null;
  const cached = targetId ? analysesById[targetId] : null;
  const [analysis, setAnalysis] = useState(cached);
  const [loading, setLoading] = useState(Boolean(targetId && !cached));
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab');
    return t === 'interview' || t === 'plan' ? t : 'cover';
  });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [tone, setTone] = useState('professional');
  const [letter, setLetter] = useState(cached?.coverLetter || '');
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(0);
  const [practice, setPractice] = useState(() => (targetId ? loadPractice(targetId) : {}));
  const [editing, setEditing] = useState({});
  const [checking, setChecking] = useState('');
  const [progress, setProgress] = useState(() => (targetId ? loadPlanProgress(targetId) : {}));

  const fetchIt = useCallback(async () => {
    if (!targetId) return;
    setLoading(true);
    try {
      const a = await getAnalysisResult(targetId, { token: authToken, allowDemo: APP_CONFIG.enableDevDemo });
      setAnalysis(a);
      setLetter(a.coverLetter || '');
      saveAnalysis(a);
    } catch (e) {
      setLoadError(t(e?.message || 'Could not load this analysis.'));
    } finally {
      setLoading(false);
    }
  }, [targetId, authToken, saveAnalysis]);

  useEffect(() => {
    if (cached) {
      setAnalysis(cached);
      setLoading(false);
    } else if (targetId) fetchIt();
  }, [targetId, cached, fetchIt]);

  const update = (patch) => {
    setAnalysis((prev) => ({ ...prev, ...patch }));
    updateAnalysisFields(analysis.analysisId, patch);
  };

  const run = async (kind) => {
    if (!analysis || busy) return;
    setBusy(kind);
    setError('');
    try {
      if (kind === 'cover') {
        const r = await generateCoverLetter({ analysis, tone, token: authToken });
        setLetter(r.coverLetter);
        update({ coverLetter: r.coverLetter, coverSources: r.sources || [] });
      } else if (kind === 'interview') {
        const r = await generateInterviewQuestions({ analysis, token: authToken });
        update({ interviewQuestions: r.questions, interviewSources: r.sources });
        setOpen(0);
      } else {
        const r = await generateSkillPlan({ analysis, token: authToken });
        update({ developmentPlan: r.steps, planSources: r.sources });
      }
    } catch (e) {
      setError(t(e?.message || 'The AI Copilot could not respond. Please try again.'));
    } finally {
      setBusy('');
    }
  };

  const plan = analysis?.developmentPlan || [];
  const doneCount = plan.filter((_, i) => progress[i]).length;
  const currentIdx = plan.findIndex((_, i) => !progress[i]);
  const toggleWeek = (i) => {
    const next = { ...progress, [i]: !progress[i] };
    setProgress(next);
    savePlanProgress(analysis.analysisId, next);
  };

  const setAnswer = (q, answer) => {
    const next = { ...practice, [q]: { ...(practice[q] || {}), answer } };
    setPractice(next);
    savePractice(analysis.analysisId, next);
  };
  const checkAnswer = async (qObj) => {
    const q = qObj.question;
    const answer = (practice[q]?.answer || '').trim();
    if (answer.split(/\s+/).filter(Boolean).length < 5 || checking) return;
    setChecking(q);
    setError('');
    try {
      const fb = await generateAnswerFeedback({ analysis, question: q, howToAnswer: qObj.rationale, answer, token: authToken, lang });
      const next = { ...practice, [q]: { answer, feedback: fb } };
      setPractice(next);
      savePractice(analysis.analysisId, next);
    } catch (e) {
      setError(t(e?.message || 'Could not check your answer. Please try again.'));
    } finally {
      setChecking('');
    }
  };

  const gaps = useMemo(() => (analysis?.skills?.gaps || []).map((g) => g.name), [analysis]);

  if (!targetId) {
    return (
      <div>
        <PageHeader title={t('Application Copilot')} subtitle={t('Open a report first, then let the AI help you apply.')} />
        <Link to="/history" className="rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white">{t('Choose an analysis')}</Link>
      </div>
    );
  }
  if (loading) return <div className="space-y-6"><Skeleton className="h-12 w-96" /><Skeleton className="h-96" /></div>;
  if (loadError || !analysis) return <Alert variant="error" title={t('Unavailable')}>{loadError || t('Not found.')}</Alert>;

  const words = letter.trim() ? letter.trim().split(/\s+/).length : 0;
  const PlanTimeline = ({ compact }) => (
    <ol className="relative">
      {plan.map((w, i) => {
        const done = Boolean(progress[i]);
        const current = i === currentIdx;
        return (
          <li key={i} className="relative flex gap-4 pb-6 last:pb-0">
            {i < plan.length - 1 && <span className={`absolute top-7 start-[13px] h-[calc(100%-20px)] w-0.5 ${done ? 'bg-[#0D9488]' : 'bg-slate-200'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              done ? 'bg-[#0D9488] text-white' : current ? 'bg-brand-600 ring-4 ring-brand-100' : 'border-2 border-slate-300 bg-surface'
            }`}>
              {done && <Check className="h-4 w-4" aria-hidden="true" />}
              {current && <span className="h-2.5 w-2.5 rounded-full bg-white" />}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-slate-400">{w.weeks || t('Step {n}', { n: i + 1 })}</p>
              <p className="font-bold">{w.skill || w.title}</p>
              <p className="text-sm text-slate-500">{compact ? w.goal || w.description : w.goal}</p>
              {current && w.resource && (
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-600"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" />{w.resource}</span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );

  return (
    <div>
      <PageHeader
        title={t('Application Copilot')}
        subtitle={t('AI help for: {job}', { job: [analysis.jobTitle, analysis.location && t(analysis.location)].filter(Boolean).join(' · ') || t('your target job') })}
        actions={<SegTabs tabs={TABS.map((x) => ({ ...x, label: t(x.label) }))} value={tab} onChange={setTab} />}
      />
      {analysis.isDemoData && <Alert variant="warning" className="mb-5">{t('Demo data: the AI buttons are disabled in preview mode.')}</Alert>}
      {error && <Alert variant="error" className="mb-5">{error}</Alert>}

      {/* ---------- Cover letter ---------- */}
      {tab === 'cover' && (
        <div id="panel-cover" role="tabpanel" aria-labelledby="tab-cover" className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t('Your cover letter')}</h2>
                <p className="text-xs text-slate-400">{t('Written from your CV and this job · about 250 words')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label={t('Tone')}>
                  {['professional', 'friendly', 'confident'].map((tn) => (
                    <button key={tn} type="button" role="radio" aria-checked={tone === tn} onClick={() => setTone(tn)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${tone === tn ? 'bg-surface text-ink shadow-sm' : 'text-slate-500'}`}>{t(tn)}</button>
                  ))}
                </div>
                {letter && (
                  <button type="button" onClick={() => run('cover')} disabled={Boolean(busy) || analysis.isDemoData}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3.5 py-2 text-sm font-semibold disabled:opacity-50">
                    <RefreshCw className={`h-4 w-4 ${busy === 'cover' ? 'animate-spin' : ''}`} aria-hidden="true" /> {t('Regenerate')}
                  </button>
                )}
              </div>
            </div>
            <div className="mt-5">
              {letter ? (
                <>
                  <label htmlFor="letter" className="sr-only">{t('Cover letter')}</label>
                  <textarea id="letter" dir="auto" value={letter} onChange={(e) => setLetter(e.target.value)} rows={18}
                    className="w-full resize-y rounded-2xl border border-slate-200 bg-slate-50 p-5 text-[15px] leading-relaxed text-ink focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none" />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">{t('{n} words · edit freely before sending', { n: words })}</span>
                    <div className="flex gap-2">
                      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(letter); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ } }}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-surface px-4 py-2.5 text-sm font-semibold">
                        {copied ? <Check className="h-4 w-4 text-[#0D9488]" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />} {copied ? t('Copied') : t('Copy')}
                      </button>
                      <button type="button" onClick={() => {
                        const url = URL.createObjectURL(new Blob([letter], { type: 'text/plain;charset=utf-8' }));
                        const link = document.createElement('a'); link.href = url; link.download = 'cover-letter.txt'; link.click(); URL.revokeObjectURL(url);
                      }} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white">
                        <Download className="h-4 w-4" aria-hidden="true" /> {t('Download')}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <GenerateEmpty icon={Mail} title="No cover letter yet" busy={busy === 'cover'} label="Write my cover letter"
                  text="Pick a tone, then the AI writes a letter that mentions your matched skills and is honest about what you’re learning."
                  onClick={() => (analysis.isDemoData ? null : run('cover'))} />
              )}
            </div>
          </Card>
          <div className="space-y-5">
            <Card className="p-5">
              <p className="text-sm font-bold">{t('What the letter highlights')}</p>
              <div className="mt-3 flex flex-wrap gap-2">{(analysis.skills.matched || []).slice(0, 8).map((m) => <Chip key={m} tone="matched" icon={Check}>{m}</Chip>)}</div>
              {gaps[0] && <p className="mt-4 text-xs text-slate-500">{t('It honestly mentions that you are learning')} <b className="text-ink">{gaps[0]}</b>.</p>}
            </Card>
            <GuideList ids={['cv', 'cover']} title="Writing guides" onOpen={setGuide} />
            <Sources sources={analysis.coverSources} onOpen={setGuide} />
            <BedrockNote />
          </div>
        </div>
      )}

      {/* ---------- Interview prep ---------- */}
      {tab === 'interview' && (
        <div id="panel-interview" role="tabpanel" aria-labelledby="tab-interview" className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">{t('Likely interview questions')}</h2>
                <p className="text-xs text-slate-400">{t('Tailored to this job and your CV · {n} questions', { n: analysis.interviewQuestions.length || 8 })}</p>
              </div>
              {analysis.interviewQuestions.length > 0 && (
                <button type="button" onClick={() => run('interview')} disabled={Boolean(busy) || analysis.isDemoData}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3.5 py-2 text-sm font-semibold disabled:opacity-50">
                  <RefreshCw className={`h-4 w-4 ${busy === 'interview' ? 'animate-spin' : ''}`} aria-hidden="true" /> {t('New set')}
                </button>
              )}
            </div>
            <div className="mt-5 space-y-3">
              {analysis.interviewQuestions.length === 0 ? (
                <GenerateEmpty icon={MessageSquare} title="No questions yet" busy={busy === 'interview'} label="Generate questions"
                  text="8 likely questions — technical, about your CV, behavioural and one on a skill gap — each with tips on how to answer."
                  onClick={() => (analysis.isDemoData ? null : run('interview'))} />
              ) : (
                analysis.interviewQuestions.map((q, i) => {
                  const isOpen = open === i;
                  const p = practice[q.question] || {};
                  const showBox = editing[q.question] || p.answer !== undefined;
                  const wordCount = (p.answer || '').trim().split(/\s+/).filter(Boolean).length;
                  const tone = CATEGORY_TONE[(q.category || '').toLowerCase()] || 'neutral';
                  return (
                    <div key={i} className={`rounded-2xl border p-4 transition ${isOpen ? 'border-brand-400 shadow-[0_8px_24px_-16px_rgba(79,70,229,0.6)]' : 'border-slate-200'}`}>
                      <button type="button" className="flex w-full items-start gap-3 text-start" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
                        {q.category && <Chip tone={tone} className="!py-0.5 !text-xs">{t(q.category)}</Chip>}
                        <span className="flex-1 text-[15px] font-medium" dir="auto">{q.question}</span>
                        {p.feedback && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-500">{p.feedback.score}/10</span>}
                        {isOpen ? <X className="h-4 w-4 text-slate-400" aria-hidden="true" /> : <Plus className="h-4 w-4 text-slate-400" aria-hidden="true" />}
                      </button>
                      {isOpen && (
                        <div className="mt-4 space-y-3">
                          {q.rationale && (
                            <div className="rounded-xl bg-slate-100 p-4">
                              <p className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">{t('How to answer')}</p>
                              <p className="mt-1.5 text-sm leading-relaxed text-slate-600" dir="auto">{q.rationale}</p>
                            </div>
                          )}
                          {showBox ? (
                            <div>
                              <label htmlFor={`p-${i}`} className="text-xs font-semibold text-slate-500">{t('Your practice answer (saved on this device)')}</label>
                              <textarea id={`p-${i}`} dir="auto" rows={5} value={p.answer || ''} onChange={(e) => setAnswer(q.question, e.target.value)}
                                placeholder={t('Type your answer as you would say it in the interview…')}
                                className="mt-1 w-full rounded-xl border border-slate-300 bg-surface p-3 text-sm focus:border-brand-600 focus:outline-none" />
                              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs text-slate-400">{t('{n} words', { n: wordCount })}</span>
                                <button type="button" onClick={() => checkAnswer(q)} disabled={wordCount < 5 || Boolean(checking)}
                                  className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
                                  {checking === q.question ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                                  {checking === q.question ? t('Checking…') : p.feedback ? t('Check again') : t('Check my answer')}
                                </button>
                              </div>
                              {p.feedback && <Feedback fb={p.feedback} onUse={(txt) => setAnswer(q.question, txt)} />}
                            </div>
                          ) : (
                            <button type="button" onClick={() => setEditing({ ...editing, [q.question]: true })} className="rounded-xl border border-slate-300 bg-surface px-4 py-2.5 text-sm font-semibold">
                              {t('Practice answer')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </Card>
          <div className="space-y-5">
            <Card className="p-6">
              <h2 className="text-lg font-bold">{t('Your 6-week skill plan')}</h2>
              {plan.length ? (
                <>
                  <p className="mt-1 text-xs text-slate-400">{t('Closes {n} missing skills · ~6 hrs/week', { n: gaps.length })}</p>
                  <div className="mt-4 mb-1 flex justify-between text-sm"><span className="font-semibold">{t('{a} of {b} done', { a: doneCount, b: plan.length })}</span><span className="font-semibold text-brand-600">{Math.round((doneCount / plan.length) * 100)}%</span></div>
                  <Bar value={(doneCount / plan.length) * 100} className="mb-5" />
                  <PlanTimeline compact />
                  <button type="button" onClick={() => setTab('plan')} className="mt-5 text-sm font-semibold text-brand-600">{t('Open full plan')} →</button>
                </>
              ) : (
                <button type="button" onClick={() => setTab('plan')} className="mt-3 text-sm font-semibold text-brand-600">{t('Build my plan')} →</button>
              )}
            </Card>
            <GuideList ids={['interview', 'salary']} onOpen={setGuide} />
            <Sources sources={analysis.interviewSources} onOpen={setGuide} />
            <BedrockNote />
          </div>
        </div>
      )}

      {/* ---------- Skill plan ---------- */}
      {tab === 'plan' && (
        <div id="panel-plan" role="tabpanel" aria-labelledby="tab-plan" className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">{t('Your 6-week skill plan')}</h2>
                <p className="text-xs text-slate-400">{t('Built from your {n} missing skills for {job} · ~6 hrs/week', { n: gaps.length, job: analysis.jobTitle || t('this job') })}</p>
              </div>
              {plan.length > 0 && (
                <button type="button" onClick={() => run('plan')} disabled={Boolean(busy) || analysis.isDemoData}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-surface px-3.5 py-2 text-sm font-semibold disabled:opacity-50">
                  <RefreshCw className={`h-4 w-4 ${busy === 'plan' ? 'animate-spin' : ''}`} aria-hidden="true" /> {t('Regenerate')}
                </button>
              )}
            </div>
            {plan.length === 0 ? (
              <div className="mt-5">
                <GenerateEmpty icon={BookOpen} title="No plan yet" busy={busy === 'plan'} label="Generate my plan"
                  text="Turn your missing skills into a week-by-week plan with a goal, a project and a free resource for each step."
                  onClick={() => (analysis.isDemoData ? null : run('plan'))} />
              </div>
            ) : (
              <>
                <div className="mt-5 mb-1.5 flex justify-between text-sm">
                  <span className="font-semibold">{t('{a} of {b} steps done', { a: doneCount, b: plan.length })}</span>
                  <span className="font-semibold text-brand-600">{Math.round((doneCount / plan.length) * 100)}%</span>
                </div>
                <Bar value={(doneCount / plan.length) * 100} />
                <div className="mt-6 space-y-3">
                  {plan.map((w, i) => {
                    const done = Boolean(progress[i]);
                    const current = i === currentIdx;
                    const status = done ? [t('Done'), 'matched'] : current ? [t('In progress'), 'brand'] : [t('Up next'), 'neutral'];
                    return (
                      <div key={i} className={`rounded-2xl border p-5 ${current ? 'border-brand-600 border-[1.5px]' : 'border-slate-200'} ${!done && !current ? 'bg-slate-50' : 'bg-surface'}`}>
                        <div className="flex items-center gap-4">
                          <button type="button" onClick={() => toggleWeek(i)} aria-pressed={done} aria-label={done ? t('Mark {s} as not done', { s: w.skill }) : t('Mark {s} as done', { s: w.skill })}
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${done ? 'bg-[#0D9488] text-white' : current ? 'bg-brand-600' : 'border-2 border-slate-300 bg-surface'}`}>
                            {done && <Check className="h-4 w-4" aria-hidden="true" />}
                            {current && <span className="h-2.5 w-2.5 rounded-full bg-white" />}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="text-[11px] font-bold tracking-widest text-slate-400 uppercase">{w.weeks || t('Step {n}', { n: i + 1 })}</p>
                            <p className="font-bold">{w.skill || w.title}</p>
                          </div>
                          <Chip tone={status[1]} className="!py-0.5 !text-xs">{status[0]}</Chip>
                        </div>
                        {(current || done) && (
                          <div className="mt-3 space-y-1.5 ps-11 text-sm">
                            {w.goal && <p><span className="inline-block w-16 text-xs text-slate-400">{t('Goal')}</span><span className="text-slate-600">{w.goal}</span></p>}
                            {w.project && <p><span className="inline-block w-16 text-xs text-slate-400">{t('Project')}</span><span className="text-slate-600">{w.project}</span></p>}
                            {w.resource && (
                              <span className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-600"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" />{w.resource}</span>
                            )}
                          </div>
                        )}
                        {!current && !done && w.project && <p className="mt-1 ps-11 text-xs text-slate-400">{w.project}</p>}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs text-slate-400">{t('Tick a step when you finish it — your progress is saved on this device.')}</p>
              </>
            )}
          </Card>
          <div className="space-y-5">
            <Card className="p-5">
              <p className="text-sm font-bold">{t('Skills this plan closes')}</p>
              <div className="mt-3 flex flex-wrap gap-2">{gaps.length ? gaps.map((g) => <Chip key={g} tone="missing" icon={X}>{g}</Chip>) : <span className="text-sm text-slate-400">{t('No gaps — nice.')}</span>}</div>
            </Card>
            <Card className="space-y-3 p-5">
              {[
                [Clock, t('Time per week'), t('~6 hrs')],
                [Target, t('Current match'), `${analysis.matchScore ?? '—'}%`],
                [Coins, t('Typical salary'), analysis.salary?.average ? t('EGP {n}/mo', { n: Math.round(analysis.salary.average).toLocaleString('en-US') }) : '—'],
              ].map(([Icon, k, v]) => (
                <div key={k} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-500"><Icon className="h-4 w-4" aria-hidden="true" />{k}</span>
                  <span className="font-bold">{v}</span>
                </div>
              ))}
            </Card>
            <GuideList ids={['learning']} onOpen={setGuide} />
            <Sources sources={analysis.planSources} onOpen={setGuide} />
            <BedrockNote />
          </div>
        </div>
      )}
      <GuideDialog id={guide} onClose={() => setGuide(null)} />
    </div>
  );
}
