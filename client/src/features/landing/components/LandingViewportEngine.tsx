"use client";

import React, { useEffect, useRef, useState } from"react";
import {
  InteractiveGoogleMap,
  type InteractiveGoogleMapHandle,
  type MapPoint,
} from"@/shared/components/InteractiveGoogleMap";

interface ViewportFix {
  seq: number;
  title: string;
  timestampTag: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  subtitle: string;
  accentHex: string;
  cardBorderClass: string;
  badgeBgClass: string;
  live?: boolean;
}

const VIEWPORT_FIXES: ViewportFix[] = [
  {
    seq: 1,
    title:"NDLS / Connaught Place Outer Circle",
    timestampTag:"T-24:00",
    lat: 28.6429,
    lng: 77.2195,
    accuracyMeters: 4.2,
    subtitle:"Initial Ephemeral Beacon Linked • Node DEL-204",
    accentHex:"#0284C7",
    cardBorderClass:"border-sky-300 dark:border-sky-500/30",
    badgeBgClass:
     "bg-sky-500/10 dark:bg-sky-500/20 text-sky-700 dark:text-sky-400",
  },
  {
    seq: 2,
    title:"India Gate / Rajpath Vista",
    timestampTag:"T-18:30",
    lat: 28.6129,
    lng: 77.2295,
    accuracyMeters: 3.8,
    subtitle:"Cellular Handover Confirmed • Handshake: 256-TLS",
    accentHex:"#4E45DC",
    cardBorderClass:"border-indigo-300 dark:border-indigo-500/30",
    badgeBgClass:
     "bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-400",
  },
  {
    seq: 3,
    title:"Lodhi Gardens / Khan Market Corridor",
    timestampTag:"T-11:15",
    lat: 28.5933,
    lng: 77.2197,
    accuracyMeters: 3.1,
    subtitle:"Speed: 28 km/h • Vector Bearing 194°",
    accentHex:"#0284C7",
    cardBorderClass:"border-sky-400/40 dark:border-sky-600/30",
    badgeBgClass:
     "bg-sky-600/10 dark:bg-sky-600/20 text-sky-700 dark:text-sky-400",
  },
  {
    seq: 4,
    title:"South Extension / Ring Road Hub",
    timestampTag:"T-04:40",
    lat: 28.5708,
    lng: 77.2228,
    accuracyMeters: 2.4,
    subtitle:"Stationary Signal Locked • Dwell: 4m 12s",
    accentHex:"#D97706",
    cardBorderClass:"border-amber-300 dark:border-amber-500/30",
    badgeBgClass:
     "bg-amber-500/10 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400",
  },
  {
    seq: 5,
    title:"Hauz Khas Enclave / Green Park",
    timestampTag:"LIVE NOW",
    lat: 28.5494,
    lng: 77.2001,
    accuracyMeters: 1.8,
    subtitle:"2400Hz Acoustic Beacon Sweep Active",
    accentHex:"#15803D",
    cardBorderClass:"border-2 border-emerald-500 dark:border-emerald-400",
    badgeBgClass:
     "bg-emerald-500/20 dark:bg-emerald-400/30 text-emerald-800 dark:text-emerald-300",
    live: true,
  },
];

const VIEWPORT_MAP_POINTS: MapPoint[] = VIEWPORT_FIXES.map((fix) => ({
  id: String(fix.seq),
  latitude: fix.lat,
  longitude: fix.lng,
  accuracy_meters: fix.accuracyMeters,
  created_at: new Date().toISOString(),
  label: fix.title,
  stepNumber: fix.seq,
  markerColor: fix.accentHex,
  timestampLabel: fix.timestampTag,
}));

export function LandingViewportEngine() {
  const mapRef = useRef<InteractiveGoogleMapHandle | null>(null);

  const [selectedSeq, setSelectedSeq] = useState<number>(5);
  const [acousticActive, setAcousticActive] = useState<boolean>(true);

  useEffect(() => {
    mapRef.current?.focusPoint(String(selectedSeq));
  }, [selectedSeq]);

  const focusFix = (fix: ViewportFix) => {
    setSelectedSeq(fix.seq);
  };

  const resetCorridorView = () => {
    mapRef.current?.fitPoints();
  };

  return (
    <div className="relative w-full bg-white dark:bg-[#090D16] border border-slate-300 dark:border-slate-800 rounded-2xl shadow-xl dark:shadow-2xl overflow-hidden flex flex-col transition-colors duration-300">
      <div className="h-auto min-h-14 py-2.5 bg-slate-100/90 dark:bg-[#0B1120]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80 px-6 flex flex-wrap items-center justify-between gap-3 z-20 shrink-0 transition-colors duration-300">
        <div className="flex flex-wrap items-center gap-3">
          <span className="relative flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500" />
          </span>
          <h3 className="font-display font-extrabold text-sm tracking-wide text-slate-900 dark:text-white uppercase flex flex-wrap items-center gap-2.5 transition-colors duration-300">
            ZAYROFINDER LOCATION ENGINE
            <span className="text-xs font-mono font-medium text-slate-600 dark:text-slate-400 normal-case bg-slate-200 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 px-2.5 py-0.5 rounded transition-colors duration-300">
              New Delhi Central Metropole Grid (DL-01)
            </span>
          </h3>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex items-center gap-2 bg-white dark:bg-[#0F172A] border border-slate-300 dark:border-slate-700/80 px-3 py-1 rounded-md transition-colors duration-300">
            <span className="text-[0.6875rem] font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
              SYNC CADENCE: 1.2s
            </span>
            <span className="w-1 h-1 rounded-full bg-slate-400 dark:bg-slate-600" />
            <span className="text-[0.6875rem] font-mono text-slate-500 dark:text-slate-400">
              EPSG:3857 WGS84
            </span>
          </div>
          <span className="text-[0.6875rem] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800/40 px-2.5 py-1 rounded-md tabular-nums">
            5 CHRONOLOGICAL FIXES
          </span>
        </div>
      </div>

      <div className="flex-1 relative flex flex-col lg:flex-row overflow-hidden min-h-[35rem]">
        <div className="relative flex-1 h-[27.5rem] lg:h-auto lg:min-h-[35rem] overflow-hidden bg-[#070b14]">
          <InteractiveGoogleMap
            ref={mapRef}
            points={VIEWPORT_MAP_POINTS}
            selectedPointId={String(selectedSeq)}
            accentHex="#38BDF8"
            heightClassName="h-full"
            fitPointsOnLoad
            onSelectPoint={(pointId) => setSelectedSeq(Number(pointId))}
          />

          <div className="absolute bottom-3 left-3 right-3 z-20 bg-slate-900/90 backdrop-blur border border-slate-700/80 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between text-xs font-mono gap-2">
            <div className="flex items-center gap-3 text-white tabular-nums">
              <div>
                <span className="text-slate-400">Total Corridor Run: </span>
                <span className="text-sky-400 font-bold">12.4 KM</span>
                <span className="text-slate-500"> / </span>
                <span className="text-slate-300 font-bold">5 FIXES</span>
              </div>
              <button
                type="button"
                onClick={resetCorridorView}
                className="rounded border border-slate-700 bg-slate-800/90 hover:bg-slate-700 px-2 py-0.5 text-[0.625rem] text-slate-200 transition cursor-pointer"
              >
                Fit All 5 Pins
              </button>
            </div>
            <div className="text-emerald-400 flex items-center gap-1.5 text-[0.6875rem] font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 pulse-dot" />
              <span>Privacy Mode: Zero-IMEI Ephemeral</span>
            </div>
          </div>
        </div>

        <aside className="w-full lg:w-[27.5rem] bg-slate-50 dark:bg-[#0D1322] border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col z-20 shrink-0 transition-colors duration-300">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0B101D] flex items-center justify-between shrink-0 transition-colors duration-300">
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white tracking-wide">
                  MOTION AUDIT LEDGER
                </h4>
                <span className="bg-emerald-100 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/50 text-emerald-800 dark:text-emerald-400 text-[0.625rem] font-mono font-bold px-2 py-0.5 rounded">
                  RECORDER ON
                </span>
              </div>
              <p className="text-[0.6562rem] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                Chronological 5-Fix Audit Trail • Click any card to center pin
              </p>
            </div>
          </div>

          <div className="flex-1 p-3 flex flex-col justify-between gap-2.5 overflow-y-auto">
            {VIEWPORT_FIXES.map((fix) => {
              const isSelected = selectedSeq === fix.seq;
              const isLive = Boolean(fix.live);

              return (
                <div
                  key={fix.seq}
                  role="button"
                  tabIndex={0}
                  onClick={() => focusFix(fix)}
                  onKeyDown={(e) => {
                    if (e.key ==="Enter" || e.key ==="") {
                      e.preventDefault();
                      focusFix(fix);
                    }
                  }}
                  className={`w-full rounded-xl p-3 flex flex-col justify-between shadow-sm transition-all duration-200 cursor-pointer border ${
                    isLive
                      ? `bg-emerald-50 dark:bg-[#064E3B]/80 ${fix.cardBorderClass}`
                      : isSelected
                      ?"bg-indigo-50/70 dark:bg-indigo-950/40 border-[#4E45DC] dark:border-indigo-400"
                      : `bg-white dark:bg-[#0F172A] ${fix.cardBorderClass}`
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-md font-mono font-bold text-[0.6875rem] flex items-center justify-center shrink-0 ${fix.badgeBgClass}`}
                      >
                        {fix.seq}
                      </span>
                      <span className="font-display font-bold text-xs text-slate-900 dark:text-white truncate">
                        {fix.title}
                      </span>
                    </div>

                    {isLive ? (
                      <span className="font-mono font-extrabold text-[0.625rem] text-emerald-950 dark:text-emerald-900 bg-emerald-300 px-1.5 py-0.5 rounded shrink-0">
                        LIVE NOW
                      </span>
                    ) : (
                      <span className="font-mono text-[0.625rem] text-slate-700 dark:text-slate-300 font-semibold shrink-0 tabular-nums">
                        {fix.timestampTag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[0.6562rem] font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                    <span>
                      {fix.lat.toFixed(4)}° N, {fix.lng.toFixed(4)}° E
                    </span>
                    <span
                      className={`font-medium ${
                        isLive
                          ?"text-emerald-700 dark:text-emerald-300 font-bold"
                          :"text-sky-600 dark:text-sky-400"
                      }`}
                    >
                      ±{fix.accuracyMeters}m rad
                    </span>
                  </div>

                  <div className="mt-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[0.625rem] font-mono text-slate-500 dark:text-slate-300 gap-2">
                    <span
                      className={
                        isLive
                          ?"text-emerald-800 dark:text-emerald-100 font-semibold"
                          :""
                      }
                    >
                      {isLive && !acousticActive
                        ?"Acoustic pulse silenced on remote client."
                        : fix.subtitle}
                    </span>

                    {isLive && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setAcousticActive((prev) => !prev);
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold font-mono text-[0.5625rem] px-2 py-0.5 rounded cursor-pointer transition-colors shrink-0"
                      >
                        {acousticActive ?"STOP SOUND" :"RING 30S"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-3 bg-slate-100 dark:bg-[#0B101D] border-t border-slate-200 dark:border-slate-800 text-[0.625rem] font-mono text-slate-500 dark:text-slate-400 text-center">
            Zero IMEI Tracking • Automatic 24h Vault Expiration
          </div>
        </aside>
      </div>

      <div className="bg-white dark:bg-[#090D16] border-t border-slate-200 dark:border-slate-800 p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono shrink-0">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 dark:bg-indigo-400 pulse-dot" />
          </div>
          <div>
            <div className="font-display font-bold text-slate-900 dark:text-white text-xs">
              Real-Time Precision: ±1.8m
            </div>
            <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              Cadence: 1.2s updates
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          </div>
          <div>
            <div className="font-display font-bold text-slate-900 dark:text-white text-xs">
              30s Acoustic Alert: 2400Hz
            </div>
            <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              Output: Max gain override
            </div>
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/30 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500 dark:bg-sky-400" />
          </div>
          <div>
            <div className="font-display font-bold text-slate-900 dark:text-white text-xs">
              5 Trail History: 24h Purge
            </div>
            <div className="text-[0.6875rem] text-slate-500 dark:text-slate-400 mt-0.5">
              Retention: 5 slots / 24h
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}