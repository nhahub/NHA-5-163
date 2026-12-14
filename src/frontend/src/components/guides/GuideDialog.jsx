import { Fragment, useEffect } from 'react';
import { BookOpen, Download, X } from 'lucide-react';
import { GUIDES } from '../../content/guides.js';
import { useT } from '../../lib/i18n.jsx';

/** Inline **bold** and "quotes" → React nodes. */
function inline(text) {
  return String(text)
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, i) => (part.startsWith('**') && part.endsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>));
}

/** Small Markdown renderer for our guides (headings, bullet and numbered lists, paragraphs). */
export function Markdown({ source }) {
  const blocks = [];
  let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  String(source || '').split(/\r?\n/).forEach((raw) => {
    const line = raw.trim();
    if (!line) { flush(); return; }
    let m;
    if ((m = line.match(/^(#{1,3})\s+(.*)$/))) { flush(); blocks.push({ type: `h${Math.min(m[1].length, 2)}`, text: m[2] }); return; }
    if ((m = line.match(/^[-*]\s+(.*)$/))) { if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] }; } list.items.push(m[1]); return; }
    if ((m = line.match(/^\d+\.\s+(.*)$/))) { if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] }; } list.items.push(m[1]); return; }
    flush();
    blocks.push({ type: 'p', text: line });
  });
  flush();
  return (
    <div className="cc-md text-[15px] text-slate-600">
      {blocks.map((b, i) => {
        if (b.type === 'h1') return <h1 key={i} className="text-ink">{inline(b.text)}</h1>;
        if (b.type === 'h2') return <h2 key={i}>{inline(b.text)}</h2>;
        if (b.type === 'ul') return <ul key={i}>{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>;
        if (b.type === 'ol') return <ol key={i}>{b.items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ol>;
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}

export function GuideDialog({ id, onClose }) {
  const { t, lang } = useT();
  const g = id ? GUIDES[id] : null;

  useEffect(() => {
    if (!g) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [g, onClose]);

  if (!g) return null;
  const text = lang === 'ar' ? g.ar : g.en;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = lang === 'ar' ? g.file.replace('.md', '.ar.md') : g.file;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="guide-title" onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-surface shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
          <p id="guide-title" className="flex items-center gap-2 font-bold"><BookOpen className="h-4 w-4 text-brand-600" aria-hidden="true" />{t(g.title)}</p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-600 hover:bg-brand-50">
              <Download className="h-3.5 w-3.5" aria-hidden="true" />{t('Download')}
            </button>
            <button type="button" onClick={onClose} aria-label={t('Close')} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto px-6 py-5"><Markdown source={text} /></div>
        <p className="border-t border-slate-200 px-6 py-3 text-xs text-slate-400">{t('This guide is part of the knowledge base the AI Copilot uses (RAG).')}</p>
      </div>
    </div>
  );
}

/** A card listing guides; clicking one opens it. */
export function GuideList({ ids, title = 'Guides', onOpen }) {
  const { t } = useT();
  return (
    <div className="rounded-[20px] border border-slate-200 bg-surface p-5">
      <p className="text-sm font-bold">{t(title)}</p>
      <ul className="mt-3 space-y-2">
        {ids.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onOpen(id)} className="flex w-full items-start gap-3 rounded-xl border border-slate-200 p-3 text-start transition hover:border-brand-400 hover:bg-brand-50/40">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><BookOpen className="h-4 w-4" aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{t(GUIDES[id].title)}</span>
                <span className="block text-xs text-slate-400">{t(GUIDES[id].text)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
