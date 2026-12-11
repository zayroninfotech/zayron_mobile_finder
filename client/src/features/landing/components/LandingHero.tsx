"use client";

import dynamic from"next/dynamic";
import { OpenAuthModalButton } from"./OpenAuthModalButton";

const SpatialDirectoryGlobe = dynamic(
  () =>
    import("@/shared/components/SpatialDirectoryGlobe").then(
      (mod) => mod.SpatialDirectoryGlobe
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-135 w-full items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-on-sovereign-gold font-mono text-xs text-slate-500 dark:text-slate-400">
        Initializing Spatial Directory Globe...
      </div>
    ),
  }
);

export function LandingHero() {
  return (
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
              Zayro Finder turns any web browser into a consent-verified location
              beacon. View real-time position with ±10m precision, trace the
              last 20 locations across 24 hours, and trigger a 30-second alert
              without installing native apps.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <OpenAuthModalButton
                mode="signup"
                size="md"
                variant="primary"
                className="px-6 py-3.5 rounded-xl bg-[#4E45DC] hover:bg-[#4338CA] text-white font-semibold text-sm shadow-xl shadow-indigo-500/20"
              >
                Get Started for Free → 
              </OpenAuthModalButton>
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 transition-colors duration-300">
              <svg
                className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z"
                />
              </svg>
              <span>
                Requires location permission. Consent-verified pairing only.
              </span>
            </div>

            <div className="mt-10 w-full max-w-lg bg-white/95 dark:bg-[#0A0E1A]/95 border border-slate-200 dark:border-slate-800/90 rounded-2xl p-5 grid grid-cols-3 divide-x divide-slate-200 dark:divide-slate-800/90 shadow-xl dark:shadow-2xl transition-colors duration-300">
              <div className="px-3 text-left">
                <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
                  0
                </div>
                <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold">
                  NATIVE APPS NEEDED
                </div>
              </div>
              <div className="px-4 text-left">
                <div className="font-display font-black text-2xl sm:text-3xl text-slate-900 dark:text-white">
                  20
                </div>
                <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold">
                  TRAIL FIX POINTS
                </div>
              </div>
              <div className="px-4 text-left">
                <div className="font-display font-black text-2xl sm:text-3xl text-indigo-600 dark:text-indigo-400">
                  6-Digit
                </div>
                <div className="font-mono text-[0.625rem] tracking-wider uppercase text-slate-500 dark:text-slate-400 mt-1 font-semibold">
                  ENCRYPTED PAIRING
                </div>
              </div>
            </div>
          </div>

          {/* Hero Right: 3D Spatial Globe */}
          <div className="w-full">
            <SpatialDirectoryGlobe />
          </div>
        </div>
      </div>
    </section>

  );
}