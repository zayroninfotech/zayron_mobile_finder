'use client';

import React, { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { userAuthApi } from '@/features/auth/services/user-auth-api';
import { useNotify } from '@/shared/components/ToastProvider';
import { APP_ROUTES } from '@/shared/constants/app-routes';
import { HttpClientError } from '@/shared/services/http-client';
import { authSuccessMessage, authToastOptions } from '@/shared/utils/user-display';
import {
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LoaderIcon,
  LockIcon,
  MailIcon,
} from './AuthIcons';
import { GoogleSignInButton } from './GoogleSignInButton';

interface LoginFormProps {
  onSuccess?: () => void;
  onSwitchTab?: (tab: 'signup' | 'reset') => void;
  onSwitchToSignup?: () => void;
  onForgotPassword?: () => void;
}

export function LoginForm({
  onSuccess,
  onSwitchTab,
  onSwitchToSignup,
  onForgotPassword,
}: LoginFormProps) {
  const router = useRouter();
  const notify = useNotify();
  const formId = useId();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [verificationNotice, setVerificationNotice] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [touched, setTouched] = useState<{ identifier?: boolean; password?: boolean }>({});
  const [dirty, setDirty] = useState<{ identifier?: boolean; password?: boolean }>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const goToSignup = () => (onSwitchTab ? onSwitchTab('signup') : onSwitchToSignup?.());
  const goToReset = () => (onSwitchTab ? onSwitchTab('reset') : onForgotPassword?.());

  const validateField = (name: 'identifier' | 'password', value: string): string => {
    const trimmed = value.trim();
    if (name === 'identifier') {
      if (!trimmed) return 'Enter your Gmail address or username.';
      if (trimmed.includes('@') && !/^[a-z0-9._%+-]+@gmail\.com$/i.test(trimmed)) {
        return 'Enter a valid @gmail.com address or username.';
      }
      return '';
    }
    if (!value) return 'Enter your password.';
    return '';
  };

  const handleBlur = (name: 'identifier' | 'password') => {
    if (!dirty[name]) return;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const value = name === 'identifier' ? identifier : password;
    const message = validateField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: message }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setVerificationNotice('');

    const nextErrors = {
      identifier: validateField('identifier', identifier),
      password: validateField('password', password),
    };
    setTouched({ identifier: true, password: true });
    setFieldErrors(nextErrors);
    if (nextErrors.identifier || nextErrors.password) return;

    setLoading(true);
    try {
      const normalizedIdentifier = identifier.includes('@')
        ? identifier.trim().toLowerCase()
        : identifier.trim();
      const result = await userAuthApi.login({
        identifier: normalizedIdentifier,
        password,
      });
      const account = result.data?.account;
      if (!result.success || !account) {
        throw new Error(result.error?.message ?? 'Invalid email/username or password.');
      }

      setNeedsVerification(false);
      notify.success(authSuccessMessage(account), undefined, authToastOptions(account));
      onSuccess?.();
      router.push(account.role === 'SUPERADMIN' ? APP_ROUTES.saDashboard : APP_ROUTES.dashboard);
      router.refresh();
    } catch (cause: unknown) {
      if (cause instanceof HttpClientError && cause.code === 'email_not_verified') {
        setNeedsVerification(true);
      }
      setFormError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Invalid email/username or password.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setFormError('');
    setVerificationNotice('');
    setLoading(true);
    try {
      await userAuthApi.resendSignupVerification(identifier.trim().toLowerCase());
      setVerificationNotice('If your account is awaiting verification, a new code has been sent.');
    } catch (cause: unknown) {
      setFormError(
        cause instanceof Error ? cause.message : 'Unable to resend the verification code.',
      );
    } finally {
      setLoading(false);
    }
  };

  const identifierError = touched.identifier ? fieldErrors.identifier : '';
  const passwordError = touched.password ? fieldErrors.password : '';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <GoogleSignInButton
        mode="login"
        label="Continue with Google"
        disabled={loading}
        onSuccess={onSuccess}
        onError={(msg) => setFormError(msg)}
      />

      <div className="relative flex items-center py-0.5">
        <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
        <span className="px-3 text-[0.6875rem] font-semibold uppercase tracking-wider text-slate-400">
          use email or username
        </span>
        <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {formError}
        </div>
      ) : null}

      {verificationNotice ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          {verificationNotice}
        </div>
      ) : null}

      <div>
        <label
          htmlFor={`${formId}-identifier`}
          className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Gmail or Username <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`${formId}-identifier`}
            name="identifier"
            type="text"
            value={identifier}
            onChange={(e) => {
              const next = e.target.value;
              setIdentifier(next);
              setDirty((prev) => ({ ...prev, identifier: true }));
              setFormError('');
              if (fieldErrors.identifier) {
                setFieldErrors((prev) => ({
                  ...prev,
                  identifier: validateField('identifier', next),
                }));
              }
            }}
            onBlur={() => handleBlur('identifier')}
            placeholder="gmail or username"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            autoFocus
            required
            aria-invalid={Boolean(identifierError)}
            aria-describedby={identifierError ? `${formId}-identifier-error` : undefined}
            className={`w-full rounded-xl border bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:bg-obsidian-950 dark:text-slate-100 ${identifierError ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
              }`}
          />
        </div>
        <div className="mt-1 min-h-4 text-[0.6875rem] leading-4">
          {identifierError ? (
            <p
              id={`${formId}-identifier-error`}
              className="font-medium text-rose-600 dark:text-rose-400"
            >
              {identifierError}
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label
            htmlFor={`${formId}-password`}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Password <span className="text-rose-500">*</span>
          </label>
          <button
            type="button"
            onClick={goToReset}
            className="cursor-pointer text-xs font-semibold text-[#4E45DC] hover:underline dark:text-indigo-400"
          >
            Forgot password?
          </button>
        </div>
        <div className="relative">
          <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`${formId}-password`}
            name="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              const next = e.target.value;
              setPassword(next);
              setDirty((prev) => ({ ...prev, password: true }));
              setFormError('');
              if (fieldErrors.password) {
                setFieldErrors((prev) => ({
                  ...prev,
                  password: validateField('password', next),
                }));
              }
            }}
            onBlur={() => handleBlur('password')}
            placeholder="Enter password"
            autoComplete="current-password"
            enterKeyHint="done"
            required
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? `${formId}-password-error` : undefined}
            className={`w-full rounded-xl border bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:bg-obsidian-950 dark:text-slate-100 ${passwordError ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
              }`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-pressed={showPassword}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
          </button>
        </div>
        <div className="mt-1 min-h-4 text-[0.6875rem] leading-4">
          {passwordError ? (
            <p
              id={`${formId}-password-error`}
              className="font-medium text-rose-600 dark:text-rose-400"
            >
              {passwordError}
            </p>
          ) : null}
        </div>
      </div>

      {needsVerification && identifier.includes('@') ? (
        <button
          type="button"
          onClick={() => void handleResendVerification()}
          disabled={loading}
          className="w-full cursor-pointer text-xs font-semibold text-[#4E45DC] hover:underline disabled:opacity-60 dark:text-indigo-400"
        >
          Resend email verification code
        </button>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E45DC] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#4E45DC]/25 transition hover:bg-[#3F37B8] disabled:opacity-60"
      >
        {loading ? <LoaderIcon className="h-4 w-4 animate-spin" /> : <KeyRoundIcon className="h-4 w-4" />}
        <span>{loading ? 'Authenticating...' : 'Sign In to ZayroFinder'}</span>
      </button>

      <div className="border-t border-slate-200 pt-3.5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        New to ZayroFinder?{' '}
        <button
          type="button"
          onClick={goToSignup}
          className="cursor-pointer font-bold text-[#4E45DC] hover:underline dark:text-indigo-400"
        >
          Create Account
        </button>
      </div>
    </form>
  );
}
