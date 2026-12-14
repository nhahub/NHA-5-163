import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { Link, useRouter } from '../lib/router.jsx';
import { useAppState } from '../context/AppStateContext.jsx';
import { APP_CONFIG } from '../config/env.js';
import { getAuthStatusSummary, loginWithEmail } from '../services/authAdapter.js';
import { isValidEmail } from '../utils/validation.js';
import { Alert, Button, Card, CardBody, InputField } from '../components/ui/index.js';
import { useT } from '../lib/i18n.jsx';

export function LoginPage() {
  const { setSession } = useAppState();
  const { navigate } = useRouter();
  const authStatus = getAuthStatusSummary();
  const { t } = useT();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const nextErrors = {};
    if (!email.trim()) {
      nextErrors.email = t('Email address is required.');
    } else if (!isValidEmail(email)) {
      nextErrors.email = t('Please enter a valid email address.');
    }
    if (!password) {
      nextErrors.password = t('Password is required.');
    } else if (password.length < 6) {
      nextErrors.password = t('Password must be at least 6 characters.');
    }
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!validate()) return;

    setLoading(true);
    try {
      const { user, token } = await loginWithEmail({ email, password });
      setSession(user, token);
      navigate('/analyze');
    } catch (err) {
      setFormError(t(err?.message || 'Unable to sign in right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4">
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold tracking-tight text-ink">{t('Sign in')}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {t('Access Career Copilot to compare your CV with target roles and prepare applications.')}
        </p>
      </div>

      {!authStatus.configured && (
        <Alert
          variant="warning"
          title={APP_CONFIG.isDev ? 'Development-Only Auth Mode' : 'Authentication Not Configured'}
          className="mb-5"
        >
          {APP_CONFIG.isDev
            ? 'No backend auth provider (such as Amazon Cognito) is configured yet. Signing in creates a local development preview session and does not verify credentials or store passwords.'
            : 'An authentication provider has not been configured for this environment. You can still continue to New analysis without signing in.'}
        </Alert>
      )}

      <Card className="!border-0 !bg-transparent !shadow-none">
        <CardBody className="!p-0">
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && <Alert variant="error">{formError}</Alert>}

            <InputField
              id="login-email"
              label={t('Email address')}
              type="email"
              required
              autoComplete="email"
              leftIcon={Mail}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              error={fieldErrors.email}
            />

            <InputField
              id="login-password"
              label={t('Password')}
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="current-password"
              leftIcon={Lock}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t('Enter your password')}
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

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              disabled={!authStatus.configured && !APP_CONFIG.isDev}
              className="w-full"
            >
              <span>{authStatus.configured ? t('Sign in') : t('Continue in dev preview')}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <span>
                {t('Need an account?')}{' '}
                <Link to="/register" className="font-semibold text-[#4F46E5] hover:underline">
                  {t('Create one')}
                </Link>
              </span>
              {!authStatus.configured && (
                <Link to="/analyze" className="text-xs font-medium text-slate-500 hover:text-ink hover:underline">
                  {t('Skip to New analysis')}
                </Link>
              )}
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
