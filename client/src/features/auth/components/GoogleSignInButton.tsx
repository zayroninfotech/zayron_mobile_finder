'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { userAuthApi } from '@/features/auth/services/user-auth-api';
import { useNotify } from '@/shared/components/ToastProvider';
import { APP_ROUTES } from '@/shared/constants/app-routes';
import { authSuccessMessage, authToastOptions } from '@/shared/utils/user-display';
import { LoaderIcon } from './AuthIcons';

const GIS_SCRIPT_URL = 'https://accounts.google.com/gsi/client';
const GIS_SCRIPT_ID = 'google-gsi-client';
const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
let initializedClientId: string | null = null;
const credentialHandlers = new Map<symbol, (response: CredentialResponse) => void>();

interface GoogleSignInButtonProps {
  mode?: 'login' | 'signup';
  label?: string;
  disabled?: boolean;
  onSuccess?: () => void;
  onError?: (message: string) => void;
}

export function GoogleSignInButton({
  mode = 'login',
  label = 'Continue with Google',
  disabled = false,
  onSuccess,
  onError,
}: GoogleSignInButtonProps) {
  const router = useRouter();
  const notify = useNotify();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [gisLoaded, setGisLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [gisUnavailable, setGisUnavailable] = useState(!GOOGLE_CLIENT_ID);

  const handleCredential = useCallback(
    async (response: CredentialResponse) => {
      if (!response.credential) {
        onError?.('Google sign-in was cancelled or failed.');
        return;
      }
      setLoading(true);
      onError?.('');
      try {
        const result = await userAuthApi.googleLogin({ id_token: response.credential });
        const account = result.data?.account;
        if (!result.success || !account) {
          throw new Error(result.error?.message ?? 'Google authentication failed.');
        }
        notify.success(authSuccessMessage(account), undefined, authToastOptions(account));
        onSuccess?.();
        router.push(account.role === 'SUPERADMIN' ? APP_ROUTES.saDashboard : APP_ROUTES.dashboard);
        router.refresh();
      } catch (cause: unknown) {
        onError?.(
          cause instanceof Error && cause.message
            ? cause.message
            : 'Google sign-in failed. Please try again.',
        );
      } finally {
        setLoading(false);
      }
    },
    [notify, onError, onSuccess, router],
  );

  const credentialHandlerRef = useRef(handleCredential);
  useEffect(() => {
    credentialHandlerRef.current = handleCredential;
  }, [handleCredential]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      setGisUnavailable(true);
      return;
    }
    if (window.google?.accounts?.id) {
      setGisLoaded(true);
      return;
    }

    const script =
      (document.getElementById(GIS_SCRIPT_ID) as HTMLScriptElement | null) ??
      Object.assign(document.createElement('script'), {
        id: GIS_SCRIPT_ID,
        src: GIS_SCRIPT_URL,
        async: true,
        defer: true,
      });

    const onLoad = () => setGisLoaded(true);
    const onScriptError = () => {
      setGisUnavailable(true);
      onError?.('Failed to load Google Identity Services. Check your connection.');
    };

    script.addEventListener('load', onLoad);
    script.addEventListener('error', onScriptError);
    if (!script.isConnected) document.head.appendChild(script);

    return () => {
      script.removeEventListener('load', onLoad);
      script.removeEventListener('error', onScriptError);
    };
  }, [onError]);

  useEffect(() => {
    if (!gisLoaded || !GOOGLE_CLIENT_ID) return;
    const container = buttonRef.current;
    const gis = window.google?.accounts?.id;
    if (!container || !gis) return;

    const handlerKey = Symbol('google-sign-in-handler');
    credentialHandlers.set(handlerKey, (response) => {
      void credentialHandlerRef.current(response);
    });

    try {
      if (initializedClientId && initializedClientId !== GOOGLE_CLIENT_ID) {
        throw new Error('Google Identity Services is already initialized for another client.');
      }
      if (!initializedClientId) {
        gis.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response) => {
            const handlers = Array.from(credentialHandlers.values());
            handlers[handlers.length - 1]?.(response);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });
        initializedClientId = GOOGLE_CLIENT_ID;
      }
      container.replaceChildren();
      gis.renderButton(container, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'signin_with',
        shape: 'rectangular',
        logo_alignment: 'left',
        width: Math.min(400, Math.max(240, Math.round(container.clientWidth || 384))),
        locale: 'en',
      });
    } catch {
      credentialHandlers.delete(handlerKey);
      setGisUnavailable(true);
    }

    return () => {
      credentialHandlers.delete(handlerKey);
      container.replaceChildren();
    };
  }, [gisLoaded, mode]);

  if (gisUnavailable) {
    return (
      <button
        type="button"
        disabled
        className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-500 opacity-65 dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-400"
      >
        <GoogleLogo />
        <span>Google Sign-In Unavailable</span>
      </button>
    );
  }

  return (
    <div className="relative">
      <div
        ref={buttonRef}
        inert={disabled || loading}
        className={`flex min-h-[2.75rem] w-full items-center justify-center transition ${
          disabled || loading ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        {!gisLoaded ? (
          <span className="inline-flex h-[2.5rem] w-full items-center justify-center gap-2 rounded border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-obsidian-950 dark:text-slate-200">
            <GoogleLogo />
            <span>{label}</span>
          </span>
        ) : null}
      </div>
      {loading ? (
        <div
          role="status"
          className="mt-2 flex items-center justify-center gap-2 text-xs font-medium text-[#4E45DC] dark:text-indigo-400"
        >
          <LoaderIcon className="h-3.5 w-3.5 animate-spin" />
          <span>Verifying Google account...</span>
        </div>
      ) : null}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}
