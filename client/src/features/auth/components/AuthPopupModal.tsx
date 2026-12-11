'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuthModal } from '@/features/auth/hooks/use-auth-modal';
import { BrandLogo } from '@/shared/components/BrandLogo';
import { CloseIcon, ShieldCheckIcon } from './AuthIcons';
import { LoginForm } from './LoginForm';
import { PasswordResetForm } from './PasswordResetForm';
import { SignupForm } from './SignupForm';

export function AuthPopupModal() {
  const { isOpen, activeTab, closeAuthModal, switchTab } = useAuthModal();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const pressedOutsideRef = useRef(false);
  const [signupAwaitingVerification, setSignupAwaitingVerification] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) setSignupAwaitingVerification(false);
  }, [isOpen, activeTab]);

  const isOutsideDialog = (e: React.PointerEvent<HTMLDialogElement>, dialog: HTMLDialogElement) => {
    const rect = dialog.getBoundingClientRect();
    return (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    );
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        closeAuthModal();
      }}
      onClose={() => {
        if (isOpen) closeAuthModal();
      }}
      onPointerDown={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        pressedOutsideRef.current = e.target === dialog && isOutsideDialog(e, dialog);
      }}
      onPointerUp={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const shouldClose =
          pressedOutsideRef.current && e.target === dialog && isOutsideDialog(e, dialog);
        pressedOutsideRef.current = false;
        if (shouldClose) closeAuthModal();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/65 backdrop:backdrop-blur-sm dark:border-slate-800 dark:bg-obsidian-900 dark:text-slate-100"
    >
      {isOpen ? (
        <div className="max-h-[94dvh] overflow-y-auto px-6 py-4">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" />
              <div>
                <h1
                  id="auth-modal-title"
                  className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                >
                  {activeTab === 'login' && 'Sign In to ZayroFinder'}
                  {activeTab === 'signup' && 'Create Operator Account'}
                  {activeTab === 'reset' && 'Reset Account Password'}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close modal"
              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </div>

          {activeTab !== 'reset' && !signupAwaitingVerification ? (
            <div className="mb-3 grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-obsidian-950">
              <button
                type="button"
                onClick={() => switchTab('login')}
                className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition ${activeTab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchTab('signup')}
                className={`cursor-pointer rounded-lg py-1.5 text-xs font-bold transition ${activeTab === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                  }`}
              >
                Create Account
              </button>
            </div>
          ) : null}

          {activeTab === 'login' ? (
            <LoginForm onSuccess={closeAuthModal} onSwitchTab={(tab) => switchTab(tab)} />
          ) : null}
          {activeTab === 'signup' ? (
            <SignupForm
              onSuccess={closeAuthModal}
              onSwitchTab={(tab) => switchTab(tab)}
              onVerificationChange={setSignupAwaitingVerification}
            />
          ) : null}
          {activeTab === 'reset' ? (
            <PasswordResetForm onSuccess={closeAuthModal} onSwitchTab={(tab) => switchTab(tab)} />
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
