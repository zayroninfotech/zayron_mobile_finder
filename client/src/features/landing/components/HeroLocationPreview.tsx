'use client';

import React, { useState } from 'react';

export function HeroLocationPreview() {
  const [isPaused, setIsPaused] = useState(false);

  return (
    <div
      className={`relative bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800/90 rounded-2xl shadow-xl dark:shadow-2xl overflow-hidden flex flex-col h-[32.5rem] transition-colors duration-300 ${
        isPaused ? 'landing-preview-paused' : ''
      }`}
    >
      {/* Card Header */}
      <div className="h-11 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 px-4 flex items-center justify-between z-10 shrink-0 transition-colors duration-300">
        <div className="flex items-center gap-2 min-w-0">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 shrink-0 rounded-full bg-emerald-500 dark:bg-emerald-400 pulse-dot"
          />
          <span className="font-display font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white transition-colors duration-300 truncate">
            Location Engine
          </span>
          <span className="font-mono text-[0.625rem] text-slate-600 dark:text-slate-400 bg-slate-200 dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 transition-colors duration-300">
            DL-01 Active
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[0.625rem] font-mono text-sky-600 dark:text-sky-400 bg-sky-100 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800/40 px-2 py-0.5 rounded">
            1.2s Sync
          </span>
          <span className="text-[0.625rem] font-mono text-indigo-600 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60 border border-indigo-300 dark:border-indigo-800/40 px-2 py-0.5 rounded font-bold">
            5 Fixes
          </span>
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={isPaused ? 'Play animation' : 'Pause animation'}
            title={isPaused ? 'Play preview animation' : 'Pause preview animation'}
            className="inline-flex h-6 w-6 items-center justify-center rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-white transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/60"
          >
            {isPaused ? (
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M8 5v14l11-7z" />
              </svg>
            ) : (
              <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 5h4v14H6zm8 0h4v14h-4z" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Animated SVG Location Canvas */}
      <div className="relative flex-1 bg-slate-900 dark:bg-[#070b14] overflow-hidden transition-colors duration-300">
        <svg
          aria-hidden="true"
          className="absolute inset-0 w-full h-full opacity-35"
          preserveAspectRatio="none"
          viewBox="0 0 760 720"
        >
          <circle cx="110" cy="440" fill="none" r="32" stroke="#334155" strokeDasharray="2,2" strokeWidth="1.8" />
          <circle cx="110" cy="440" fill="none" r="65" stroke="#1e293b" strokeWidth="1.2" />
          <line opacity="0.6" stroke="#334155" strokeWidth="1.2" x1="110" x2="110" y1="335" y2="545" />
          <line opacity="0.6" stroke="#334155" strokeWidth="1.2" x1="5" x2="215" y1="440" y2="440" />
          <polygon fill="none" opacity="0.7" points="215,305 235,315 235,335 215,345 195,335 195,315" stroke="#475569" strokeWidth="1.4" />
          <path d="M 50 160 Q 420 180 720 380" fill="none" opacity="0.8" stroke="#1e293b" strokeWidth="2.5" />
        </svg>

        <svg
          role="img"
          aria-label="Animated 5-fix browser location trail culminating at Target Pinpointed within plus or minus 1.8 meters"
          className="absolute inset-0 w-full h-full select-none"
          preserveAspectRatio="none"
          viewBox="0 0 760 720"
        >
          <path d="M 110 440 L 215 325 L 340 385 L 440 245 L 575 295" fill="none" opacity="0.2" stroke="#38BDF8" strokeDasharray="6,6" strokeWidth="2" />
          <line className="anim-path-1" stroke="#38BDF8" strokeLinecap="round" strokeWidth="4.5" x1="110" x2="215" y1="440" y2="325" />
          <line className="anim-path-2" stroke="#6366F1" strokeLinecap="round" strokeWidth="4.5" x1="215" x2="340" y1="325" y2="385" />
          <line className="anim-path-3" stroke="#0284C7" strokeLinecap="round" strokeWidth="4.5" x1="340" x2="440" y1="385" y2="245" />
          <line className="anim-path-4" stroke="#10B981" strokeLinecap="round" strokeWidth="5" x1="440" x2="575" y1="245" y2="295" />

          <g className="anim-ping">
            <circle cx="0" cy="0" fill="#38BDF8" r="7" />
            <circle cx="0" cy="0" fill="#FFFFFF" r="3" />
          </g>

          <g transform="translate(110, 440)">
            <circle cx="0" cy="0" fill="#090D16" r="7" stroke="#38BDF8" strokeWidth="3" />
            <rect fill="#0B132B" height="20" rx="4" stroke="#38BDF8" strokeWidth="1.2" width="88" x="-44" y="12" />
            <text fill="#E0F2FE" fontFamily="var(--font-mono), monospace" fontSize="9" fontWeight="700" textAnchor="middle" x="0" y="26">
              #1 T-24:00
            </text>
          </g>

          <g transform="translate(215, 325)">
            <circle cx="0" cy="0" fill="#090D16" r="7" stroke="#6366F1" strokeWidth="3" />
            <rect fill="#0B132B" height="20" rx="4" stroke="#6366F1" strokeWidth="1.2" width="88" x="-44" y="-32" />
            <text fill="#E0E7FF" fontFamily="var(--font-mono), monospace" fontSize="9" fontWeight="700" textAnchor="middle" x="0" y="-18">
              #2 T-18:30
            </text>
          </g>

          <g transform="translate(340, 385)">
            <circle cx="0" cy="0" fill="#090D16" r="7" stroke="#0284C7" strokeWidth="3" />
            <rect fill="#0B132B" height="20" rx="4" stroke="#0284C7" strokeWidth="1.2" width="88" x="-44" y="12" />
            <text fill="#BAE6FD" fontFamily="var(--font-mono), monospace" fontSize="9" fontWeight="700" textAnchor="middle" x="0" y="26">
              #3 T-11:15
            </text>
          </g>

          <g transform="translate(440, 245)">
            <circle cx="0" cy="0" fill="#090D16" r="7" stroke="#F59E0B" strokeWidth="3" />
            <rect fill="#0B132B" height="20" rx="4" stroke="#F59E0B" strokeWidth="1.2" width="88" x="-44" y="-32" />
            <text fill="#FEF3C7" fontFamily="var(--font-mono), monospace" fontSize="9" fontWeight="700" textAnchor="middle" x="0" y="-18">
              #4 T-04:40
            </text>
          </g>

          <g transform="translate(575, 295)">
            <circle className="anim-radar" cx="0" cy="0" fill="none" r="28" stroke="#10B981" strokeWidth="2.5" />
            <circle cx="0" cy="0" fill="#064E3B" r="9" stroke="#10B981" strokeWidth="3.5" />
            <circle cx="0" cy="0" fill="#34D399" r="3.5" />
            <g transform="translate(18, -48)">
              <rect fill="#064E3B" height="42" rx="6" stroke="#10B981" strokeWidth="1.5" width="144" x="0" y="0" />
              <circle className="pulse-dot" cx="12" cy="15" fill="#34D399" r="3.5" />
              <text fill="#ECFDF5" fontFamily="var(--font-display), sans-serif" fontSize="10" fontWeight="800" x="22" y="19">
                TARGET PINPOINTED
              </text>
              <text fill="#A7F3D0" fontFamily="var(--font-mono), monospace" fontSize="8.5" fontWeight="600" x="12" y="32">
                ±1.8m • 2400Hz SWEEP
              </text>
            </g>
          </g>
        </svg>

        {/* Bottom HUD Bar */}
        <div className="absolute bottom-3 left-3 right-3 bg-slate-900/90 dark:bg-[#090D16]/90 backdrop-blur border border-slate-700/80 rounded-lg px-3 py-2 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-1.5 text-white">
            <span className="text-sky-400 font-bold">12.4 KM</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-400">5 FIXES</span>
          </div>
          <div className="text-emerald-400 flex items-center gap-1 text-[0.6875rem]">
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            Zero-IMEI Ephemeral
          </div>
        </div>
      </div>
    </div>
  );
}
