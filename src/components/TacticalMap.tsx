import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Maximize2,
  OctagonX,
  SearchCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { DEPOT_SEED, MAP_NODES, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ComputedPlan,
  EvaluatedSegment,
  SegmentSafety,
  Shelter,
} from '../types/logistics';

interface TacticalMapProps {
  plan: ComputedPlan;
  riverStage: string;
  selectedSegmentId: string | null;
  selectedShelterId: string | null;
  onSelectSegment: (segmentId: string | null) => void;
  onSelectShelter: (shelterId: string | null) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onOpenReportModal: (segmentId: string) => void;
  activeCheckSegmentIds: Set<string>;
}

function getPolylinePoints(evalSeg: EvaluatedSegment): Array<{ x: number; y: number }> {
  const from = MAP_NODES[evalSeg.segment.fromNodeId];
  const to = MAP_NODES[evalSeg.segment.toNodeId];
  const pts = [{ x: from.x, y: from.y }];
  if (evalSeg.segment.waypoints) {
    pts.push(...evalSeg.segment.waypoints);
  }
  pts.push({ x: to.x, y: to.y });
  return pts;
}

function pointsToSvgPath(pts: Array<{ x: number; y: number }>): string {
  return pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
}

function getMidpoint(pts: Array<{ x: number; y: number }>): { x: number; y: number } {
  if (pts.length === 2) {
    return { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
  }
  const midIdx = Math.floor(pts.length / 2);
  return {
    x: (pts[midIdx - 1].x + pts[midIdx].x) / 2,
    y: (pts[midIdx - 1].y + pts[midIdx].y) / 2,
  };
}

const SAFETY_STYLES: Record<
  SegmentSafety,
  { stroke: string; badgeBg: string; badgeBorder: string; text: string; label: string }
> = {
  confirmed: {
    stroke: '#10B981',
    badgeBg: '#0E1924',
    badgeBorder: '#059669',
    text: '#34D399',
    label: 'Confirmed',
  },
  uncertain: {
    stroke: '#F59E0B',
    badgeBg: '#1C160C',
    badgeBorder: '#B45309',
    text: '#FBBF24',
    label: 'Uncertain',
  },
  blocked: {
    stroke: '#EF4444',
    badgeBg: '#221015',
    badgeBorder: '#B91C1C',
    text: '#F87171',
    label: 'Blocked',
  },
};

const URGENCY_LABEL: Record<
  Shelter['urgency'],
  { text: string; color: string; bg: string; stroke: string }
> = {
  urgent: { text: 'Urgent', color: '#FCA5A5', bg: '#261116', stroke: '#EF4444' },
  high: { text: 'High', color: '#FDE68A', bg: '#21190B', stroke: '#F59E0B' },
  moderate: { text: 'Moderate', color: '#93C5FD', bg: '#101F38', stroke: '#3B82F6' },
};

export const TacticalMap: React.FC<TacticalMapProps> = ({
  plan,
  riverStage,
  selectedSegmentId,
  selectedShelterId,
  onSelectSegment,
  onSelectShelter,
  onRequestGroundCheck,
  onOpenReportModal,
  activeCheckSegmentIds,
}) => {
  const [showTextAlternative, setShowTextAlternative] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragOrigin = useRef<{ x: number; y: number } | null>(null);
  const [layers, setLayers] = useState({
    floodZones: true,
    activeRoutes: true,
    vehicles: true,
  });

  const handleZoomIn = () => setZoom((z) => Math.min(2.0, Number((z + 0.25).toFixed(2))));
  const handleZoomOut = () => {
    setZoom((z) => {
      const next = Math.max(1, Number((z - 0.25).toFixed(2)));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const toggleLayer = (key: keyof typeof layers) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const activeRouteSegments = new Set(plan.deliveries.flatMap((d) => d.routeSegmentIds));
  const d1Segments = new Set(plan.deliveries[0]?.routeSegmentIds ?? []);
  const d2Segments = new Set(plan.deliveries[1]?.routeSegmentIds ?? []);

  const selectedSegment = selectedSegmentId ? plan.evaluatedSegments[selectedSegmentId] : null;
  const selectedShelter = selectedShelterId
    ? SHELTERS_SEED.find((s) => s.id === selectedShelterId) ?? null
    : null;

  const d1 = plan.deliveries[0];
  const d2 = plan.deliveries[1];

  return (
    <section
      id="map-section"
      aria-label="Eastbank Flood operations map"
      className="bg-[#0F1624]"
    >
      {/* Map Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E]">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
            Eastbank Operations Map
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Click any bridge, road, or shelter to verify source age and clearance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layer Filters */}
          {!showTextAlternative && (
            <div className="flex flex-wrap items-center gap-1 mr-1">
              {(
                [
                  { key: 'floodZones', label: 'Floodplain' },
                  { key: 'activeRoutes', label: 'Active Routes' },
                  { key: 'vehicles', label: 'Vehicles' },
                ] as const
              ).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={layers[key]}
                  onClick={() => toggleLayer(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    layers[key]
                      ? 'bg-[#172A4A] border-[#3B82F6]/70 text-[#BFDBFE]'
                      : 'bg-[#0B111D] border-[#1E2A40] text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Zoom Controls */}
          {!showTextAlternative && (
            <div
              role="group"
              aria-label="Map zoom controls"
              className="inline-flex items-center bg-[#0B111D] rounded-md border border-[#1E2A40]"
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out map"
                className="p-1.5 text-[#CBD5E1] hover:bg-[#172236] disabled:opacity-35 transition-colors rounded-l-md"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-2 text-[11px] font-mono-data text-[#94A3B8] border-x border-[#1E2A40]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 2.0}
                aria-label="Zoom in map"
                className="p-1.5 text-[#CBD5E1] hover:bg-[#172236] disabled:opacity-35 transition-colors rounded-r-md"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset map view"
                  className="p-1.5 text-[#60A5FA] hover:bg-[#172236] border-l border-[#1E2A40] transition-colors rounded-r-md"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Map / Route Table Switch */}
          <div className="inline-flex items-center bg-[#0B111D] p-0.5 rounded-md border border-[#1E2A40]">
            <button
              type="button"
              onClick={() => setShowTextAlternative(false)}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 ${
                !showTextAlternative
                  ? 'bg-[#1D2D49] text-[#F8FAFC] shadow-xs'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => setShowTextAlternative(true)}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1 ${
                showTextAlternative
                  ? 'bg-[#1D2D49] text-[#F8FAFC] shadow-xs'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Route Table
            </button>
          </div>
        </div>
      </div>

      {showTextAlternative ? (
        <div className="p-4 overflow-x-auto bg-[#0F1624]">
          <p className="text-xs text-[#94A3B8] mb-3">
            Structured route and road-condition ledger for all Eastbank Flood crossings and access roads.
          </p>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1E2A40] text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold">Segment</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Report Source & Age</th>
                <th className="py-2 pr-3 font-semibold text-right">Drive Time</th>
                <th className="py-2 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#182235]">
              {Object.values(plan.evaluatedSegments).map((ev) => {
                const st = SAFETY_STYLES[ev.safety];
                return (
                  <tr key={ev.segment.id} className="hover:bg-[#141D2F] transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-[#F1F5F9]">
                      {ev.segment.name}
                      {activeRouteSegments.has(ev.segment.id) && (
                        <span className="ml-2 text-xs font-normal text-[#60A5FA]">
                          (Active Route)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-semibold" style={{ color: st.text }}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-[#CBD5E1]">
                      {ev.latestReport.source} ·{' '}
                      <span className="font-mono-data">
                        {formatAgeMinutes(ev.latestReport.ageMinutes)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-data text-[#F1F5F9]">
                      {ev.segment.travelMinutes} min
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectSegment(ev.segment.id)}
                        className="text-[#60A5FA] hover:text-[#93C5FD] hover:underline font-medium whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-[#0A0F1A]">
          <div
            onPointerDown={(e) => {
              if (zoom <= 1) return;
              dragOrigin.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            }}
            onPointerMove={(e) => {
              if (!dragOrigin.current || zoom <= 1) return;
              setPan({
                x: Math.max(-220, Math.min(220, e.clientX - dragOrigin.current.x)),
                y: Math.max(-140, Math.min(140, e.clientY - dragOrigin.current.y)),
              });
            }}
            onPointerUp={() => {
              dragOrigin.current = null;
            }}
            onPointerLeave={() => {
              dragOrigin.current = null;
            }}
            className={`relative overflow-hidden ${
              zoom > 1 ? 'cursor-grab active:cursor-grabbing' : ''
            }`}
          >
            <svg
              viewBox="0 0 840 520"
              role="img"
              aria-labelledby="map-svg-title map-svg-desc"
              style={
                zoom !== 1 || pan.x !== 0 || pan.y !== 0
                  ? {
                      transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                      transformOrigin: 'center center',
                    }
                  : undefined
              }
              className="w-full h-auto block select-none transition-transform duration-150 ease-out"
            >
              <title id="map-svg-title">Eastbank Flood Operations Map</title>
              <desc id="map-svg-desc">
                Operations map showing Central Relief Depot on Westbank High Ground, Eastbank River channel, North Span Bridge, South Mill Bridge, Eastbank Causeway Road, relief vehicles, and three shelters.
              </desc>

              <defs>
                <radialGradient id="terrain-vignette" cx="50%" cy="48%" r="68%">
                  <stop offset="0%" stopColor="#101829" />
                  <stop offset="100%" stopColor="#080C15" />
                </radialGradient>

                <linearGradient id="river-channel-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#102744" />
                  <stop offset="50%" stopColor="#173A63" />
                  <stop offset="100%" stopColor="#102744" />
                </linearGradient>

                <linearGradient id="ridge-fill-west" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#152137" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#0F182A" stopOpacity="0.35" />
                </linearGradient>

                <linearGradient id="ridge-fill-east" x1="100%" y1="0%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#152137" stopOpacity="0.9" />
                  <stop offset="100%" stopColor="#0F182A" stopOpacity="0.35" />
                </linearGradient>

                <pattern id="survey-grid-dark" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="#172236"
                    strokeWidth="0.8"
                  />
                </pattern>

                <pattern
                  id="flood-hatch-dark"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="10"
                    stroke="#60A5FA"
                    strokeWidth="1"
                    strokeOpacity="0.2"
                  />
                </pattern>

                <filter id="callout-shadow" x="-10%" y="-15%" width="120%" height="140%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#020617" floodOpacity="0.65" />
                </filter>
              </defs>

              {/* Dark Cartographic Terrain Base */}
              <rect width="840" height="520" fill="url(#terrain-vignette)" />
              <rect width="840" height="520" fill="url(#survey-grid-dark)" />

              {/* Topographic Elevation Contours (Westbank & Eastbank Ridge) */}
              <path
                d="M 0 112 Q 170 142 192 262 Q 172 388 0 432 Z"
                fill="url(#ridge-fill-west)"
                stroke="#23334F"
                strokeWidth="1.2"
              />
              <path
                d="M 0 164 Q 124 188 142 262 Q 124 340 0 374"
                fill="none"
                stroke="#1E2B44"
                strokeWidth="0.9"
                strokeDasharray="4 4"
              />
              <path
                d="M 622 178 Q 674 260 632 342 Q 752 382 840 324 L 840 192 Q 740 165 622 178 Z"
                fill="url(#ridge-fill-east)"
                stroke="#23334F"
                strokeWidth="1.2"
              />

              {/* Floodplain Overflow Margin */}
              {layers.floodZones && (
                <g>
                  <path
                    d="M 356 0 C 378 120, 342 210, 358 315 C 375 410, 348 470, 360 520 L 458 520 C 448 465, 474 390, 456 300 C 438 205, 474 115, 454 0 Z"
                    fill="#0F223D"
                    stroke="#2563EB"
                    strokeOpacity="0.28"
                    strokeWidth="1"
                    strokeDasharray="3 4"
                  />
                  <path
                    d="M 356 0 C 378 120, 342 210, 358 315 C 375 410, 348 470, 360 520 L 458 520 C 448 465, 474 390, 456 300 C 438 205, 474 115, 454 0 Z"
                    fill="url(#flood-hatch-dark)"
                  />
                </g>
              )}

              {/* Eastbank River Channel */}
              <path
                d="M 378 0 C 396 125, 364 215, 378 315 C 394 405, 372 470, 382 520 L 434 520 C 424 468, 448 395, 432 305 C 416 210, 446 120, 430 0 Z"
                fill="url(#river-channel-grad)"
                stroke="#3B82F6"
                strokeOpacity="0.7"
                strokeWidth="1.4"
              />

              {/* Subtle River Centerline & Flow Arrows */}
              <g fill="none" stroke="#93C5FD" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.72">
                <path d="M 405 46 L 405 66 M 400 60 L 405 67 L 410 60" />
                <path d="M 403 246 L 403 266 M 398 260 L 403 267 L 408 260" />
                <path d="M 406 446 L 406 466 M 401 460 L 406 467 L 411 460" />
              </g>

              {/* Sector & Hydrography Labels */}
              <text x="28" y="28" fontSize="10.5" fontWeight="600" fill="#94A3B8" letterSpacing="0.06em">
                WESTBANK · HIGH GROUND
              </text>
              <text
                x="405"
                y="26"
                textAnchor="middle"
                fontSize="10"
                fontWeight="600"
                fontFamily="var(--font-mono)"
                fill="#93C5FD"
              >
                EASTBANK RIVER ({riverStage.split('(')[0].trim().toUpperCase()})
              </text>
              <text x="646" y="28" fontSize="10.5" fontWeight="600" fill="#94A3B8" letterSpacing="0.06em">
                EASTBANK FLOOD ZONE
              </text>

              {/* Road & Bridge Segments */}
              {Object.values(plan.evaluatedSegments).map((ev) => {
                const pts = getPolylinePoints(ev);
                const d = pointsToSvgPath(pts);
                const mid = getMidpoint(pts);
                const isSelected = selectedSegmentId === ev.segment.id;
                const isD1 = d1Segments.has(ev.segment.id);
                const isD2 = d2Segments.has(ev.segment.id);
                const isOnActiveRoute = isD1 || isD2;
                const style = SAFETY_STYLES[ev.safety];
                const isBridge = ev.segment.kind === 'bridge';

                return (
                  <g
                    key={ev.segment.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${ev.segment.name}, ${style.label}, ${ev.latestReport.source} ${formatAgeMinutes(ev.latestReport.ageMinutes)}`}
                    onClick={() => onSelectSegment(ev.segment.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSegment(ev.segment.id);
                      }
                    }}
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#60A5FA]"
                  >
                    {/* Hit Target */}
                    <path d={d} fill="none" stroke="transparent" strokeWidth="26" />

                    {/* Bridge Deck Platform */}
                    {isBridge && (
                      <rect
                        x={344}
                        y={pts[0].y - 14}
                        width={126}
                        height={28}
                        rx={5}
                        fill="#0F1624"
                        stroke={isSelected ? '#60A5FA' : '#334155'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      />
                    )}

                    {/* Active Route Highlight */}
                    {layers.activeRoutes && isOnActiveRoute && ev.safety !== 'blocked' && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#60A5FA"
                        strokeWidth={12}
                        strokeOpacity={0.22}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Selected Halo */}
                    {isSelected && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#93C5FD"
                        strokeWidth={12}
                        strokeOpacity={0.35}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Road Casing */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#070B12"
                      strokeWidth={isBridge ? 8.5 : 7.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Semantic Status Stroke */}
                    <path
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={isBridge ? 4.2 : 3.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={
                        ev.safety === 'uncertain'
                          ? '8 5'
                          : ev.safety === 'blocked'
                            ? '3 6'
                            : undefined
                      }
                    />

                    {/* Crossing Status Glyphs */}
                    {ev.safety === 'blocked' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="11" fill="#221015" stroke="#EF4444" strokeWidth="1.8" />
                        <path
                          d="M -4 -4 L 4 4 M 4 -4 L -4 4"
                          stroke="#FCA5A5"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {ev.safety === 'uncertain' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="10.5" fill="#1C160C" stroke="#F59E0B" strokeWidth="1.8" />
                        <path
                          d="M 0 -4 L 0 0 L 3 2"
                          fill="none"
                          stroke="#FDE68A"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {ev.safety === 'confirmed' && isBridge && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="10" fill="#0B231D" stroke="#10B981" strokeWidth="1.6" />
                        <path
                          d="M -3.5 0 L -1 2.8 L 4 -2.8"
                          fill="none"
                          stroke="#34D399"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}

                    {/* Bridge & Causeway Callouts */}
                    {(isBridge || ev.segment.id === 'road-causeway') && (
                      <g
                        transform={`translate(${mid.x + (ev.segment.labelOffset?.dx ?? 0)}, ${
                          mid.y + (ev.segment.labelOffset?.dy ?? 0)
                        })`}
                        filter="url(#callout-shadow)"
                      >
                        <rect
                          x={ev.segment.id === 'road-causeway' ? -4 : -86}
                          y={-18}
                          width={ev.segment.id === 'road-causeway' ? 144 : 172}
                          height={36}
                          rx={5}
                          fill={style.badgeBg}
                          stroke={isSelected ? '#60A5FA' : style.badgeBorder}
                          strokeWidth={isSelected ? 1.8 : 1.1}
                        />
                        <text
                          x={ev.segment.id === 'road-causeway' ? 68 : 0}
                          y={-3}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="600"
                          fill="#F8FAFC"
                        >
                          {ev.segment.name}
                        </text>
                        <text
                          x={ev.segment.id === 'road-causeway' ? 68 : 0}
                          y={11}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill={style.text}
                        >
                          {style.label} · {formatAgeMinutes(ev.latestReport.ageMinutes)}
                        </text>
                      </g>
                    )}

                    {/* Connector Road Labels */}
                    {ev.segment.id === 'road-west-north' && (
                      <text x={mid.x - 10} y={mid.y - 12} textAnchor="middle" fontSize="10" fontWeight="500" fill="#94A3B8">
                        Westbank Hwy
                      </text>
                    )}
                    {ev.segment.id === 'road-west-south' && (
                      <text x={mid.x - 10} y={mid.y + 18} textAnchor="middle" fontSize="10" fontWeight="500" fill="#94A3B8">
                        Westbank Mill Rd
                      </text>
                    )}
                    {ev.segment.id === 'road-east-north' && (
                      <text x={mid.x + 2} y={mid.y - 12} textAnchor="middle" fontSize="10" fontWeight="500" fill="#94A3B8">
                        St. Jude Rd
                      </text>
                    )}
                    {ev.segment.id === 'road-east-south' && (
                      <text x={mid.x + 2} y={mid.y + 18} textAnchor="middle" fontSize="10" fontWeight="500" fill="#94A3B8">
                        Riverside Ave
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Road Junctions */}
              {(['west-north', 'west-south', 'east-north', 'east-south'] as const).map((nid) => {
                const node = MAP_NODES[nid];
                return (
                  <circle
                    key={nid}
                    cx={node.x}
                    cy={node.y}
                    r={4.5}
                    fill="#0F1624"
                    stroke="#94A3B8"
                    strokeWidth={1.8}
                  />
                );
              })}

              {/* Central Relief Depot */}
              <g transform={`translate(${DEPOT_SEED.x}, ${DEPOT_SEED.y})`} filter="url(#callout-shadow)">
                <rect
                  x={-20}
                  y={-20}
                  width={40}
                  height={40}
                  rx={6}
                  fill="#17243B"
                  stroke="#60A5FA"
                  strokeWidth={1.6}
                />
                <path
                  d="M -10 -2 L 0 -10 L 10 -2 L 10 9 L -10 9 Z"
                  fill="none"
                  stroke="#F8FAFC"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <rect x="-4" y="2" width="8" height="7" fill="#60A5FA" />
                <rect x="-78" y="26" width="156" height="36" rx={5} fill="#0F1624" stroke="#2B3C59" />
                <text x="0" y="41" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                  Central Relief Depot
                </text>
                <text x="0" y="54" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="#94A3B8">
                  80W · 28M · 85B
                </text>
              </g>

              {/* Vehicle Markers */}
              {layers.vehicles && (
                <>
                  <g transform="translate(22, 132)" filter="url(#callout-shadow)">
                    <rect
                      x="0"
                      y="0"
                      width="150"
                      height="38"
                      rx={5}
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#221015' : '#0F1624'}
                      stroke={plan.vehicleStatuses?.v1?.operational === false ? '#EF4444' : '#3B82F6'}
                      strokeWidth={1.2}
                    />
                    <g transform="translate(10, 11)" fill="none" stroke="#60A5FA" strokeWidth="1.4">
                      <rect x="0" y="2" width="12" height="8" rx="1" />
                      <path d="M 12 4 L 16 4 L 18 7 L 18 10 L 12 10 Z" />
                      <circle cx="4" cy="12" r="1.5" fill="#60A5FA" />
                      <circle cx="15" cy="12" r="1.5" fill="#60A5FA" />
                    </g>
                    <text x="34" y="15" fontSize="10.5" fontWeight="700" fill="#F8FAFC">
                      {VEHICLES_SEED[0].callSign.split(' ')[0]} · Heavy Truck
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="9.5"
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#FCA5A5' : '#CBD5E1'}
                    >
                      {plan.vehicleStatuses?.v1?.operational === false
                        ? 'Breakdown · Offline'
                        : d1?.routeSafety === 'blocked'
                          ? 'Held (route blocked)'
                          : `Draft → St. Jude (${d1?.etaMinutes}m)`}
                    </text>
                  </g>

                  <g transform="translate(22, 354)" filter="url(#callout-shadow)">
                    <rect
                      x="0"
                      y="0"
                      width="150"
                      height="38"
                      rx={5}
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#221015' : '#0F1624'}
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#EF4444' : '#38BDF8'}
                      strokeWidth={1.2}
                    />
                    <g
                      transform="translate(10, 11)"
                      fill="none"
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#EF4444' : '#38BDF8'}
                      strokeWidth="1.4"
                    >
                      <path d="M 0 3 L 12 3 L 17 7 L 17 10 L 0 10 Z" />
                      <circle cx="4" cy="12" r="1.5" fill="currentColor" />
                      <circle cx="13" cy="12" r="1.5" fill="currentColor" />
                    </g>
                    <text
                      x="34"
                      y="15"
                      fontSize="10.5"
                      fontWeight="700"
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#FCA5A5' : '#F8FAFC'}
                    >
                      {VEHICLES_SEED[1].callSign.split(' ')[0]} · Sprinter Van
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="9.5"
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#FCA5A5' : '#CBD5E1'}
                    >
                      {plan.vehicleStatuses?.v2?.operational === false
                        ? 'Breakdown · Out of Service'
                        : d2?.routeSafety === 'blocked'
                          ? 'Held (route blocked)'
                          : `Draft → Riverside (${d2?.etaMinutes}m)`}
                    </text>
                  </g>
                </>
              )}

              {/* Three Shelters */}
              {SHELTERS_SEED.map((shelter) => {
                const u = URGENCY_LABEL[shelter.urgency];
                const isSelected = selectedShelterId === shelter.id;
                return (
                  <g
                    key={shelter.id}
                    transform={`translate(${shelter.x}, ${shelter.y})`}
                    role="button"
                    tabIndex={0}
                    aria-label={`${shelter.name}, ${u.text} priority, ${shelter.evacuees} evacuees`}
                    onClick={() => onSelectShelter(shelter.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectShelter(shelter.id);
                      }
                    }}
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#60A5FA]"
                  >
                    {isSelected && (
                      <circle r="24" fill="#60A5FA" fillOpacity="0.22" />
                    )}
                    <circle
                      r="16.5"
                      fill={u.bg}
                      stroke={isSelected ? '#60A5FA' : u.stroke}
                      strokeWidth={isSelected ? 2.4 : 1.8}
                      filter="url(#callout-shadow)"
                    />
                    <path
                      d="M -6 -4.5 L 0 -10 L 6 -4.5"
                      fill="none"
                      stroke={u.color}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <text
                      x="0"
                      y="7"
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="var(--font-mono)"
                      fill={u.color}
                    >
                      {shelter.evacuees}
                    </text>

                    {/* Shelter Label */}
                    {(() => {
                      const labelX = shelter.id === 'shelter-oakridge' ? -46 : -78;
                      const labelCenterX = labelX + 78;
                      return (
                        <g filter="url(#callout-shadow)">
                          <rect
                            x={labelX}
                            y="22"
                            width="156"
                            height="36"
                            rx={5}
                            fill="#0F1624"
                            stroke={isSelected ? '#60A5FA' : '#2B3C59'}
                            strokeWidth={isSelected ? 1.8 : 1}
                          />
                          <text x={labelCenterX} y="37" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                            {shelter.name}
                          </text>
                          <text x={labelCenterX} y="50" textAnchor="middle" fontSize="9.5" fontWeight="600" fill={u.color}>
                            {u.text} · {shelter.evacuees} evacuees
                          </text>
                        </g>
                      );
                    })()}
                  </g>
                );
              })}

              {/* Scale Bar */}
              <g transform="translate(36, 480)">
                <line x1="0" y1="12" x2="64" y2="12" stroke="#94A3B8" strokeWidth="1.4" />
                <line x1="0" y1="8" x2="0" y2="16" stroke="#94A3B8" strokeWidth="1.4" />
                <line x1="64" y1="8" x2="64" y2="16" stroke="#94A3B8" strokeWidth="1.4" />
                <text x="32" y="7" textAnchor="middle" fontSize="10" fontFamily="var(--font-mono)" fill="#94A3B8">
                  1 km
                </text>
              </g>
            </svg>
          </div>

          {/* Quiet Legend Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#131C2E] border-t border-[#1E2A40] text-xs text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 h-0.5 bg-[#10B981]" aria-hidden="true" />
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
                <span className="font-medium text-[#F1F5F9]">Confirmed Open</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dashed border-[#F59E0B]"
                  aria-hidden="true"
                />
                <Clock className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                <span className="font-medium text-[#F1F5F9]">Stale / Uncertain</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dotted border-[#EF4444]"
                  aria-hidden="true"
                />
                <OctagonX className="w-3.5 h-3.5 text-[#F87171]" aria-hidden="true" />
                <span className="font-medium text-[#F1F5F9]">Blocked</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-4 h-2 bg-[#60A5FA]/25 border border-[#60A5FA]/60 rounded-xs" aria-hidden="true" />
                <span className="font-medium text-[#F1F5F9]">Active Draft Route</span>
              </span>
            </div>
            <span>Shelter circles show evacuee count</span>
          </div>

          {/* Docked Selection Inspector */}
          {(selectedSegment || selectedShelter) && (
            <div className="px-4 py-3 border-t border-[#1E2A40] bg-[#0B111D] flex flex-wrap items-center justify-between gap-3">
              {selectedSegment ? (
                <>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
                      <span className="font-semibold text-sm text-[#F8FAFC]">
                        {selectedSegment.segment.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className="font-semibold"
                        style={{ color: SAFETY_STYLES[selectedSegment.safety].text }}
                      >
                        {SAFETY_STYLES[selectedSegment.safety].label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data">
                        {selectedSegment.segment.travelMinutes} min transit
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-1">
                      Latest report: <strong className="text-[#F8FAFC]">{selectedSegment.latestReport.source}</strong>{' '}
                      ({formatAgeMinutes(selectedSegment.latestReport.ageMinutes)}) — {selectedSegment.latestReport.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {selectedSegment.safety === 'uncertain' && (
                      <button
                        type="button"
                        onClick={() => onRequestGroundCheck(selectedSegment.segment.id)}
                        disabled={activeCheckSegmentIds.has(selectedSegment.segment.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#B45309]/70 bg-[#241B0A] text-[#FDE68A] hover:bg-[#2F230D] disabled:opacity-55 transition-colors whitespace-nowrap"
                      >
                        <SearchCheck className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                        {activeCheckSegmentIds.has(selectedSegment.segment.id)
                          ? 'Ground check queued'
                          : 'Request ground check'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenReportModal(selectedSegment.segment.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3C59] bg-[#141D2F] text-[#F1F5F9] hover:bg-[#1A263D] transition-colors whitespace-nowrap"
                    >
                      Update report
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSegment(null)}
                      aria-label="Close inspector"
                      className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#172236]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : selectedShelter ? (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <MapPin className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-sm text-[#F8FAFC]">
                        {selectedShelter.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedShelter.sector}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data">
                        {selectedShelter.evacuees} evacuees
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-1">{selectedShelter.urgencyNote}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-xs font-mono-data text-[#F1F5F9]">
                      Needs: {selectedShelter.needs.water} Water · {selectedShelter.needs.medicalKits} Med Kits ·{' '}
                      {selectedShelter.needs.blankets} Blankets
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectShelter(null)}
                      aria-label="Close shelter inspector"
                      className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F1F5F9] hover:bg-[#172236]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
