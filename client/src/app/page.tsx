"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import {
  HeroLocationPreview,
  OpenAuthModalButton,
} from "@/features/landing/components";
import { BrandLogo } from "@/shared/components/BrandLogo";
import { useTheme } from "@/shared/components/ThemeProvider";
import { useNotify } from "@/shared/components/ToastProvider";

const LandingViewportEngine = dynamic(
  () =>
    import("@/features/landing/components/LandingViewportEngine").then(
      (mod) => mod.LandingViewportEngine
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[35rem] w-full items-center justify-center rounded-2xl border border-slate-300 dark:border-slate-800 bg-white dark:bg-[#090D16] font-mono text-xs text-slate-500 dark:text-slate-400">
        Loading Interactive 5-Fix Location Map...
      </div>
    ),
  }
);

export default function HomePage() {
  const { isDark, toggleTheme } = useTheme();
  const [newsletterEmail, setNewsletterEmail] = useState<string>("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const notify = useNotify();

  const handleSubscribe = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newsletterEmail.trim();
    if (!trimmed) return;
    setNewsletterEmail("");
    notify.info("Mesh updates enabled", `Registered ${trimmed} for session changelog preview.`);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#faf8ff] dark:bg-[#060911] text-slate-600 dark:text-slate-300 selection:bg-[#4E45DC] selection:text-white transition-colors duration-300 ease-in-out">
      {/* 1. Fixed Top Navigation Bar */}
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/90 dark:border-slate-800/80 bg-white/90 dark:bg-[#060911]/90 backdrop-blur-md transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2">
          <a className="flex items-center gap-1.5 sm:gap-3 group shrink-0" href="#">
            <BrandLogo size="md" className="w-7 h-7 sm:w-10 sm:h-10 transition-transform duration-300 group-hover:scale-105" />
            <div className="font-display font-extrabold text-base sm:text-2xl tracking-tight text-slate-900 dark:text-white flex items-center transition-colors duration-300">
              Zayro
              <span className="text-indigo-600 dark:text-indigo-400">
                Finder
              </span>
            </div>
          </a>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-400">
            <a
              className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded px-1 py-0.5"
              href="#features"
            >
              Features
            </a>
            <a
              className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded px-1 py-0.5"
              href="#viewport-engine"
            >
              Live Viewport
            </a>
            <a
              className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded px-1 py-0.5"
              href="#architecture"
            >
              Architecture
            </a>
            <a
              className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/60 rounded px-1 py-0.5"
              href="#how-it-works"
            >
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-primary-nav"
              aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
              className="md:hidden h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/90 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-300 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              type="button"
            >
              {mobileMenuOpen ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
            <button
              aria-checked={isDark}
              aria-label={
                isDark ? "Switch to Light Mode" : "Switch to Dark Mode"
              }
              className="relative h-9 w-9 sm:h-10 sm:w-10 shrink-0 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-900/90 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-slate-700 dark:text-slate-300 transition-all duration-300 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
              id="theme-toggle"
              onClick={toggleTheme}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              type="button"
            >
              {isDark ? (
                <svg
                  className="w-4 h-4 text-amber-400 group-hover:text-amber-300 group-hover:rotate-45 transition-transform duration-300"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <circle cx="12" cy="12" r="5" />
                  <line x1="12" x2="12" y1="1" y2="3" />
                  <line x1="12" x2="12" y1="21" y2="23" />
                  <line x1="4.22" x2="5.64" y1="4.22" y2="5.64" />
                  <line x1="18.36" x2="19.78" y1="18.36" y2="19.78" />
                  <line x1="1" x2="3" y1="12" y2="12" />
                  <line x1="21" x2="23" y1="12" y2="12" />
                  <line x1="4.22" x2="5.64" y1="19.78" y2="18.36" />
                  <line x1="18.36" x2="19.78" y1="5.64" y2="4.22" />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4 text-slate-700 group-hover:text-indigo-600 group-hover:rotate-12 transition-transform duration-300"
                  fill="none"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            <div className="hidden sm:inline-flex">
              <OpenAuthModalButton
                mode="login"
                variant="outline"
                className="h-9 sm:h-10 px-4 rounded-xl text-sm font-semibold leading-none text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
              >
                Sign In
              </OpenAuthModalButton>
            </div>

            <OpenAuthModalButton
              mode="signup"
              variant="primary"
              className="relative h-9 sm:h-10 px-3.5 sm:px-5 gap-1.5 sm:gap-2 rounded-xl border border-transparent text-xs sm:text-sm font-semibold leading-none whitespace-nowrap shadow-md shadow-indigo-600/20 dark:shadow-lg dark:shadow-indigo-950/60 hover:shadow-indigo-600/40 dark:hover:shadow-indigo-900/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
            >
              <svg
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-200 shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  clipRule="evenodd"
                  d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z"
                  fillRule="evenodd"
                />
              </svg>
              <span>Get Started<span className="hidden sm:inline"> Free</span></span>
            </OpenAuthModalButton>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile Navigation"
            className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060911] px-4 py-3 space-y-1 text-sm font-medium text-slate-700 dark:text-slate-300"
          >
            <a
              className="block rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-900"
              href="#features"
              onClick={() => setMobileMenuOpen(false)}
            >
              Features
            </a>
            <a
              className="block rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-900"
              href="#viewport-engine"
              onClick={() => setMobileMenuOpen(false)}
            >
              Live Viewport
            </a>
            <a
              className="block rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-900"
              href="#architecture"
              onClick={() => setMobileMenuOpen(false)}
            >
              Architecture
            </a>
            <a
              className="block rounded-lg px-3 py-2 hover:bg-slate-100 dark:hover:bg-slate-900"
              href="#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
            >
              How It Works
            </a>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 sm:hidden">
              <OpenAuthModalButton
                mode="login"
                size="sm"
                variant="outline"
                className="w-full justify-center text-sm font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 cursor-pointer"
              >
                Sign In
              </OpenAuthModalButton>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {/* 2. Hero Section */}
        <section className="relative min-h-[82svh] flex items-center pt-14 pb-20 overflow-hidden border-b border-slate-200 dark:border-slate-800/60 bg-gradient-to-b from-[#f4f3fa]/80 to-[#faf8ff] dark:from-[#060911] dark:to-[#090D16] transition-colors duration-300">
          <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[min(56.25rem,90%)] h-[28.125rem] bg-indigo-500/10 dark:bg-indigo-600/10 blur-[8.125rem] rounded-full pointer-events-none" />
          <div className="w-full max-w-7xl mx-auto px-[clamp(1rem,3vw,2rem)] relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] gap-12 items-center">
              {/* Hero Left */}
              <div className="flex flex-col items-start text-left">
                <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-slate-900/90 border border-emerald-200 dark:border-slate-800 text-xs font-mono font-semibold tracking-wider uppercase text-emerald-700 dark:text-emerald-400 mb-6 transition-colors duration-300">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  BROWSER-BASED DEVICE FINDER
                </div>

                <h1 className="font-display text-[clamp(2.25rem,4.5vw,3.375rem)] font-extrabold text-slate-900 dark:text-white leading-[1.08] tracking-tight transition-colors duration-300">
                  Drop a pin.
                  <br />
                  Track the signal.
                  <br />
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 via-indigo-500 to-sky-500 dark:from-indigo-400 dark:via-sky-400 dark:to-indigo-300">
                    Hear it loud and clear.
                  </span>
                </h1>

                <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-400 leading-relaxed max-w-xl transition-colors duration-300">
                  ZayroFinder turns any web browser into a temporary location
                  beacon. View real-time position with ±10m precision, trace the
                  last 20 locations across 24 hours, and trigger a 30-second
                  alert without installing native apps.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <OpenAuthModalButton
                    mode="signup"
                    size="md"
                    variant="primary"
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-xl bg-[#4E45DC] hover:bg-[#4338CA] text-white font-semibold text-sm shadow-xl shadow-indigo-500/20 dark:shadow-indigo-950/70 hover:shadow-indigo-600/40 dark:hover:shadow-indigo-900 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/50"
                  >
                    <span>Get Started</span>
                    <svg
                      aria-hidden="true"
                      className="w-4 h-4 text-indigo-200"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <path
                        d="M14 5l7 7m0 0l-7 7m7-7H3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </OpenAuthModalButton>
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 transition-colors duration-300">
                  <svg
                    className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      clipRule="evenodd"
                      d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                      fillRule="evenodd"
                    />
                  </svg>
                  <span>
                    Requires location permission. No account or app install needed
                    to test.
                  </span>
                </div>

                <div className="mt-10 w-full max-w-lg bg-white/95 dark:bg-[#0A0E1A]/95 border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800/90 shadow-xl dark:shadow-2xl transition-colors duration-300">
                  <div className="px-3 text-left">
                    <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white transition-colors duration-300">
                      0
                    </div>
                    <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold transition-colors duration-300">
                      NATIVE APPS NEEDED
                    </div>
                  </div>
                  <div className="px-4 text-left">
                    <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white transition-colors duration-300">
                      20
                    </div>
                    <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold transition-colors duration-300">
                      TRAIL FIX POINTS
                    </div>
                  </div>
                  <div className="px-4 text-left">
                    <div className="font-display font-black text-2xl sm:text-3xl text-indigo-600 dark:text-indigo-400 transition-colors duration-300">
                      6-Digit
                    </div>
                    <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold transition-colors duration-300">
                      ENCRYPTED PAIRING
                    </div>
                  </div>
                </div>
              </div>

              {/* Hero Right: 5-Fix Location Preview Card */}
              <div className="w-full">
                <HeroLocationPreview />
              </div>
            </div>
          </div>
        </section>

        {/* 3. Feature Highlights Banner */}
        <section
          className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#080C17] transition-colors duration-300"
          id="features"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-xs sm:text-sm">
              <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center shrink-0 text-indigo-600 dark:text-indigo-400">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <rect height="16" rx="2" width="20" x="2" y="4" />
                    <path d="M12 4v16" />
                  </svg>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white font-display transition-colors duration-300">
                    No App Install
                  </div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 font-mono transition-colors duration-300">
                    Runs on any browser engine
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white font-display transition-colors duration-300">
                    Consent Verified
                  </div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 font-mono transition-colors duration-300">
                    Zero silent background spying
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 flex items-center justify-center shrink-0 text-sky-600 dark:text-sky-400">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <path d="M3 12h4l3 8 4-16 3 8h4" />
                  </svg>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white font-display transition-colors duration-300">
                    5 Trail History
                  </div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 font-mono transition-colors duration-300">
                    20 fix-point breadcrumbs
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3 text-slate-700 dark:text-slate-300">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-600 dark:text-amber-400">
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    viewBox="0 0 24 24"
                  >
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                </div>
                <div>
                  <div className="font-bold text-slate-900 dark:text-white font-display transition-colors duration-300">
                    Plays 30s Alert
                  </div>
                  <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 font-mono transition-colors duration-300">
                    Audible acoustic recovery
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Universal Platform Coverage Section */}
        <section
          className="py-20 border-b border-slate-200 dark:border-slate-800 bg-[#faf8ff] dark:bg-[#060911] transition-colors duration-300"
          id="platforms"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-3 transition-colors duration-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
                UNIVERSAL BROWSER COVERAGE
              </div>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight transition-colors duration-300">
                One Dashboard for Every Screen
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 transition-colors duration-300">
                Works seamlessly across Safari, Chrome, Edge, and Firefox without
                OS permission profiles.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-all duration-300 group">
                <div className="w-12 h-12 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <rect height="14" rx="2" width="20" x="2" y="3" />
                    <line x1="8" x2="16" y1="21" y2="21" />
                    <line x1="12" x2="12" y1="17" y2="21" />
                  </svg>
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white transition-colors duration-300">
                  Desktop Workstations
                </h3>
                <p className="text-xs font-mono text-indigo-600 dark:text-indigo-400 mt-1">
                  macOS • Windows • Linux
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 leading-relaxed transition-colors duration-300">
                  Continuous location display on large dual-screen monitoring
                  desks with sub-second vector canvas rendering.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-sky-400 dark:hover:border-sky-500/50 transition-all duration-300 group">
                <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <rect height="20" rx="2" width="16" x="4" y="2" />
                    <line x1="12" x2="12.01" y1="18" y2="18" />
                  </svg>
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white transition-colors duration-300">
                  Tablets &amp; Slates
                </h3>
                <p className="text-xs font-mono text-sky-600 dark:text-sky-400 mt-1">
                  iPadOS • Android Tablets
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 leading-relaxed transition-colors duration-300">
                  Touch-optimized interactive map dragging, zoom controls, and
                  rapid split-view breadcrumb inspection.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-emerald-400 dark:hover:border-emerald-500/50 transition-all duration-300 group">
                <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform duration-300">
                  <svg
                    className="w-6 h-6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <rect height="18" rx="2" width="12" x="6" y="3" />
                    <circle cx="12" cy="18" r="1" />
                  </svg>
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white transition-colors duration-300">
                  Smartphones
                </h3>
                <p className="text-xs font-mono text-emerald-600 dark:text-emerald-400 mt-1">
                  iOS Safari • Android Chrome
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 leading-relaxed transition-colors duration-300">
                  Instant one-tap link launch. Plays 30s high-frequency audio
                  sweep even when user switches tabs.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 5. High-Fidelity Viewport Engine Showcase (Interactive 5-Pin Map + Ledger) */}
        <section
          className="py-20 border-b border-slate-200 dark:border-slate-800/80 bg-[#f4f3fa]/50 dark:bg-[#060911] transition-colors duration-300"
          id="viewport-engine"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 text-[0.6875rem] font-mono uppercase tracking-widest text-indigo-600 dark:text-indigo-400 mb-3 transition-colors duration-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
                  LIVE SPATIAL VECTOR ENGINE
                </div>
                <h2 className="font-display font-black text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight transition-colors duration-300">
                  High-Fidelity Viewport
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 transition-colors duration-300">
                  Instant location ping and historical breadcrumb projection
                  without latency.
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-3 py-1.5 rounded-lg shrink-0 transition-colors duration-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 pulse-dot" />
                <span>
                  Engine Refresh: <strong>1.2s</strong>
                </span>
              </div>
            </div>

            <LandingViewportEngine />
          </div>
        </section>

        {/* 6. Engine Capabilities & Security Architecture Grid */}
        <section
          className="py-20 border-b border-slate-200 dark:border-slate-800 bg-[#faf8ff] dark:bg-[#060911] transition-colors duration-300"
          id="architecture"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-3 transition-colors duration-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
                ENGINE CAPABILITIES
              </div>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight transition-colors duration-300">
                Engineered for Instant Recovery
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 transition-colors duration-300">
                Everything you need to locate, verify, and secure your devices
                from any browser window.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
                      <path d="M2 12h20" />
                    </svg>
                  </div>
                  <div className="text-[0.6875rem] font-mono text-indigo-600 dark:text-indigo-400 uppercase font-semibold">
                    Browser Geolocation
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1 transition-colors duration-300">
                    Real-Time Precision
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed transition-colors duration-300">
                    Pulls high-accuracy coordinates, Wi-Fi BSSID triangulation,
                    and IP geolocation with a continuous 1.2-second refresh
                    rate.
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-[0.6875rem] font-mono text-slate-500 transition-colors duration-300">
                  Cadence: 1.2s updates
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                      <path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" />
                    </svg>
                  </div>
                  <div className="text-[0.6875rem] font-mono text-emerald-600 dark:text-emerald-400 uppercase font-semibold">
                    WebAudio API
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1 transition-colors duration-300">
                    30-Second Acoustic Beacon
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed transition-colors duration-300">
                    Emits piercing resonant sine wave bursts calibrated to be
                    audible under cushions, backpacks, and across rooms.
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-[0.6875rem] font-mono text-slate-500 transition-colors duration-300">
                  Output: Max gain override
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-4">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <rect height="11" rx="2" ry="2" width="18" x="3" y="11" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </div>
                  <div className="text-[0.6875rem] font-mono text-sky-600 dark:text-sky-400 uppercase font-semibold">
                    Zero-Knowledge
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1 transition-colors duration-300">
                    Permission Based Pairing
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed transition-colors duration-300">
                    Each tracking session generates a 6-digit cryptographic
                    handshake. Never tracks devices without deliberate browser
                    consent.
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-[0.6875rem] font-mono text-slate-500 transition-colors duration-300">
                  Key: Ephemeral 6-digit PIN
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-4">
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      viewBox="0 0 24 24"
                    >
                      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                    </svg>
                  </div>
                  <div className="text-[0.6875rem] font-mono text-purple-600 dark:text-purple-400 uppercase font-semibold">
                    Spatial Projection
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1 transition-colors duration-300">
                    Trail 5 Last Fixes
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed transition-colors duration-300">
                    Maintains rolling vector audit coordinates showing velocity,
                    timestamps, and direction of travel over a 24-hour cycle.
                  </p>
                </div>
                <div className="mt-6 pt-3 border-t border-slate-100 dark:border-slate-800 text-[0.6875rem] font-mono text-slate-500 transition-colors duration-300">
                  Retention: 5 slots / 24h
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7."How It Works" / 3-Step Simple Flow */}
        <section
          className="py-20 border-b border-slate-200 dark:border-slate-800 bg-[#f4f3fa]/50 dark:bg-[#080C17] transition-colors duration-300"
          id="how-it-works"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-16">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-slate-900 border border-indigo-200 dark:border-slate-800 text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-3 transition-colors duration-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 dark:bg-indigo-400" />
                HOW IT WORKS
              </div>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight transition-colors duration-300">
                Active In Under 10 Seconds
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 transition-colors duration-300">
                Zero software installations, zero app store barriers. Runs natively
                in HTML5.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative">
              <div className="relative p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all duration-300">
                <div className="text-4xl font-display font-black text-indigo-500/20 dark:text-indigo-500/30 mb-3">
                  01
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-2 transition-colors duration-300">
                  Open Web Link
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed transition-colors duration-300">
                  Launch the ZayroFinder link in any web browser on your phone,
                  tablet, or laptop without native APK or App Store install
                  needed.
                </p>
                <div className="mt-4 text-[0.6875rem] font-mono text-indigo-600 dark:text-indigo-400">
                  URL: zayro.find/beacon
                </div>
              </div>

              <div className="relative p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all duration-300">
                <div className="text-4xl font-display font-black text-indigo-500/20 dark:text-indigo-500/30 mb-3">
                  02
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-2 transition-colors duration-300">
                  Authorize &amp; Pair
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed transition-colors duration-300">
                  Grant one-time browser geolocation access and receive a secure
                  6-digit sync pin or pair with your verified Google account.
                </p>
                <div className="mt-4 text-[0.6875rem] font-mono text-indigo-600 dark:text-indigo-400">
                  Handshake: 6-Digit PIN
                </div>
              </div>

              <div className="relative p-6 rounded-2xl bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all duration-300">
                <div className="text-4xl font-display font-black text-indigo-500/20 dark:text-indigo-500/30 mb-3">
                  03
                </div>
                <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-2 transition-colors duration-300">
                  Pinpoint &amp; Acoustic Alert
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed transition-colors duration-300">
                  Locate device on high-precision vector grid, review last 5
                  breadcrumb hops, or fire the 30-second high-gain tone to find
                  it fast.
                </p>
                <div className="mt-4 text-[0.6875rem] font-mono text-emerald-600 dark:text-emerald-400">
                  Status: Instant Recovery
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Enterprise & SuperAdmin Governance Teaser */}
        <section
          className="border-b border-slate-200 dark:border-slate-800 bg-[#faf8ff] dark:bg-[#060911] transition-colors duration-300"
          id="security"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8" />
        </section>

        {/* 9. Final High-Impact Call to Action Section */}
        <section className="py-24 bg-gradient-to-b from-white to-slate-100 dark:from-[#080C17] dark:to-[#060911] border-b border-slate-200 dark:border-slate-800 relative overflow-hidden transition-colors duration-300">
          <div className="max-w-4xl mx-auto px-4 text-center relative z-10">
            <div className="mb-6 flex justify-center">
              <BrandLogo size="lg" className="h-16 w-16 shadow-md dark:shadow-xl dark:shadow-indigo-950" />
            </div>
            <h2 className="font-display font-black text-3xl sm:text-5xl text-slate-900 dark:text-white tracking-tight transition-colors duration-300">
              Protect What Matters Most
            </h2>
            <p className="text-base text-slate-600 dark:text-slate-400 mt-4 max-w-xl mx-auto leading-relaxed transition-colors duration-300">
              Join the simplest way to locate your hardware across browsers
              without installing a single app. Fast, secure, and consent-first.
            </p>
            <div className="mt-8 flex flex-wrap justify-center items-center gap-4">
              <OpenAuthModalButton
                mode="signup"
                size="md"
                variant="primary"
                className="px-8 py-3.5 rounded-xl bg-[#4E45DC] hover:bg-[#4338CA] text-white font-bold text-sm shadow-xl shadow-indigo-500/25 dark:shadow-indigo-950/80 transition-all cursor-pointer"
              >
                Get Started
              </OpenAuthModalButton>
              <OpenAuthModalButton
                mode="login"
                size="md"
                variant="outline"
                className="px-6 py-3.5 rounded-xl bg-white dark:bg-[#0B1120] hover:bg-slate-50 dark:hover:bg-[#0F172A] border border-slate-300 dark:border-slate-700/80 text-slate-800 dark:text-white font-semibold text-sm transition-all cursor-pointer"
              >
                Sign In
              </OpenAuthModalButton>
            </div>
            <div className="mt-6 text-xs font-mono text-slate-500 dark:text-slate-400 transition-colors duration-300">
              No app install required • Instant cancellation • iOS &amp; Android
              verified
            </div>
          </div>
        </section>
      </main>

      {/* 10. Complete Production Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#060911] pt-14 pb-12 text-xs text-slate-600 dark:text-slate-400 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 mb-12">
            {/* Col 1: Brand Info */}
            <div className="md:col-span-1">
              <div className="flex items-center gap-2.5 mb-3">
                <BrandLogo size="sm" />
                <span className="font-display font-extrabold text-lg text-slate-900 dark:text-white transition-colors duration-300">
                  ZayroFinder
                </span>
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed text-[0.7188rem] transition-colors duration-300">
                Temporary browser location beacon and acoustic precision
                recovery protocol. Zero native binaries required.
              </p>
              <div className="mt-4 flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-mono text-[0.625rem] transition-colors duration-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 pulse-dot" />
                <span>Operational • Global Edge Mesh v4.9 • 14ms SLA</span>
              </div>
            </div>

            {/* Col 2: Product Links */}
            <div>
              <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white mb-3 transition-colors duration-300">
                Product
              </h4>
              <ul className="space-y-2">
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#viewport-engine"
                  >
                    Device Discovery
                  </a>
                </li>
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#viewport-engine"
                  >
                    30s Acoustic Beacon
                  </a>
                </li>
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#viewport-engine"
                  >
                    Spatial Breadcrumbs
                  </a>
                </li>
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#platforms"
                  >
                    Browser Mesh
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 3: Legal & Trust */}
            <div>
              <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white mb-3 transition-colors duration-300">
                Legal &amp; Trust
              </h4>
              <ul className="space-y-2">
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#"
                  >
                    Privacy Shield
                  </a>
                </li>
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#"
                  >
                    Zero-Retention Policy
                  </a>
                </li>
                <li>
                  <a
                    className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                    href="#"
                  >
                    Terms of Service
                  </a>
                </li>
              </ul>
            </div>

            {/* Col 4: Newsletter */}
            <div>
              <h4 className="font-display font-bold text-xs uppercase tracking-wider text-slate-900 dark:text-white mb-3 transition-colors duration-300">
                Mesh Updates
              </h4>
              <p className="text-[0.7188rem] text-slate-600 dark:text-slate-400 mb-3 transition-colors duration-300">
                Receive weekly changelogs on browser geolocation standards and
                audio sweeps.
              </p>
              <form className="flex items-center gap-2" onSubmit={handleSubscribe}>
                <input
                  aria-label="Email address for mesh updates"
                  className="w-full bg-slate-100 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 font-mono transition-colors duration-300"
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="operator@gmail.com"
                  required
                  type="email"
                  value={newsletterEmail}
                />
                <button
                  className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-3 py-2 rounded-lg transition-colors shrink-0"
                  type="submit"
                >
                  Subscribe
                </button>
              </form>
            </div>
          </div>

          {/* Bottom Copyright */}
          <div className="pt-8 border-t border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[0.6875rem] transition-colors duration-300">
            <div className="text-slate-600 dark:text-slate-400">
              © 2025 ZayroFinder Systems Inc. All rights reserved.
            </div>
            <div className="flex items-center gap-4 text-slate-600 dark:text-slate-400">
              <a
                className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                href="#"
              >
                GitHub
              </a>
              <a
                className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                href="#"
              >
                Documentation
              </a>
              <a
                className="hover:text-indigo-600 dark:hover:text-white transition-colors duration-200"
                href="#"
              >
                System Status
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
