"use client";

import { useState } from"react";
import type { LocationUpdate } from"@/shared/types/location.types";

export interface SuperAdminBreadcrumbMapProps {
  locations?: LocationUpdate[];
  deviceName?: string;
}

type PlottableLocation = LocationUpdate & {
  latitude: number;
  longitude: number;
};

export function SuperAdminBreadcrumbMap({
  locations = [],
  deviceName ="Selected Device",
}: SuperAdminBreadcrumbMapProps) {
  const [zoom, setZoom] = useState(1);

  const plottedLocations = locations
    .filter(
      (location): location is PlottableLocation =>
        location.latitude !== null && location.longitude !== null,
    )
    .slice(0, 5);

  // Ordered oldest -> newest for route progression
  const chronological = [...plottedLocations].reverse();
  const latitudes = chronological.map((loc) => loc.latitude);
  const longitudes = chronological.map((loc) => loc.longitude);
  const minLatitude = latitudes.length ? Math.min(...latitudes) : 0;
  const maxLatitude = latitudes.length ? Math.max(...latitudes) : 1;
  const minLongitude = longitudes.length ? Math.min(...longitudes) : 0;
  const maxLongitude = longitudes.length ? Math.max(...longitudes) : 1;
  const latitudeRange = maxLatitude - minLatitude || 0.01;
  const longitudeRange = maxLongitude - minLongitude || 0.01;

  const points = chronological.map((location, idx) => {
    const x =
      chronological.length === 1
        ? 320
        : 80 + ((location.longitude - minLongitude) / longitudeRange) * 480;
    const y =
      chronological.length === 1
        ? 210
        : 340 - ((location.latitude - minLatitude) / latitudeRange) * 240;
    return {
      location,
      stepNumber: idx + 1,
      isLatest: idx === chronological.length - 1,
      x,
      y,
    };
  });

  const polylinePath = points
    .map((pt, idx) => `${idx === 0 ?"M" :"L"} ${pt.x} ${pt.y}`)
    .join("");

  const latestPoint = points[points.length - 1] ?? null;

  return (
    <section
      aria-label="Fleet Trajectory Breadcrumb Map Viewport"
      className="flex flex-col rounded-xl overflow-hidden bg-white dark:bg-[#090D16] shadow-sm dark:shadow-none border border-slate-200 dark:border-slate-800 justify-between relative select-none transition-colors duration-200"
    >
      {/* HUD Header */}
      <header className="p-3.5 flex items-center justify-between bg-slate-50/95 dark:bg-[#0F172A]/90 border-b border-slate-200 dark:border-slate-800 z-20 backdrop-blur-md transition-colors">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2 h-2 rounded-full bg-sovereign-gold animate-ping shrink-0" />
          <div className="flex flex-col min-w-0">
            <h2 className="font-['Space_Grotesk',sans-serif] font-bold text-sm text-slate-900 dark:text-white leading-tight flex items-center gap-2 flex-wrap">
              <span>Fleet Trajectory Breadcrumb Viewport</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-sovereign-gold font-['Red_Hat_Mono',monospace] text-[0.625rem] font-bold">
                {deviceName}
              </span>
            </h2>
            <span className="font-['Red_Hat_Mono',monospace] text-[0.6875rem] text-slate-500 dark:text-[#94A3B8]">
              EPSG:4326 WGS-84 • Consent-controlled coordinate vector
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-white dark:bg-[#090D16] border border-slate-200 dark:border-slate-800 font-['Red_Hat_Mono',monospace] text-[0.6875rem] text-slate-800 dark:text-white shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>{points.length} {points.length === 1 ?"Fix" :"Fixes"}</span>
        </div>
      </header>

      {/* SVG Map HUD Canvas */}
      <div className="relative w-full h-[23.75rem] lg:h-[26.25rem] bg-[#070B12] overflow-hidden flex items-center justify-center border-y border-slate-200 dark:border-transparent">
        {/* Radar Concentric Rings Overlay */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="w-48 h-48 rounded-full border border-sovereign-gold/20" />
          <div className="absolute w-80 h-80 rounded-full border border-dashed border-sovereign-gold/15" />
          <div className="absolute w-[31.25rem] h-[31.25rem] rounded-full border border-sovereign-gold/10" />
          <div className="w-full h-px bg-obsidian-800/60" />
          <div className="absolute h-full w-px bg-obsidian-800/60" />
        </div>

        {points.length === 0 ? (
          <div className="relative z-10 flex flex-col items-center justify-center px-6 text-center">
            <span className="material-symbols-outlined text-[2.25rem] text-slate-600 mb-2">
              location_off
            </span>
            <p className="text-sm font-semibold text-slate-300">
              No consented coordinates available to plot
            </p>
            <p className="mt-1 font-['Red_Hat_Mono',monospace] text-xs text-slate-500">
              Coordinates appear only when the account grants active location consent.
            </p>
          </div>
        ) : (
          <svg
            aria-label="Vectorized plot of consented location fixes"
            className="w-full h-full absolute inset-0 transition-transform duration-200"
            fill="none"
            role="img"
            style={{ transform: `scale(${zoom})`, transformOrigin:"center center" }}
            viewBox="0 0 640 420"
          >
            <defs>
              <pattern height="32" id="sovereignGrid" patternUnits="userSpaceOnUse" width="32">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="rgba(245, 158, 11, 0.05)"
                  strokeWidth="1"
                />
                <circle cx="0" cy="0" fill="rgba(255, 255, 255, 0.08)" r="1" />
              </pattern>
            </defs>
            <rect fill="url(#sovereignGrid)" height="100%" width="100%" />

            {points.length >= 2 && (
              <>
                <path
                  d={polylinePath}
                  stroke="#F59E0B"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity="0.65"
                  strokeWidth="4"
                />
                <path
                  d={polylinePath}
                  stroke="#FFFFFF"
                  strokeDasharray="4 4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.6"
                />
              </>
            )}

            {points.map(({ location, stepNumber, isLatest, x, y }) =>
              isLatest ? (
                <g key={location.id} transform={`translate(${x}, ${y})`}>
                  <circle
                    className="animate-ping"
                    fill="none"
                    opacity="0.45"
                    r="26"
                    stroke="#F59E0B"
                    strokeWidth="2"
                  />
                  <circle
                    fill="rgba(245, 158, 11, 0.22)"
                    r="16"
                    stroke="#F59E0B"
                    strokeWidth="2"
                  />
                  <circle fill="#F59E0B" r="8" stroke="#090D16" strokeWidth="2.5" />
                  <circle fill="#FFFFFF" r="3" />
                  <text
                    fill="#F59E0B"
                    fontFamily="var(--font-display), sans-serif"
                    fontSize="11"
                    fontWeight="700"
                    textAnchor={x > 420 ?"end" :"start"}
                    x={x > 420 ? -20 : 20}
                    y="-4"
                  >
                    #{stepNumber} Active Lock
                  </text>
                  <text
                    fill="#94A3B8"
                    fontFamily="var(--font-mono), monospace"
                    fontSize="9"
                    textAnchor={x > 420 ?"end" :"start"}
                    x={x > 420 ? -20 : 20}
                    y="10"
                  >
                    {location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}°
                  </text>
                </g>
              ) : (
                <g key={location.id} transform={`translate(${x}, ${y})`}>
                  <circle fill="#090D16" r="7.5" stroke="#F59E0B" strokeWidth="2" />
                  <circle fill="#FFFFFF" r="2.2" />
                  <text
                    fill="#CBD5E1"
                    fontFamily="var(--font-mono), monospace"
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor={x > 420 ?"end" :"start"}
                    x={x > 420 ? -12 : 12}
                    y="4"
                  >
                    #{stepNumber} ({new Date(location.created_at).toLocaleTimeString([], {
                      hour:"2-digit",
                      minute:"2-digit",
                    })})
                  </text>
                </g>
              ),
            )}
          </svg>
        )}

        {/* Map Zoom & Recenter Controls */}
        <div className="absolute top-3 right-3 flex flex-col gap-1 bg-white/90 dark:bg-[#0F172A]/90 border border-slate-200 dark:border-slate-800 backdrop-blur-md rounded-lg p-1 z-20">
          <button
            aria-label="Zoom in"
            className="w-8 h-8 rounded flex items-center justify-center text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C28] transition-colors cursor-pointer"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
            title="Zoom In"
            type="button"
          >
            <span className="material-symbols-outlined text-[1.125rem]">add</span>
          </button>
          <button
            aria-label="Zoom out"
            className="w-8 h-8 rounded flex items-center justify-center text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#161C28] transition-colors cursor-pointer"
            onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
            title="Zoom Out"
            type="button"
          >
            <span className="material-symbols-outlined text-[1.125rem]">remove</span>
          </button>
          <div className="w-full h-px bg-slate-200 dark:bg-slate-800" />
          <button
            aria-label="Reset zoom and center view"
            className="w-8 h-8 rounded flex items-center justify-center text-amber-600 dark:text-sovereign-gold hover:bg-slate-100 dark:hover:bg-[#161C28] transition-colors cursor-pointer"
            onClick={() => setZoom(1)}
            title="Center on Active Pin"
            type="button"
          >
            <span className="material-symbols-outlined text-[1.125rem]">my_location</span>
          </button>
        </div>

        {/* Floating HUD Metrics Bar */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-white/90 dark:bg-[#0F172A]/90 border border-slate-200 dark:border-slate-800 backdrop-blur-md text-xs font-['Red_Hat_Mono',monospace] z-20">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[1rem] text-amber-600 dark:text-sovereign-gold">
                route
              </span>
              <span className="text-slate-500 dark:text-[#94A3B8]">Zoom:</span>
              <span className="text-slate-900 dark:text-white font-bold">
                {Math.round(zoom * 100)}%
              </span>
            </div>
            {latestPoint?.location.accuracy_meters !== null &&
              latestPoint?.location.accuracy_meters !== undefined && (
                <div className="flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[1rem] text-amber-600 dark:text-sovereign-gold">
                    gps_fixed
                  </span>
                  <span className="text-slate-500 dark:text-[#94A3B8]">Accuracy:</span>
                  <span className="text-slate-900 dark:text-white font-bold">
                    ±{latestPoint.location.accuracy_meters}m
                  </span>
                </div>
              )}
          </div>
          <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#090D16] border border-slate-300 dark:border-slate-800 text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
            <span className="material-symbols-outlined text-[0.8125rem]">lock</span>
            Privacy: Zero-IMEI Ephemeral
          </span>
        </div>
      </div>

      {/* Bottom Legend */}
      <footer className="p-3 bg-slate-50 dark:bg-[#0F172A] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-['Red_Hat_Mono',monospace] transition-colors">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sovereign-gold" />
            <span className="text-slate-600 dark:text-[#94A3B8]">Sovereign Route Vector</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span className="text-slate-600 dark:text-[#94A3B8]">Active Fix Lock</span>
          </div>
        </div>
        <span className="text-slate-500 dark:text-[#94A3B8] text-[0.6875rem]">
          Consent-Restricted Coordinate Viewport
        </span>
      </footer>
    </section>
  );
}
