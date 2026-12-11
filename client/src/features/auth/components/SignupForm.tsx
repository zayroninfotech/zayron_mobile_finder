'use client';

import React, { useEffect, useId, useRef, useState, type FormEvent } from 'react';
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
  UserIcon,
  UserPlusIcon,
} from './AuthIcons';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PasswordPairFields } from './PasswordPairFields';
import { signupPasswordMessage } from './signup-password-validation';
import { signupUsernameMessage } from './signup-username-validation';

const GMAIL_PATTERN = /^[a-z0-9._%+-]+@gmail\.com$/;

const initialFields = {
  full_name: '',
  username: '',
  email: '',
  password: '',
  confirmation: '',
};
type FieldName = keyof typeof initialFields;
type Availability = { username: string; status: 'available' | 'taken' | 'error' };
type EmailAvailability = { email: string; status: 'available' | 'taken' | 'error' };

interface SignupFormProps {
  onSuccess?: () => void;
  onVerified?: () => void;
  onSwitchTab?: (tab: 'login') => void;
  onSwitchToLogin?: () => void;
  onVerificationChange?: (awaiting: boolean) => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
  variant?: 'page' | 'modal';
}

function messageFor(error: unknown, fallback: string) {
  return error instanceof HttpClientError ? error.message : fallback;
}

export function SignupForm({
  onSuccess,
  onVerified,
  onSwitchTab,
  onSwitchToLogin,
  onVerificationChange,
  onBusyChange,
  disabled = false,
}: SignupFormProps) {
  const router = useRouter();
  const notify = useNotify();
  const id = useId();

  const [fields, setFields] = useState(initialFields);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<ApiFieldErrors>({});
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [checkVersion, setCheckVersion] = useState(0);
  const [emailAvailability, setEmailAvailability] = useState<EmailAvailability | null>(null);
  const [emailCheckVersion, setEmailCheckVersion] = useState(0);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const inFlight = useRef(false);
  const mounted = useRef(false);

  const goToLogin = () => (onSwitchTab ? onSwitchTab('login') : onSwitchToLogin?.());

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      onBusyChange?.(false);
    };
  }, [onBusyChange]);

  const username = fields.username.trim();
  const email = fields.email.trim().toLowerCase();
  const usernameMessage = signupUsernameMessage(username);
  const usernameValid = usernameMessage === '';
  const emailValid = email.length <= 254 && GMAIL_PATTERN.test(email);
  const passwordMessage = signupPasswordMessage(fields.password);
  const confirmationMatches =
    fields.confirmation.length > 0 && fields.password === fields.confirmation;
  const currentAvailability = availability?.username === username ? availability.status : null;
  const checking = usernameValid && currentAvailability === null;
  const currentEmailAvailability = emailAvailability?.email === email ? emailAvailability.status : null;
  const emailChecking = emailValid && currentEmailAvailability === null;

  useEffect(() => {
    if (verificationEmail || !emailValid) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await userAuthApi.emailAvailability(email);
        if (active) {
          setEmailAvailability({ email, status: result.available ? 'available' : 'taken' });
        }
      } catch {
        if (active) {
          setEmailAvailability({ email, status: 'error' });
        }
      }
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [email, emailValid, emailCheckVersion, verificationEmail]);

  useEffect(() => {
    if (verificationEmail || !usernameValid) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await userAuthApi.usernameAvailability(username);
        if (active) {
          setAvailability({ username, status: result.available ? 'available' : 'taken' });
        }
      } catch {
        if (active) {
          setAvailability({ username, status: 'error' });
        }
      }
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [username, usernameValid, checkVersion, verificationEmail]);

  function change(field: FieldName, value: string) {
    setFields((old) => ({ ...old, [field]: value }));
    setServerErrors((old) => {
      const next = { ...old };
      delete next[field];
      if (field === 'full_name' || field === 'email' || field === 'username') delete next.password;
      return next;
    });
    setFormError('');
    if (field === 'username' && value.trim() !== username) setAvailability(null);
    if (field === 'email' && value.trim().toLowerCase() !== email) setEmailAvailability(null);
  }

  function blur(field: FieldName) {
    setTouched((old) => ({ ...old, [field]: true }));
    if (field === 'username' && usernameValid && currentAvailability === null) {
      setCheckVersion((old) => old + 1);
    }
    if (field === 'email' && emailValid && currentEmailAvailability === null) {
      setEmailCheckVersion((old) => old + 1);
    }
  }

  const localErrors: Record<FieldName, string[]> = {
    full_name: !fields.full_name.trim()
      ? ['Enter your full name.']
      : Array.from(fields.full_name.trim()).length > 160
        ? ['Use no more than 160 characters.']
        : [],
    username: usernameMessage
      ? [usernameMessage]
      : currentAvailability === 'taken'
        ? ['This username is already in use.']
        : [],
    email: !emailValid
      ? ['Enter a valid @gmail.com address.']
      : currentEmailAvailability === 'taken'
        ? ['An account with this email already exists.']
        : [],
    password: passwordMessage ? [passwordMessage] : [],
    confirmation: confirmationMatches ? [] : ['Passwords do not match.'],
  };
  const valid = Object.values(localErrors).every((errors) => errors.length === 0);

  function errorsFor(field: FieldName) {
    const hasInteracted = touched[field] || fields[field].length > 0;
    return [...new Set([...(hasInteracted ? localErrors[field] : []), ...(serverErrors[field] ?? [])])];
  }

  async function run(action: () => Promise<void>) {
    if (inFlight.current || disabled) return;
    inFlight.current = true;
    setBusy(true);
    onBusyChange?.(true);
    setFormError('');
    setNotice('');
    try {
      await action();
    } finally {
      inFlight.current = false;
      if (mounted.current) {
        setBusy(false);
        onBusyChange?.(false);
      }
    }
  }

  function startVerification(address: string) {
    if (!mounted.current) return;
    setVerificationEmail(address);
    setCode('');
    setSubmitted(false);
    setFields((old) => ({ ...old, password: '', confirmation: '' }));
    onVerificationChange?.(true);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    setTouched({
      full_name: true,
      username: true,
      email: true,
      password: true,
      confirmation: true,
    });
    if (!valid) return;
    setServerErrors({});
    void run(async () => {
      try {
        if (currentEmailAvailability !== 'available') {
          try {
            const emailResult = await userAuthApi.emailAvailability(email);
            if (!mounted.current) return;
            if (!emailResult.available) {
              setEmailAvailability({ email, status: 'taken' });
              return;
            }
            setEmailAvailability({ email, status: 'available' });
          } catch {
            if (mounted.current) {
              setEmailAvailability({ email, status: 'error' });
              setFormError('Unable to verify Gmail availability. Please try again.');
            }
            return;
          }
        }

        if (currentAvailability !== 'available') {
          try {
            const availabilityResult = await userAuthApi.usernameAvailability(username);
            if (!mounted.current) return;
            if (!availabilityResult.available) {
              setAvailability({ username, status: 'taken' });
              return;
            }
            setAvailability({ username, status: 'available' });
          } catch {
            if (mounted.current) {
              setAvailability({ username, status: 'error' });
              setFormError('Unable to verify username availability. Please try again.');
            }
            return;
          }
        }

        const result = await userAuthApi.signup({
          full_name: fields.full_name.trim(),
          username,
          email,
          password: fields.password,
        });
        if (!result.success || !result.data?.email_verification_required) {
          if (mounted.current) {
            setFormError(result.error?.message ?? 'Unable to create your account.');
          }
          return;
        }
        startVerification(result.data.email);
        if (mounted.current) setNotice('A 6-digit verification code has been sent to your email.');
      } catch (error) {
        if (!mounted.current) return;
        if (error instanceof HttpClientError) {
          if (error.status === 503 && error.code === 'email_delivery_failed') {
            startVerification(email);
            setFormError('Account created. Email delivery failed. Request a new code below.');
            return;
          }
          setServerErrors(error.fieldErrors);
          const unknownFields = Object.keys(error.fieldErrors).filter(
            (key) => !Object.prototype.hasOwnProperty.call(initialFields, key),
          );
          if (unknownFields.length) {
            setFormError(unknownFields.flatMap((key) => error.fieldErrors[key]).join(' '));
          } else if (Object.keys(error.fieldErrors).length === 0) {
            setFormError(error.message);
          }
        } else {
          setFormError('Unable to connect. Check your connection and try again.');
        }
      }
    });
  }

  function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!verificationEmail || !/^\d{6}$/.test(code)) return;
    void run(async () => {
      try {
        const result = await userAuthApi.verifySignup(verificationEmail, code);
        if (!mounted.current) return;
        const account = result.data?.account;
        if (!result.success || !account) {
          setFormError(result.error?.message ?? 'Unable to verify your email.');
          return;
        }
        notify.success(authSuccessMessage(account), undefined, authToastOptions(account));
        onVerificationChange?.(false);
        onVerified?.();
        onSuccess?.();
        if (!onVerified) {
          router.push(
            account.role === 'SUPERADMIN' ? APP_ROUTES.saDashboard : APP_ROUTES.dashboard,
          );
          router.refresh();
        }
      } catch (error) {
        if (mounted.current) {
          setFormError(messageFor(error, 'Unable to verify your email. Please try again.'));
        }
      }
    });
  }

  function handleResend() {
    if (!verificationEmail) return;
    void run(async () => {
      try {
        await userAuthApi.resendSignupVerification(verificationEmail);
        if (mounted.current) {
          setNotice('If an unverified account matches this email, a new code has been sent.');
        }
      } catch (error) {
        if (mounted.current) {
          setFormError(messageFor(error, 'Unable to resend the verification code.'));
        }
      }
    });
  }

  const locked = busy || disabled;
  const inputBase =
    'w-full rounded-xl border bg-white py-1.5 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:bg-obsidian-950 dark:text-slate-100';

  if (verificationEmail) {
    return (
      <form onSubmit={handleVerify} className="space-y-4">
        <fieldset disabled={locked} className="min-w-0 space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-500/25 bg-indigo-50/70 px-3.5 py-3 text-xs leading-relaxed text-indigo-950 dark:bg-indigo-950/35 dark:text-indigo-200">
            <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#4E45DC] dark:text-indigo-400" />
            <span>Enter the 6-digit verification code sent to {verificationEmail}.</span>
          </div>

          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {formError}
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/30 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              {notice}
            </div>
          ) : null}

          <div>
            <label
              htmlFor={`${id}-otp`}
              className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Email Verification Code <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${id}-otp`}
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              autoFocus
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, '').slice(0, 6));
                setFormError('');
              }}
              placeholder="000000"
              className={`${inputBase} border-slate-200 px-4 text-center font-mono tracking-[0.5em] dark:border-slate-700`}
            />
          </div>

          <button
            type="submit"
            disabled={locked || code.length !== 6}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E45DC] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#4E45DC]/25 transition hover:bg-[#3F37B8] disabled:opacity-60"
          >
            {busy ? <LoaderIcon className="h-4 w-4 animate-spin" /> : null}
            <span>{busy ? 'Verifying Email...' : 'Verify Email & Continue'}</span>
          </button>

          <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-xs dark:border-slate-800">
            <button
              type="button"
              onClick={handleResend}
              className="cursor-pointer font-semibold text-[#4E45DC] hover:underline dark:text-indigo-400"
            >
              Resend code
            </button>
            <button
              type="button"
              onClick={() => {
                onVerificationChange?.(false);
                goToLogin();
              }}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>Back to Sign In</span>
            </button>
          </div>
        </fieldset>
      </form>
    );
  }

  const fullNameErrors = errorsFor('full_name');
  const usernameErrors = errorsFor('username');
  const emailErrors = errorsFor('email');
  const passwordErrors = errorsFor('password');
  const confirmErrors = errorsFor('confirmation');

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-2">
      <GoogleSignInButton
        mode="signup"
        label="Sign Up with Google"
        disabled={locked}
        onSuccess={onSuccess}
        onError={(msg) => setFormError(msg)}
      />

      <div className="relative flex items-center">
        <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
        <span className="px-3 text-[0.625rem] font-semibold uppercase tracking-wider text-slate-400">
          or create with Gmail
        </span>
        <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
      </div>

      {formError ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {formError}
        </div>
      ) : null}

      <fieldset disabled={locked} className="min-w-0 space-y-0.5">
        <div>
          <label
            htmlFor={`${id}-full_name`}
            className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Full Name <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id={`${id}-full_name`}
              name="full_name"
              type="text"
              value={fields.full_name}
              onChange={(e) => change('full_name', e.target.value)}
              onBlur={() => blur('full_name')}
              placeholder="Your full name"
              autoComplete="name"
              required
              aria-invalid={fullNameErrors.length > 0}
              aria-describedby={`${id}-full_name-errors`}
              className={`${inputBase} pr-3.5 pl-10 ${fullNameErrors.length ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
                }`}
            />
          </div>
          <div id={`${id}-full_name-errors`} aria-live="polite" className="mt-0.5 min-h-4 text-[0.6875rem] leading-4">
            {fullNameErrors.length ? (
              <p className="font-medium text-rose-600 dark:text-rose-400">
                {fullNameErrors[0]}
              </p>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor={`${id}-username`}
            className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Username <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id={`${id}-username`}
              name="username"
              type="text"
              value={fields.username}
              onChange={(e) => change('username', e.target.value)}
              onBlur={() => blur('username')}
              placeholder="username"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              aria-invalid={usernameErrors.length > 0}
              aria-describedby={`${id}-username-errors ${id}-availability`}
              className={`${inputBase} pr-3.5 pl-10 ${usernameErrors.length ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
                }`}
            />
          </div>
          <div id={`${id}-username-errors`} aria-live="polite" className="mt-0.5 min-h-4 text-[0.6875rem] leading-4">
            {usernameErrors.length ? (
              <p className="font-medium text-rose-600 dark:text-rose-400">
                {usernameErrors[0]}
              </p>
            ) : checking ? (
              <span id={`${id}-availability`} className="text-slate-500 dark:text-slate-400">
                Checking availability...
              </span>
            ) : currentAvailability === 'available' && !serverErrors.username ? (
              <span id={`${id}-availability`} className="font-medium text-emerald-600 dark:text-emerald-400">
                Username available.
              </span>
            ) : currentAvailability === 'error' ? (
              <button
                id={`${id}-availability`}
                type="button"
                onClick={() => {
                  setAvailability(null);
                  setCheckVersion((old) => old + 1);
                }}
                className="cursor-pointer font-medium text-[#4E45DC] hover:underline dark:text-indigo-400"
              >
                Retry username check
              </button>
            ) : null}
          </div>
        </div>

        <div>
          <label
            htmlFor={`${id}-email`}
            className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            Gmail Address <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id={`${id}-email`}
              name="email"
              type="email"
              value={fields.email}
              onChange={(e) => change('email', e.target.value)}
              onBlur={() => blur('email')}
              placeholder="your gmail"
              autoComplete="email"
              spellCheck={false}
              required
              aria-invalid={emailErrors.length > 0}
              aria-describedby={`${id}-email-errors ${id}-email-availability`}
              className={`${inputBase} pr-3.5 pl-10 ${emailErrors.length ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
                }`}
            />
          </div>
          <div id={`${id}-email-errors`} aria-live="polite" className="mt-0.5 min-h-4 text-[0.6875rem] leading-4">
            {emailErrors.length ? (
              <p className="font-medium text-rose-600 dark:text-rose-400">
                {emailErrors[0]}
              </p>
            ) : emailChecking ? (
              <span id={`${id}-email-availability`} className="text-slate-500 dark:text-slate-400">
                Checking availability...
              </span>
            ) : currentEmailAvailability === 'available' && !serverErrors.email ? (
              <span id={`${id}-email-availability`} className="font-medium text-emerald-600 dark:text-emerald-400">
                Gmail available.
              </span>
            ) : currentEmailAvailability === 'error' ? (
              <button
                id={`${id}-email-availability`}
                type="button"
                onClick={() => {
                  setEmailAvailability(null);
                  setEmailCheckVersion((old) => old + 1);
                }}
                className="cursor-pointer font-medium text-[#4E45DC] hover:underline dark:text-indigo-400"
              >
                Retry email check
              </button>
            ) : null}
          </div>
        </div>

        <PasswordPairFields
          idPrefix={id}
          password={fields.password}
          confirmation={fields.confirmation}
          minLength={12}
          passwordLabel="Password"
          confirmLabel="Confirm Password"
          passwordPlaceholder="Min 12 chars"
          confirmPlaceholder="Repeat password"
          passwordFieldName="password"
          confirmFieldName="confirmation"
          serverPasswordErrors={serverErrors.password}
          serverConfirmErrors={serverErrors.confirmation}
          forceShowValidation={submitted}
          inputClassName={inputBase}
          onPasswordChange={(value) => change('password', value)}
          onConfirmChange={(value) => change('confirmation', value)}
          onPasswordBlur={() => blur('password')}
          onConfirmBlur={() => blur('confirmation')}
        />

        <button
          type="submit"
          disabled={locked}
          className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4E45DC] px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-[#4E45DC]/25 transition hover:bg-[#3F37B8] disabled:opacity-60"
        >
          {busy ? <LoaderIcon className="h-4 w-4 animate-spin" /> : <UserPlusIcon className="h-4 w-4" />}
          <span>{busy ? 'Provisioning Account...' : 'Create ZayroFinder Account'}</span>
        </button>
      </fieldset>

      <div className="flex flex-col items-center justify-center gap-1.5 border-t border-slate-200 pt-2.5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <span>
          Already have an account?{' '}
          <button
            type="button"
            onClick={goToLogin}
            className="cursor-pointer font-bold text-[#4E45DC] hover:underline dark:text-indigo-400"
          >
            Sign In
          </button>
        </span>
        {emailValid ? (
          <button
            type="button"
            onClick={() => {
              setFormError('');
              setNotice('');
              startVerification(email);
            }}
            className="cursor-pointer font-semibold text-[#4E45DC] hover:underline dark:text-indigo-400"
          >
            Have a code?
          </button>
        ) : null}
      </div>
    </form>
  );
}
