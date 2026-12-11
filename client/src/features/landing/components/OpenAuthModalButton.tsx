'use client';

import React from 'react';
import { useAuthModal, type AuthModalTab } from '@/features/auth/hooks/use-auth-modal';

interface OpenAuthModalButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  tab?: AuthModalTab;
  mode?: AuthModalTab;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'outline' | 'ghost';
  children: React.ReactNode;
}

export function OpenAuthModalButton({
  tab,
  mode,
  size,
  variant,
  children,
  className = '',
  onClick,
  ...rest
}: OpenAuthModalButtonProps) {
  const { openAuthModal } = useAuthModal();
  const targetTab: AuthModalTab = tab ?? mode ?? 'login';

  const sizeClasses =
    size === 'sm'
      ? 'px-3.5 py-2 text-xs'
      : size === 'lg'
        ? 'px-7 py-4 text-base'
        : size === 'md'
          ? 'px-5 py-2.5 text-sm'
          : '';

  const variantClasses =
    variant === 'outline'
      ? 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-[#0F172A]'
      : variant === 'ghost'
        ? 'bg-transparent text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
        : variant === 'primary'
          ? 'bg-[#4E45DC] hover:bg-[#3F37B8] text-white shadow-md shadow-indigo-600/20'
          : '';

  const fallbackLayout =
    size || variant
      ? `inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 cursor-pointer ${sizeClasses} ${variantClasses}`
      : '';

  return (
    <button
      type="button"
      onClick={(e) => {
        onClick?.(e);
        openAuthModal(targetTab);
      }}
      className={`${fallbackLayout} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
