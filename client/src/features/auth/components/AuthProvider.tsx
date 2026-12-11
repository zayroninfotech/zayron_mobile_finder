'use client';

import React from 'react';
import { AuthModalProvider } from '@/features/auth/hooks/use-auth-modal';
import { AuthPopupModal } from './AuthPopupModal';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <AuthModalProvider>
      {children}
      <AuthPopupModal />
    </AuthModalProvider>
  );
}
