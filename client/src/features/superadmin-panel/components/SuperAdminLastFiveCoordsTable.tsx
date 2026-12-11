"use client";

import { useState } from"react";
import type { LocationUpdate } from"@/shared/types/location.types";

export interface SuperAdminLastFiveCoordsTableProps {
  locations?: LocationUpdate[];
  onRefresh?: () => void | Promise<void>;
  onTriggerAcousticSweep?: () => void | Promise<void>;
  isSweepActive?: boolean;
}

export function SuperAdminLastFiveCoordsTable({
  locations = [],
  onRefresh,
  onTriggerAcousticSweep,
  isSweepActive = false,
}: SuperAdminLastFiveCoordsTableProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const recentLocations = locations.slice(0, 5);

  const handleRefresh = async () => {
    if (!onRefresh || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <section
      aria-label="Recent location history"
      className="flex flex-col rounded-xl bg-white dark:bg-[#0F172A] shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors duration-200"
    >
      {/* Ledger Header */}
      <header className="p-4 bg-slate-50 dark:bg-[#161C28] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between transition-colors">
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-amber-600 dark:text-[#F59E0B] text-[1.25rem]">
              history
            </span>
            <h2 className="font-['Space_Grotesk',sans-serif] font-bold text-base text-slate-900 dark:text-white">
              Last 5 Coordinate Records
            </h2>
          </div>
          <span className="font-['Red_Hat_Mono',monospace] text-[0.6875rem] text-slate-500 dark:text-[#94A3B8] mt-0.5">
            Consent-verified browser geolocation vector sequence
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#090D16] border border-amber-500/30 text-amber-700 dark:text-[#F59E0B] font-['Red_Hat_Mono',monospace] text-[0.625rem] font-bold">
            {recentLocations.length} {recentLocations.length === 1 ?"FIX" :"FIXES"}
          </span>
          <button
            className="w-7 h-7 rounded bg-slate-100 hover:bg-slate-200 dark:bg-[#090D16] dark:hover:bg-[#1E293B] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
            onClick={() => void handleRefresh()}
            title="Refresh Record List"
            type="button"
          >
            <span
              className={`material-symbols-outlined text-[1rem] ${
                isRefreshing ?"animate-spin" :""
              }`}
            >
              refresh
            </span>
          </button>
        </div>
      </header>

      {/* Records Table */}
      <div className="overflow-x-auto flex-1 bg-slate-50 dark:bg-[#0B101D] text-slate-900 dark:text-slate-200 transition-colors">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 dark:bg-[#090D16] text-slate-600 dark:text-[#94A3B8] font-['Red_Hat_Mono',monospace] uppercase tracking-wider text-[0.625rem] border-b border-slate-200 dark:border-slate-800">
              <th className="py-2.5 px-3 text-center w-10" scope="col">#</th>
              <th className="py-2.5 px-3" scope="col">Coordinates &amp; Status</th>
              <th className="py-2.5 px-3" scope="col">Time</th>
              <th className="py-2.5 px-3 text-right" scope="col">Map</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-['Red_Hat_Mono',monospace]">
            {recentLocations.map((location, index) => {
              const badgeNum = recentLocations.length - index;
              const isLatest = index === 0;
              const latitude = location.latitude;
              const longitude = location.longitude;
              const hasCoords = latitude !== null && longitude !== null;
              const coordinates = hasCoords ? `${latitude},${longitude}` : null;
              const displayCoordinates = hasCoords
                ? `${latitude.toFixed(4)}°, ${longitude.toFixed(4)}°`
                :"Not captured";

              return (
                <tr
                  key={location.id}
                  className={
                    isLatest
                      ?"bg-amber-500/10 hover:bg-amber-500/15 transition-colors border-l-2 border-[#F59E0B]"
                      :"hover:bg-slate-100/70 dark:hover:bg-[#161C28]/60 transition-colors"
                  }
                >
                  <td className="py-3 px-3 text-center">
                    <span
                      className={
                        isLatest
                          ?"w-6 h-6 rounded bg-[#F59E0B] text-[#090D16] inline-flex items-center justify-center font-bold text-xs shadow-sm shadow-[#F59E0B]/30"
                          :"w-6 h-6 rounded bg-slate-200 dark:bg-[#161C28] text-slate-600 dark:text-[#94A3B8] inline-flex items-center justify-center font-medium text-xs"
                      }
                    >
                      #{badgeNum}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex flex-col">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={
                            isLatest
                              ?"text-slate-900 dark:text-white font-bold text-[0.75rem]"
                              :"text-slate-800 dark:text-[#F1F5F9] font-medium text-[0.75rem]"
                          }
                        >
                          {displayCoordinates}
                        </span>
                        {isLatest && hasCoords && (
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        )}
                      </div>
                      <span
                        className={
                          isLatest
                            ?"font-['Geist',sans-serif] text-[0.6875rem] text-amber-700 dark:text-[#F59E0B] font-semibold flex items-center gap-1 mt-0.5"
                            :"font-['Geist',sans-serif] text-[0.6875rem] text-slate-500 dark:text-[#94A3B8]"
                        }
                      >
                        {isLatest && (
                          <span className="material-symbols-outlined text-[0.8125rem]">
                            location_on
                          </span>
                        )}
                        {location.capture_status.replaceAll("_","")}
                        {location.accuracy_meters !== null
                          ? ` • ±${location.accuracy_meters}m`
                          :""}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <div className="flex flex-col">
                      <span className="text-slate-800 dark:text-white font-semibold">
                        {new Date(location.created_at).toLocaleTimeString([], {
                          hour:"2-digit",
                          minute:"2-digit",
                        })}
                      </span>
                      {isLatest && (
                        <span className="text-emerald-600 dark:text-emerald-400 text-[0.625rem] font-bold">
                          Latest Fix
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right whitespace-nowrap">
                    {coordinates ? (
                      <a
                        className={
                          isLatest
                            ?"inline-flex items-center gap-1 px-2 py-1 rounded bg-[#F59E0B] text-[#090D16] hover:bg-[#D97706] font-['Space_Grotesk',sans-serif] font-bold text-[0.6875rem] shadow-sm transition-colors"
                            :"inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-200 hover:bg-slate-300 dark:bg-[#161C28] dark:hover:bg-[#1E293B] text-slate-700 dark:text-[#94A3B8] dark:hover:text-white transition-colors font-['Space_Grotesk',sans-serif] text-[0.6875rem]"
                        }
                        href={`https://maps.google.com/?q=${encodeURIComponent(coordinates)}`}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        <span>Map</span>
                        <span className="material-symbols-outlined text-[0.8125rem]">
                          open_in_new
                        </span>
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {recentLocations.length === 0 && (
              <tr>
                <td className="px-3 py-10 text-center text-slate-500 dark:text-slate-400" colSpan={4}>
                  No consented location events are available for this device account.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Recovery Protocol Footer */}
      {onTriggerAcousticSweep && (
        <footer className="p-4 bg-slate-50 dark:bg-[#090D16] border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2.5 transition-colors">
          <div className="flex items-center justify-between text-xs font-['Red_Hat_Mono',monospace]">
            <span className="text-slate-600 dark:text-[#94A3B8] flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[1rem] text-amber-600 dark:text-[#F59E0B]">
                record_voice_over
              </span>
              Active Target Recovery Protocol
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">
              2400Hz Alert Ready
            </span>
          </div>
          <button
            className={`w-full py-2.5 px-4 rounded-lg border font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer ${
              isSweepActive
                ?"bg-amber-500/20 border-[#F59E0B] text-amber-700 dark:text-[#F59E0B]"
                :"bg-slate-200 hover:bg-slate-300 dark:bg-[#161C28] dark:hover:bg-[#1E293B] border-amber-500/40 hover:border-[#F59E0B] text-slate-900 dark:text-white"
            }`}
            onClick={() => void onTriggerAcousticSweep()}
            type="button"
          >
            <span className="material-symbols-outlined text-[1.125rem] text-amber-600 dark:text-[#F59E0B]">
              {isSweepActive ?"stop_circle" :"volume_up"}
            </span>
            <span>
              {isSweepActive
                ?"Stop Acoustic Sweep Preview"
                :"Trigger 2400Hz Acoustic Sweep"}
            </span>
          </button>
        </footer>
      )}
    </section>
  );
}
