import { useState } from 'react';
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, KeyRound } from 'lucide-react';
import { Link, useRouter } from '../lib/router.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { APP_CONFIG } from '../config/env.js';
import {
  confirmAccount,
  getAuthStatusSummary,
  registerAccount,
  resendConfirmationCode,
} from '../services/authAdapter.js';
import { isValidEmail } from '../utils/validation.js';
import { MODEL_JOB_TITLES } from '../config/jobTitles.js';
import {
  Alert,
  Button,
  Card,
  CardBody,
  InputField,
  SelectField,
} from '../components/ui/index.js';
import { useT } from '../lib/i18n.jsx';

const TARGET_ROLES = MODEL_JOB_TITLES;

export function RegisterPage() {
  const { setSession } = useAppState();
  const { navigate } = useRouter();
  const authStatus = getAuthStatusSummary();
  const { t } = useT();

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    targetRole: 'Frontend Engineer',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  // Cognito confirmation step
  const [pendingConfirm, setPendingConfirm] = useState(null); // { destination }
  const [code, setCode] = useState('');
  const [info, setInfo] = useState('');

  const handleChange = (field) => (e) => {
    const value = e.target.value;
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const validate = () => {
    const next = {};
    if (!formData.fullName.trim()) {
      next.fullName = t('Full name is required.');
    }
    if (!formData.email.trim()) {
      next.email = t('Email address is required.');
    } else if (!isValidEmail(formData.email)) {
      next.email = t('Please enter a valid email address.');
    }
    if (!formData.password) {
      next.password = t('Password is required.');
    } else if (
      formData.password.length < 8 ||
      !/[a-z]/.test(formData.password) ||
      !/[A-Z]/.test(formData.password) ||
      !/[0-9]/.test(formData.password)
    ) {
      next.password = t('Use at least 8 characters with upper-case, lower-case letters and a number.');
    }
    if (formData.confirmPassword !== formData.password) {
      next.confirmPassword = t('Passwords do not match.');
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const res = await registerAccount(formData);
      if (res.needsConfirmation) {
        setPendingConfirm({ destination: res.destination });
        return;
      }
      setSession(res.user, res.token);
      navigate('/analyze');
    } catch (err) {
      setFormError(t(err?.message || 'Unable to create account right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    setFormError('');
    setInfo('');
    if (!/^\d{6}$/.test(code.trim())) {
      setFormError(t('Enter the 6-digit code from the email.'));
      return;
    }
    setLoading(true);
    try {
      const { user, token } = await confirmAccount({
        email: formData.email,
        code,
        password: formData.password,
      });
      setSession(user, token);
      navigate('/analyze');
    } catch (err) {
      setFormError(t(err?.message || 'Could not confirm the account.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setFormError('');
    try {
      await resendConfirmationCode(formData.email);
      setInfo(t('A new code was sent to your email.'));
    } catch (err) {
      setFormError(t(err?.message || 'Could not resend the code.'));
    }
  };

  if (pendingConfirm) {
    return (
      <div className="mx-auto max-w-md py-4">
        <div className="mb-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t('Confirm your email')}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {t('We sent a 6-digit code to')} <strong dir="ltr">{pendingConfirm.destination}</strong>. {t('Check your inbox (and spam folder).')}
          </p>
        </div>
        <Card className="!border-0 !bg-transparent !shadow-none">
          <CardBody className="!p-0">
            <form onSubmit={handleConfirm} noValidate className="space-y-4">
              {formError && <Alert variant="error">{formError}</Alert>}
              {info && <Alert variant="success">{info}</Alert>}
              <InputField
                id="reg-code"
                label={t('Verification code')}
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                leftIcon={KeyRound}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
              />
              <Button type="submit" variant="primary" loading={loading} className="w-full">
                <span>{t('Confirm and sign in')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <p className="border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
                {t('Didn’t get it?')}{' '}
                <button type="button" onClick={handleResend} className="font-semibold text-[#4F46E5] hover:underline">
                  {t('Resend code')}
                </button>
              </p>
            </form>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md py-4">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t('Create account')}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {t('Set up your Career Copilot profile to analyze roles and organize application prep.')}
        </p>
      </div>

      {!authStatus.configured && (
        <Alert
          variant="warning"
          title={APP_CONFIG.isDev ? 'Development-Only Auth Mode' : 'Registration Not Configured'}
          className="mb-5"
        >
          {APP_CONFIG.isDev
            ? 'Registration endpoints are not configured in the backend architecture yet. Submitting creates a temporary local preview session only.'
            : 'Registration requires a configured auth provider (e.g. Amazon Cognito) before accounts can be created.'}
        </Alert>
      )}

      <Card className="!border-0 !bg-transparent !shadow-none">
        <CardBody className="!p-0">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && <Alert variant="error">{formError}</Alert>}

            <InputField
              id="reg-name"
              label={t('Full name')}
              required
              autoComplete="name"
              leftIcon={User}
              value={formData.fullName}
              onChange={handleChange('fullName')}
              placeholder={t('e.g. Marwan Kamal')}
              error={fieldErrors.fullName}
            />

            <InputField
              id="reg-email"
              label={t('Email address')}
              type="email"
              required
              autoComplete="email"
              leftIcon={Mail}
              value={formData.email}
              onChange={handleChange('email')}
              placeholder="you@example.com"
              error={fieldErrors.email}
            />

            <SelectField
              id="reg-role"
              label={t('Target role (optional)')}
              value={formData.targetRole}
              onChange={handleChange('targetRole')}
            >
              {TARGET_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </SelectField>

            <InputField
              id="reg-password"
              label={t('Password')}
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              leftIcon={Lock}
              value={formData.password}
              onChange={handleChange('password')}
              placeholder={t('8+ chars, upper & lower case, a number')}
              error={fieldErrors.password}
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? t('Hide password') : t('Show password')}
                  className="rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <InputField
              id="reg-confirm"
              label={t('Confirm password')}
              type={showConfirmPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              leftIcon={Lock}
              value={formData.confirmPassword}
              onChange={handleChange('confirmPassword')}
              placeholder={t('Re-enter your password')}
              error={fieldErrors.confirmPassword}
              rightAdornment={
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? t('Hide password') : t('Show password')}
                  className="rounded-md p-1 text-slate-400 transition hover:text-slate-700"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              disabled={!authStatus.configured && !APP_CONFIG.isDev}
              className="w-full"
            >
              <span>{authStatus.configured ? t('Create account') : t('Continue in dev preview')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <p className="border-t border-slate-100 pt-4 text-center text-sm text-slate-600">
              {t('Already have an account?')}{' '}
              <Link to="/login" className="font-semibold text-[#4F46E5] hover:underline">
                {t('Sign in')}
              </Link>
            </p>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
