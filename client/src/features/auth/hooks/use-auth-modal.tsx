'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';

export type AuthModalTab = 'login' | 'signup' | 'reset';
export type AuthModalMode = AuthModalTab;

export interface AuthModalContextValue {
  isOpen: boolean;
  activeTab: AuthModalTab;
  mode: AuthModalMode;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  switchTab: (tab: AuthModalTab) => void;
  open: (nextMode?: AuthModalMode) => void;
  close: () => void;
  setMode: (nextMode: AuthModalMode) => void;
}

export const AuthModalContext = createContext<AuthModalContextValue>({
  isOpen: false,
  activeTab: 'login',
  mode: 'login',
  openAuthModal: () => {},
  closeAuthModal: () => {},
  switchTab: () => {},
  open: () => {},
  close: () => {},
  setMode: () => {},
});

export function AuthModalProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AuthModalTab>('login');

  const openAuthModal = useCallback((tab: AuthModalTab = 'login') => {
    setActiveTab(tab);
    setIsOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setIsOpen(false);
  }, []);

  const switchTab = useCallback((tab: AuthModalTab) => {
    setActiveTab(tab);
  }, []);

  return (
    <AuthModalContext.Provider
      value={{
        isOpen,
        activeTab,
        mode: activeTab,
        openAuthModal,
        closeAuthModal,
        switchTab,
        open: openAuthModal,
        close: closeAuthModal,
        setMode: switchTab,
      }}
    >
      {children}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal(): AuthModalContextValue {
  return useContext(AuthModalContext);
}
