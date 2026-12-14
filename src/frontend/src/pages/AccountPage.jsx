import { useEffect, useRef, useState } from 'react';
import {
  Check, FileText, Target, Coins, TrendingUp, ShieldCheck, ArrowRight, Briefcase, Gauge, MapPin, Laptop, Clock, User, Mail,
  Camera, Trash2, UploadCloud, RefreshCw, Download, Loader2,
} from 'lucide-react';
import { Link, useRouter } from '../lib/router.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { APP_CONFIG } from '../config/env.js';
import { MODEL_JOB_TITLES } from '../config/jobTitles.js';
import { listAnalysisHistory, uploadCv } from '../services/analysisApi.js';
import { loadPrefs, savePrefs } from '../lib/preferences.js';
import { getAuthStatusSummary, isCognitoMode } from '../services/authAdapter.js';
import { cognitoUpdateName } from '../services/cognitoAuth.js';
import { getSavedCv, removePhoto, removeSavedCv, resizePhoto, saveCv, savePhoto } from '../lib/userFiles.js';
import { formatFileSize, validateCvFile } from '../utils/validation.js';
import { computeMatchProgress } from '../utils/progress.js';
import { formatDate, useT } from '../lib/i18n.jsx';
import { Alert, Card } from '../components/ui/index.js';
import { Avatar, IconTile, PageHeader } from '../components/ui/Kit.jsx';

function Field({ id, label, icon: Icon, children }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      <div className="relative">
        <Icon className="pointer-events-none absolute top-1/2 start-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
const inputCls = 'w-full rounded-xl border border-slate-300 bg-surface py-3 pe-3 ps-10 text-sm text-ink focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500';

const MAX_PHOTO_MB = 5;

/** "My CV" card: the CV kept with the profile, with Update / Download / Remove. */
function ProfileCv({ user, authToken }) {
  const { t, lang } = useT();
  const input = useRef(null);
  const [cv, setCv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    let alive = true;
    getSavedCv(user?.id).then((c) => { if (alive) { setCv(c); setLoading(false); } });
    return () => { alive = false; };
  }, [user]);

  const pick = () => input.current?.click();

  const onFile = async (file) => {
    setMsg({ type: '', text: '' });
    const check = validateCvFile(file);
    if (!check.valid) return setMsg({ type: 'error', text: t(check.error) });
    setBusy(true);
    try {
      // Upload to private S3 and read the text (same as New analysis), then keep it with the profile.
      const ref = APP_CONFIG.isApiConfigured ? await uploadCv(file, { token: authToken }) : { cvId: '', cvText: '', extractionMethod: null };
      const record = {
        fileName: file.name,
        fileType: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream'),
        fileSize: file.size,
        blob: file,
        uploadedAt: new Date().toISOString(),
        cvId: ref.cvId,
        cvText: ref.cvText,
        extractionMethod: ref.extractionMethod,
      };
      await saveCv(user?.id, record);
      const replaced = Boolean(cv);
      setCv(record);
      setMsg({ type: 'success', text: replaced ? t('Your CV was updated. New analyses will use the new version.') : t('Your CV was saved to your profile.') });
    } catch (e) {
      setMsg({ type: 'error', text: t(e?.message || 'Could not upload the CV.') });
    } finally {
      setBusy(false);
    }
  };

  const download = () => {
    if (!cv?.blob) return;
    const url = URL.createObjectURL(cv.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = cv.fileName || 'cv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const remove = async () => {
    if (!confirmRemove) { setConfirmRemove(true); return; }
    await removeSavedCv(user?.id);
    setCv(null);
    setConfirmRemove(false);
    setMsg({ type: 'success', text: t('The CV was removed from your profile.') });
  };

  const words = cv?.cvText ? cv.cvText.split(/\s+/).filter(Boolean).length : 0;

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-bold">{t('My CV')}</h2>
          <p className="text-xs text-slate-400">{t('Keep your latest CV here. New analyses can use it without uploading again.')}</p>
        </div>
        {cv && (
          <button type="button" onClick={pick} disabled={busy}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            {busy ? t('Uploading…') : t('Update CV')}
          </button>
        )}
      </div>

      <input ref={input} type="file" accept=".pdf,.docx" className="sr-only" aria-label={t('Choose your CV file')}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onFile(f); }} />

      {msg.text && <Alert variant={msg.type === 'error' ? 'error' : 'success'} className="mt-4">{msg.text}</Alert>}

      {loading ? (
        <div className="mt-5 h-20 animate-pulse rounded-2xl bg-slate-100" />
      ) : cv ? (
        <>
          <div className="mt-5 flex flex-wrap items-center gap-4 rounded-2xl bg-slate-50 p-4">
            <IconTile icon={FileText} tone="rose" size={44} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold" dir="auto">{cv.fileName}</p>
              <p className="text-xs text-slate-400">
                {formatFileSize(cv.fileSize)} · {t('updated {d}', { d: formatDate(cv.uploadedAt, lang) })}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-brand-50">
                <Download className="h-4 w-4" aria-hidden="true" />{t('Download')}
              </button>
              <button type="button" onClick={remove}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold ${confirmRemove ? 'bg-[#FFE4E6] text-[#BE123C]' : 'text-slate-400 hover:bg-slate-100 hover:text-[#BE123C]'}`}>
                <Trash2 className="h-4 w-4" aria-hidden="true" />{confirmRemove ? t('Confirm') : t('Remove')}
              </button>
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              [t('Words'), words ? words.toLocaleString() : '—'],
              [t('Read with'), cv.extractionMethod === 'textract_ocr' ? t('OCR (scanned)') : cv.extractionMethod ? t(cv.extractionMethod) : t('Text')],
              [t('Stored'), t('Private S3 + this device')],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-slate-200 p-3.5">
                <p className="text-xs text-slate-400">{k}</p>
                <p className="mt-0.5 font-semibold">{v}</p>
              </div>
            ))}
          </div>
          <Link to="/analyze" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
            {t('Analyze a job with this CV')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </>
      ) : (
        <button type="button" onClick={pick} disabled={busy}
          className="mt-5 flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-brand-400 disabled:opacity-60">
          {busy ? <Loader2 className="h-8 w-8 animate-spin text-brand-600" aria-hidden="true" /> : <IconTile icon={UploadCloud} tone="brand" size={48} />}
          <span className="text-sm font-semibold">{busy ? t('Uploading…') : t('Upload your CV')}</span>
          <span className="text-xs text-slate-400">{t('PDF or DOCX, up to {n} MB', { n: APP_CONFIG.maxCvSizeMb })}</span>
        </button>
      )}
    </Card>
  );
}

export function AccountPage() {
  const { user, signOut, authToken, profilePhoto, setSession } = useAppState();
  const { navigate } = useRouter();
  const { t } = useT();
  const auth = getAuthStatusSummary();
  const photoInput = useRef(null);
  const [profile, setProfile] = useState(() => loadPrefs().profile);
  const [saved, setSaved] = useState(false);
  const [stats, setStats] = useState(null);
  const [photoMsg, setPhotoMsg] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [name, setName] = useState(user?.name || '');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  useEffect(() => { setName(user?.name || ''); }, [user]);

  useEffect(() => {
    if (!APP_CONFIG.isApiConfigured || !user || user.isDevSession) return;
    listAnalysisHistory({ token: authToken })
      .then(({ items }) => {
        if (!items.length) return setStats({ count: 0 });
        const best = Math.max(...items.map((i) => i.matchScore ?? 0));
        const top = Math.max(...items.map((i) => i.salary?.average ?? 0));
        setStats({ count: items.length, best, top, imp: computeMatchProgress(items).summary });
      })
      .catch(() => setStats(null));
  }, [authToken, user]);

  const set = (k) => (e) => { setProfile({ ...profile, [k]: e.target.value }); setSaved(false); };
  const save = async () => {
    setSaveError('');
    const clean = name.trim().replace(/\s+/g, ' ');
    if (user && clean !== (user.name || '')) {
      if (clean.length < 2 || clean.length > 60) { setSaveError(t('Enter a name between 2 and 60 characters.')); return; }
      setSaving(true);
      try {
        const next = isCognitoMode() && !user.isDevSession ? await cognitoUpdateName(clean) : { ...user, name: clean };
        setSession(next, authToken);
        setName(next.name);
      } catch (e) {
        setSaveError(t(e?.message || 'Could not update your name.'));
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    savePrefs({ profile });
    setSaved(true);
  };

  const onPhoto = async (file) => {
    setPhotoMsg('');
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|gif)$/i.test(file.type)) return setPhotoMsg(t('Please choose a JPG, PNG or WebP image.'));
    if (file.size > MAX_PHOTO_MB * 1024 * 1024) return setPhotoMsg(t('The image is larger than {n} MB.', { n: MAX_PHOTO_MB }));
    setPhotoBusy(true);
    try {
      await savePhoto(user?.id, await resizePhoto(file));
    } catch (e) {
      setPhotoMsg(t(e?.message || 'Could not save the photo.'));
    } finally {
      setPhotoBusy(false);
    }
  };

  const imp = stats?.imp;

  return (
    <div>
      <PageHeader
        title={t('Profile')}
        subtitle={t('Your personal and career details — used to personalise every analysis.')}
        actions={
          <>
            <button type="button" onClick={() => { setProfile(loadPrefs().profile); setName(user?.name || ''); setSaveError(''); setSaved(false); }} className="rounded-xl border border-slate-300 bg-surface px-5 py-3 text-sm font-semibold">{t('Cancel')}</button>
            <button type="button" onClick={save} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(79,70,229,0.8)] hover:bg-brand-700">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : saved && <Check className="h-4 w-4" aria-hidden="true" />} {saving ? t('Saving…') : saved ? t('Saved') : t('Save changes')}
            </button>
          </>
        }
      />

      {saveError && <Alert variant="error" className="mb-5">{saveError}</Alert>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="flex flex-wrap items-center gap-5 p-6">
            <div className="relative">
              <Avatar name={user?.name} photo={profilePhoto} size={80} className="text-2xl" />
              <button type="button" onClick={() => photoInput.current?.click()} disabled={!user || photoBusy}
                aria-label={profilePhoto ? t('Change photo') : t('Add photo')}
                className="absolute -bottom-1 -end-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-surface bg-brand-600 text-white shadow hover:bg-brand-700 disabled:opacity-60">
                {photoBusy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
              </button>
              <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" aria-label={t('Choose a profile photo')}
                onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; onPhoto(f); }} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xl font-bold">{user?.name || t('Guest')}</p>
              <p className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
                {user?.email || t('Not signed in')}
                {user && !user.isDevSession && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#CCFBF1] px-2 py-0.5 text-xs font-semibold text-[#0F766E]"><Check className="h-3 w-3" aria-hidden="true" />{t('Verified')}</span>
                )}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                <button type="button" onClick={() => photoInput.current?.click()} disabled={!user || photoBusy} className="font-semibold text-brand-600 hover:underline disabled:opacity-50">
                  {profilePhoto ? t('Change photo') : t('Add photo')}
                </button>
                {profilePhoto && (
                  <button type="button" onClick={() => removePhoto(user?.id)} className="font-semibold text-slate-400 hover:text-[#BE123C]">{t('Remove photo')}</button>
                )}
              </div>
              {photoMsg && <p className="mt-1 text-xs font-medium text-red-700" role="alert">{photoMsg}</p>}
            </div>
          </Card>

          <ProfileCv user={user} authToken={authToken} />

          <Card className="p-6">
            <h2 className="font-bold">{t('Career details')}</h2>
            <p className="text-xs text-slate-400">{t('Pre-fills New analysis so you don’t retype them every time. Saved on this device.')}</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field id="pf-name" label={t('Full name')} icon={User}>
                <input id="pf-name" dir="auto" className={inputCls} value={name} maxLength={60} disabled={!user}
                  onChange={(e) => { setName(e.target.value); setSaved(false); }} autoComplete="name" />
              </Field>
              <Field id="pf-email" label={t('Email')} icon={Mail}><input id="pf-email" className={inputCls} value={user?.email || ''} disabled /></Field>
              <Field id="pf-cur" label={t('Current job title')} icon={Briefcase}><input id="pf-cur" className={inputCls} value={profile.currentTitle} onChange={set('currentTitle')} placeholder={t('e.g. Data Analyst')} /></Field>
              <Field id="pf-target" label={t('Target role')} icon={Target}>
                <select id="pf-target" className={inputCls} value={profile.targetRole} onChange={set('targetRole')}>
                  <option value="">{t('Choose a role')}</option>
                  {MODEL_JOB_TITLES.map((x) => <option key={x}>{x}</option>)}
                </select>
              </Field>
              <Field id="pf-level" label={t('Experience level')} icon={Gauge}>
                <select id="pf-level" className={inputCls} value={profile.level} onChange={set('level')}>
                  <option value="">{t('Choose')}</option>
                  {[['Junior', 'Junior'], ['Mid-Level', 'Mid-level'], ['Senior', 'Senior'], ['Lead', 'Lead / Staff']].map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}
                </select>
              </Field>
              <Field id="pf-years" label={t('Years of experience')} icon={Clock}><input id="pf-years" type="number" min="0" max="40" className={inputCls} value={profile.years} onChange={set('years')} /></Field>
              <Field id="pf-loc" label={t('Location')} icon={MapPin}>
                <select id="pf-loc" className={inputCls} value={profile.location} onChange={set('location')}>
                  <option value="">{t('Choose')}</option>
                  {['Cairo', 'Giza', 'Alexandria', 'Remote (Egypt)'].map((c) => <option key={c} value={c}>{t(c)}</option>)}
                </select>
              </Field>
              <Field id="pf-work" label={t('Preferred work setting')} icon={Laptop}>
                <select id="pf-work" className={inputCls} value={profile.workSetting} onChange={set('workSetting')}>
                  <option value="">{t('Choose')}</option>
                  {['On-site', 'Hybrid', 'Remote'].map((c) => <option key={c} value={c}>{t(c)}</option>)}
                </select>
              </Field>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-slate-400"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />{t('You can change your name here. Email is your sign-in ID and can’t be changed. Change your password in Settings.')}</p>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="font-bold">{t('Your progress')}</h2>
            <ul className="mt-4 space-y-4">
              {[
                [FileText, 'brand', t('Analyses'), stats ? stats.count : '—'],
                [Target, 'teal', t('Best match'), stats?.best != null && stats.count ? `${stats.best}%` : '—'],
                [Coins, 'amber', t('Highest typical salary'), stats?.top ? t('EGP {n}', { n: Math.round(stats.top).toLocaleString('en-US') }) : '—'],
                [TrendingUp, 'violet', t('Match improvement'), imp ? t('{d} pts', { d: `${imp.delta > 0 ? '+' : ''}${imp.delta}` }) : '—'],
              ].map(([Icon, tone, k, v]) => (
                <li key={k} className="flex items-center gap-3">
                  <IconTile icon={Icon} tone={tone} size={36} />
                  <span className="flex-1 text-sm text-slate-500">{k}</span>
                  <span className="font-bold">{v}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-400">
              {imp ? t('{job}: {a}% → {b}%', { job: imp.jobTitle || t('same job'), a: imp.from, b: imp.to }) : t('Analyse the same job again with an updated CV to see your improvement.')}
            </p>
          </Card>
          <Card className="p-6">
            <h2 className="font-bold">{t('Account')}</h2>
            <dl className="mt-4 space-y-3 text-sm">
              {[[t('Sign-in method'), t('Email & password')], [t('Provider'), auth.configured ? 'Amazon Cognito' : t('Preview mode')], [t('Data stored in'), 'AWS · us-east-1']].map(([k, v]) => (
                <div key={k} className="flex justify-between"><dt className="text-slate-500">{k}</dt><dd className="font-medium">{v}</dd></div>
              ))}
            </dl>
            <Link to="/settings" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">{t('Password & privacy settings')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            {user && (
              <button type="button" onClick={() => { signOut(); navigate('/login'); }} className="mt-4 w-full rounded-xl py-2.5 text-sm font-semibold text-brand-600 hover:bg-brand-50">{t('Sign out')}</button>
            )}
          </Card>
          {!APP_CONFIG.isApiConfigured && <Alert variant="info">{t('API not connected — progress needs the live backend.')}</Alert>}
        </div>
      </div>
    </div>
  );
}
