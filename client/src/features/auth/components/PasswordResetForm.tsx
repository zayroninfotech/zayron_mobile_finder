'use client';

import React, { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { userAuthApi } from '@/features/auth/services/user-auth-api';
import { useNotify } from '@/shared/components/ToastProvider';
import { APP_ROUTES } from '@/shared/constants/app-routes';
import { HttpClientError, type ApiFieldErrors } from '@/shared/services/http-client';
import { authSuccessMessage, authToastOptions } from '@/shared/utils/user-display';
import {
  ArrowLeftIcon,
  CheckCircleIcon,
  LoaderIcon,
  MailIcon,
  SendIcon,
} from './AuthIcons';
import { PasswordPairFields } from './PasswordPairFields';
import { signupPasswordMessage } from './signup-password-validation';

interface PasswordResetFormProps {
  onSuccess?: () => void;
  onSwitchTab?: (tab: 'login') => void;
  onSwitchToLogin?: () => void;
  role?: 'USER' | 'SUPERADMIN';
}

const GMAIL_PATTERN = /^[a-z0-9._%+-]+@gmail\.com$/;

export function PasswordResetForm({
  onSuccess,
  onSwitchTab,
  onSwitchToLogin,
  role,
}: PasswordResetFormProps) {
  const router = useRouter();
  const notify = useNotify();
  const id = useId();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submittedReset, setSubmittedReset] = useState(false);
  const [serverErrors, setServerErrors] = useState<ApiFieldErrors>({});
  const [awaitingCode, setAwaitingCode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sentMessage, setSentMessage] = useState('');
  const [error, setError] = useState('');

  const goToLogin = () => (onSwitchTab ? onSwitchTab('login') : onSwitchToLogin?.());
  const normalizedEmail = email.trim().toLowerCase();
  const minLen = role === 'SUPERADMIN' ? 14 : 12;
  const passwordMessage = signupPasswordMessage(newPassword, minLen);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSentMessage('');

    if (!GMAIL_PATTERN.test(normalizedEmail)) {
      setError('Enter a valid registered @gmail.com address.');
      return;
    }

    if (awaitingCode) {
      setSubmittedReset(true);
      if (!/^\d{6}$/.test(code)) {
        setError('Enter the 6-digit verification code sent to your Gmail.');
        return;
      }
      if (passwordMessage || newPassword !== confirmPassword) {
        return;
      }
    }

    setLoading(true);
    setServerErrors({});
    try {
      if (!awaitingCode) {
        await userAuthApi.requestPasswordReset(normalizedEmail, role);
        setAwaitingCode(true);
        setSubmittedReset(false);
        setNewPassword('');
        setConfirmPassword('');
        setSentMessage(`If an account matches ${normalizedEmail}, a 6-digit verification code has been sent.`);
        notify.info('Password Reset Requested', `Check ${normalizedEmail} for your 6-digit code.`);
      } else {
        const result = await userAuthApi.confirmPasswordReset({
          email: normalizedEmail,
          code,
          new_password: newPassword,
          ...(role ? { role } : {}),
        });
        const account = result.data?.account;
        if (!result.success || !account) {
          setError(result.error?.message ?? 'Unable to process password reset.');
          return;
        }
        notify.success(authSuccessMessage(account), undefined, authToastOptions(account));
        onSuccess?.();
        router.push(
          account.role === 'SUPERADMIN' ? APP_ROUTES.saDashboard : APP_ROUTES.dashboard,
        );
        router.refresh();
      }
    } catch (cause: unknown) {
      if (cause instanceof HttpClientError) {
        setServerErrors(cause.fieldErrors);
        const pwErrs = cause.fieldErrors?.new_password;
        if (pwErrs?.length && Object.keys(cause.fieldErrors).length === 1) {
          return;
        }
      }
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Unable to process password reset.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setLoading(true);
    try {
      await userAuthApi.requestPasswordReset(normalizedEmail, role);
      setSentMessage(`A fresh 6-digit reset code was dispatched to ${normalizedEmail} if registered.`);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : 'Unable to resend the reset code.');
    } finally {
      setLoading(false);
    }
  };

  const inputBase =
    'w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-100';

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
        Enter your registered Gmail address to receive a 6-digit password reset verification code.
      </p>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </div>
      ) : null}

      {sentMessage ? (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-50 px-3.5 py-3 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
          <span>{sentMessage}</span>
        </div>
      ) : null}

      <div>
        <label
          htmlFor={`${id}-reset-email`}
          className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          Registered Gmail Address <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={`${id}-reset-email`}
            name="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError('');
            }}
            placeholder="name@gmail.com"
            autoComplete="email"
            spellCheck={false}
            readOnly={awaitingCode}
            required
            className={inputBase}
          />
        </div>
      </div>

      {awaitingCode ? (
        <>
          <div>
            <label
              htmlFor={`${id}-reset-code`}
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              6-Digit Verification Code <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${id}-reset-code`}
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError('');
              }}
              placeholder="000000"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-center font-mono text-sm tracking-[0.5em] text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-100"
            />
          </div>

          <PasswordPairFields
            idPrefix={id}
            password={newPassword}
            confirmation={confirmPassword}
            minLength={minLen}
            passwordLabel="New Password"
            confirmLabel="Confirm New Password"
            passwordPlaceholder={`Min ${minLen} characters`}
            confirmPlaceholder="Repeat new password"
            passwordFieldName="new_password"
            confirmFieldName="confirm_password"
            serverPasswordErrors={serverErrors.new_password}
            serverConfirmErrors={serverErrors.confirm_password}
            forceShowValidation={submittedReset}
            inputClassName="w-full rounded-xl border bg-white py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:bg-obsidian-950 dark:text-slate-100"
            onPasswordChange={(value) => {
              setNewPassword(value);
              setServerErrors((prev) => ({ ...prev, new_password: [] }));
              setError('');
            }}
            onConfirmChange={(value) => {
              setConfirmPassword(value);
              setServerErrors((prev) => ({ ...prev, confirm_password: [] }));
              setError('');
            }}
          />
        </>
      ) : null}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E45DC] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#4E45DC]/25 transition hover:bg-[#3F37B8] disabled:opacity-60"
      >
        {loading ? <LoaderIcon className="h-4 w-4 animate-spin" /> : <SendIcon className="h-4 w-4" />}
        <span>
          {loading
            ? 'Processing...'
            : awaitingCode
              ? 'Set New Password'
              : 'Send Verification Code'}
        </span>
      </button>

      {awaitingCode ? (
        <button
          type="button"
          onClick={() => void handleResend()}
          disabled={loading}
          className="w-full cursor-pointer text-xs font-semibold text-[#4E45DC] hover:underline disabled:opacity-60 dark:text-indigo-400"
        >
          Resend code
        </button>
      ) : null}

      <div className="border-t border-slate-200 pt-3 text-center dark:border-slate-800">
        <button
          type="button"
          onClick={goToLogin}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" />
          <span>Back to Sign In</span>
        </button>
      </div>
    </form>
  );
}
