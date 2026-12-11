'use client';

import React, { useEffect, useId, useState } from 'react';
import { EyeIcon, EyeOffIcon, LockIcon } from './AuthIcons';
import { signupPasswordMessage } from './signup-password-validation';

interface PasswordPairFieldsProps {
  idPrefix?: string;
  password: string;
  confirmation: string;
  minLength?: number;
  passwordLabel?: string;
  confirmLabel?: string;
  passwordPlaceholder?: string;
  confirmPlaceholder?: string;
  passwordFieldName?: string;
  confirmFieldName?: string;
  serverPasswordErrors?: string[];
  serverConfirmErrors?: string[];
  forceShowValidation?: boolean;
  inputClassName?: string;
  onPasswordChange: (value: string) => void;
  onConfirmChange: (value: string) => void;
  onPasswordBlur?: () => void;
  onConfirmBlur?: () => void;
}

const defaultInputBase =
  'w-full rounded-xl border bg-white py-1.5 text-sm text-slate-900 outline-none transition focus:border-[#4E45DC] focus:ring-2 focus:ring-[#4E45DC]/20 dark:bg-obsidian-950 dark:text-slate-100';

/**
 * Shared Password + Confirm Password fields with debounced complexity feedback
 * and live match validation reused across SignupForm and PasswordResetForm.
 */
export function PasswordPairFields({
  idPrefix,
  password,
  confirmation,
  minLength = 12,
  passwordLabel = 'Password',
  confirmLabel = 'Confirm Password',
  passwordPlaceholder = `Min ${minLength} chars`,
  confirmPlaceholder = 'Repeat password',
  passwordFieldName = 'password',
  confirmFieldName = 'confirmation',
  serverPasswordErrors = [],
  serverConfirmErrors = [],
  forceShowValidation = false,
  inputClassName = defaultInputBase,
  onPasswordChange,
  onConfirmChange,
  onPasswordBlur,
  onConfirmBlur,
}: PasswordPairFieldsProps) {
  const generatedId = useId();
  const prefix = idPrefix ?? generatedId;

  const [touched, setTouched] = useState({ password: false, confirmation: false });
  const [feedbackReady, setFeedbackReady] = useState(false);
  const [visible, setVisible] = useState({ password: false, confirmation: false });

  useEffect(() => {
    const timer = setTimeout(() => setFeedbackReady(true), 300);
    return () => clearTimeout(timer);
  }, [password]);

  const passwordMessage = signupPasswordMessage(password, minLength);
  const confirmationMatches = confirmation.length > 0 && password === confirmation;

  const showPasswordLocal =
    (forceShowValidation || touched.password || password.length > 0) &&
    (forceShowValidation || feedbackReady);
  const showConfirmLocal = forceShowValidation || touched.confirmation || confirmation.length > 0;

  const passwordErrors = [
    ...new Set([
      ...(showPasswordLocal && passwordMessage ? [passwordMessage] : []),
      ...serverPasswordErrors,
    ]),
  ];
  const confirmErrors = [
    ...new Set([
      ...(showConfirmLocal && !confirmationMatches ? ['Passwords do not match.'] : []),
      ...serverConfirmErrors,
    ]),
  ];

  const passwordId = `${prefix}-${passwordFieldName}`;
  const confirmId = `${prefix}-${confirmFieldName}`;

  return (
    <>
      <div>
        <label
          htmlFor={passwordId}
          className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          {passwordLabel} <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={passwordId}
            name={passwordFieldName}
            type={visible.password ? 'text' : 'password'}
            value={password}
            minLength={minLength}
            maxLength={128}
            onChange={(e) => {
              if (e.target.value !== password) setFeedbackReady(false);
              onPasswordChange(e.target.value);
            }}
            onBlur={() => {
              setFeedbackReady(true);
              setTouched((old) => ({ ...old, password: true }));
              onPasswordBlur?.();
            }}
            placeholder={passwordPlaceholder}
            autoComplete="new-password"
            required
            aria-invalid={passwordErrors.length > 0}
            aria-describedby={`${passwordId}-errors`}
            className={`${inputClassName} pr-10 pl-10 ${
              passwordErrors.length ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
            }`}
          />
          <button
            type="button"
            aria-pressed={visible.password}
            aria-label={visible.password ? 'Hide password' : 'Show password'}
            onClick={() => setVisible((old) => ({ ...old, password: !old.password }))}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            {visible.password ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
          </button>
        </div>
        <div id={`${passwordId}-errors`} aria-live="polite" className="mt-0.5 min-h-8 text-[0.6875rem] leading-4">
          {passwordErrors.length ? (
            <p className="font-medium text-rose-600 dark:text-rose-400">
              {passwordErrors.join(' ')}
            </p>
          ) : feedbackReady && password.length > 0 && !passwordMessage ? (
            <p className="font-medium text-emerald-600 dark:text-emerald-400">
              Strong Password
            </p>
          ) : null}
        </div>
      </div>

      <div>
        <label
          htmlFor={confirmId}
          className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
        >
          {confirmLabel} <span className="text-rose-500">*</span>
        </label>
        <div className="relative">
          <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id={confirmId}
            name={confirmFieldName}
            type={visible.confirmation ? 'text' : 'password'}
            value={confirmation}
            minLength={minLength}
            maxLength={128}
            onChange={(e) => onConfirmChange(e.target.value)}
            onBlur={() => {
              setTouched((old) => ({ ...old, confirmation: true }));
              onConfirmBlur?.();
            }}
            placeholder={confirmPlaceholder}
            autoComplete="new-password"
            required
            aria-invalid={confirmErrors.length > 0}
            aria-describedby={`${confirmId}-errors`}
            className={`${inputClassName} pr-10 pl-10 ${
              confirmErrors.length ? 'border-rose-500' : 'border-slate-200 dark:border-slate-700'
            }`}
          />
          <button
            type="button"
            aria-pressed={visible.confirmation}
            aria-label={visible.confirmation ? 'Hide confirm password' : 'Show confirm password'}
            onClick={() => setVisible((old) => ({ ...old, confirmation: !old.confirmation }))}
            className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            {visible.confirmation ? (
              <EyeOffIcon className="h-4 w-4" />
            ) : (
              <EyeIcon className="h-4 w-4" />
            )}
          </button>
        </div>
        <div id={`${confirmId}-errors`} aria-live="polite" className="mt-0.5 min-h-4 text-[0.6875rem] leading-4">
          {confirmErrors.length ? (
            <p className="font-medium text-rose-600 dark:text-rose-400">
              {confirmErrors[0]}
            </p>
          ) : confirmationMatches ? (
            <p className="font-medium text-emerald-600 dark:text-emerald-400">
              Password match
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}
