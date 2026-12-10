import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Layers,
  MapPin,
  Maximize2,
  OctagonX,
  PanelRightOpen,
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
  highlightedLocationId?: string | null;
  onSelectSegment: (segmentId: string | null) => void;
  onSelectShelter: (shelterId: string | null) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onOpenReportModal: (segmentId: string) => void;
  activeCheckSegmentIds: Set<string>;
  drawerOpen?: boolean;
  alertCount?: number;
  onOpenDrawer?: () => void;
  stageMode?: boolean;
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

function parseRiverFeet(riverStage: string): number {
  const match = riverStage.match(/(\d+(?:\.\d+)?)\s*ft/i);
  return match ? parseFloat(match[1]) : 14.8;
}

const SAFETY_STYLES: Record<
  SegmentSafety,
  { stroke: string; badgeBg: string; badgeBorder: string; text: string; label: string }
> = {
  confirmed: {
    stroke: '#22C55E',
    badgeBg: '#0D261C',
    badgeBorder: '#22C55E',
    text: '#86EFAC',
    label: 'Confirmed',
  },
  uncertain: {
    stroke: '#F59E0B',
    badgeBg: '#2A1F0B',
    badgeBorder: '#F59E0B',
    text: '#FCD34D',
    label: 'Uncertain',
  },
  blocked: {
    stroke: '#EF4444',
    badgeBg: '#2C1116',
    badgeBorder: '#EF4444',
    text: '#FCA5A5',
    label: 'Blocked',
  },
};

const URGENCY_LABEL: Record<
  Shelter['urgency'],
  { text: string; color: string; bg: string; stroke: string }
> = {
  urgent: { text: 'Urgent', color: '#FCA5A5', bg: '#3B151B', stroke: '#EF4444' },
  high: { text: 'High', color: '#FCD34D', bg: '#33240B', stroke: '#F59E0B' },
  moderate: { text: 'Moderate', color: '#7DD3FC', bg: '#0E2942', stroke: '#38BDF8' },
};

export const TacticalMap: React.FC<TacticalMapProps> = ({
  plan,
  riverStage,
  selectedSegmentId,
  selectedShelterId,
  highlightedLocationId,
  onSelectSegment,
  onSelectShelter,
  onRequestGroundCheck,
  onOpenReportModal,
  activeCheckSegmentIds,
  drawerOpen = false,
  alertCount = 0,
  onOpenDrawer,
  stageMode = true,
}) => {
  const [showTextAlternative, setShowTextAlternative] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragOrigin = useRef<{ x: number; y: number } | null>(null);
  const [layers, setLayers] = useState({
    floodZones: true,
    activeRoutes: true,
    labels: true,
    vehicles: true,
  });

  const handleZoomIn = () => setZoom((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))));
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

  const riverFeet = parseRiverFeet(riverStage);
  const surgeRatio = Math.max(0, Math.min(1, (riverFeet - 14.5) / 2.5));

  return (
    <section
      id="map-section"
      aria-label="Live Eastbank Flood tactical map"
      className={
        stageMode
          ? 'relative w-full h-full flex flex-col bg-[#070D19]'
          : 'bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm'
      }
    >
      {/* Floating / Docked Layer & View Controls */}
      <div
        className={
          stageMode
            ? 'flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-[#0B1424]/88 backdrop-blur-md border-b border-[#20304C] z-10'
            : 'flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-[#24324D] bg-[#0F172A]'
        }
      >
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#F8FAFC]">
            <Layers className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>Map Layers:</span>
          </span>
          {(
            [
              { key: 'floodZones', label: 'Flood Zones' },
              { key: 'activeRoutes', label: 'Active Routes' },
              { key: 'labels', label: 'Crossings' },
              { key: 'vehicles', label: 'Vehicles' },
            ] as const
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-pressed={layers[key]}
              onClick={() => toggleLayer(key)}
              className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                layers[key]
                  ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                  : 'bg-[#0F172A] border-[#24324D] text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!showTextAlternative && (
            <div
              role="group"
              aria-label="Map zoom and reset controls"
              className="inline-flex items-center p-0.5 bg-[#070D19] rounded-lg border border-[#24324D]"
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out map"
                title="Zoom out"
                className="p-1.5 rounded-md text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#182640] disabled:opacity-40 transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-1.5 text-[11px] font-mono-tabular text-[#94A3B8]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 2.2}
                aria-label="Zoom in map"
                title="Zoom in"
                className="p-1.5 rounded-md text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#182640] disabled:opacity-40 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset map view"
                  title="Reset view"
                  className="p-1.5 rounded-md text-sky-300 hover:text-sky-200 hover:bg-[#182640] transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          <div className="inline-flex items-center p-0.5 bg-[#070D19] rounded-lg border border-[#24324D]">
            <button
              type="button"
              onClick={() => setShowTextAlternative(false)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                !showTextAlternative
                  ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Tactical Map
            </button>
            <button
              type="button"
              onClick={() => setShowTextAlternative(true)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                showTextAlternative
                  ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Route Table
            </button>
          </div>

          {!drawerOpen && onOpenDrawer && (
            <button
              type="button"
              onClick={onOpenDrawer}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-500/45 rounded-lg hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
            >
              <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Alerts & Drafts ({alertCount})</span>
            </button>
          )}
        </div>
      </div>

      {showTextAlternative ? (
        <div className="p-4 overflow-x-auto bg-[#0B1424] flex-1">
          <p className="text-xs text-[#94A3B8] mb-3">
            Structured text alternative for all Eastbank Flood road segments, bridges, and active vehicle routes.
          </p>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24324D] text-[#94A3B8]">
                <th className="py-2 pr-3 font-medium">Segment</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 pr-3 font-medium">Report Source & Age</th>
                <th className="py-2 pr-3 font-medium text-right">Drive Time</th>
                <th className="py-2 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2B45]">
              {Object.values(plan.evaluatedSegments).map((ev) => {
                const st = SAFETY_STYLES[ev.safety];
                return (
                  <tr key={ev.segment.id} className="hover:bg-[#162238] transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-[#F8FAFC]">
                      {ev.segment.name}
                      {activeRouteSegments.has(ev.segment.id) && (
                        <span className="ml-2 text-xs font-normal text-sky-400">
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
                      <span className="font-mono-tabular">
                        {formatAgeMinutes(ev.latestReport.ageMinutes)}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono-tabular text-[#F8FAFC]">
                      {ev.segment.travelMinutes} min
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectSegment(ev.segment.id)}
                        className="text-sky-400 hover:underline font-medium whitespace-nowrap"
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
        <div className="relative flex-1 flex flex-col justify-between bg-[#070D19] overflow-hidden min-h-0">
          <div
            onPointerDown={(e) => {
              if (zoom <= 1) return;
              dragOrigin.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            }}
            onPointerMove={(e) => {
              if (!dragOrigin.current || zoom <= 1) return;
              setPan({
                x: Math.max(-240, Math.min(240, e.clientX - dragOrigin.current.x)),
                y: Math.max(-160, Math.min(160, e.clientY - dragOrigin.current.y)),
              });
            }}
            onPointerUp={() => {
              dragOrigin.current = null;
            }}
            onPointerLeave={() => {
              dragOrigin.current = null;
            }}
            className={`relative flex-1 min-h-0 flex items-center justify-center p-1 sm:p-2 overflow-hidden ${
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
              className="w-full h-full object-contain block select-none transition-transform duration-150 ease-out"
            >
              <title id="map-svg-title">Eastbank Flood Tactical Operations Map</title>
              <desc id="map-svg-desc">
                Dark tactical map showing Central Relief Depot on the Westbank, Eastbank River flood channel running north to south, North Span Bridge, South Mill Bridge, Eastbank Causeway Road, two vehicles, and three emergency shelters.
              </desc>

              <defs>
                <pattern id="map-grid-dark" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="#132036"
                    strokeWidth="0.9"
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
                    stroke="#38BDF8"
                    strokeWidth="1.2"
                    strokeOpacity="0.28"
                  />
                </pattern>
                <radialGradient id="flood-surge-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#0EA5E9" stopOpacity={0.34 + surgeRatio * 0.25} />
                  <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Terrain Base */}
              <rect width="840" height="520" fill="#091120" rx="10" />
              <rect width="840" height="520" fill="url(#map-grid-dark)" rx="10" />

              {/* Subtle Topographic Contours */}
              <path
                d="M 20 140 Q 160 155 180 265 Q 165 375 30 410"
                fill="none"
                stroke="#182742"
                strokeWidth="1.5"
              />
              <path
                d="M 620 180 Q 675 260 630 340 Q 750 385 830 330"
                fill="#0D182C"
                stroke="#1B2B47"
                strokeWidth="1.2"
              />

              {/* Pulsing Floodplain Zones (toggled by Flood Zones layer) */}
              {layers.floodZones && (
                <g>
                  <ellipse
                    cx="405"
                    cy="132"
                    rx={62 + surgeRatio * 18}
                    ry={54 + surgeRatio * 12}
                    fill="url(#flood-surge-glow)"
                    className="animate-flood-breathe"
                  />
                  <ellipse
                    cx="405"
                    cy="392"
                    rx={58 + surgeRatio * 18}
                    ry={56 + surgeRatio * 12}
                    fill="url(#flood-surge-glow)"
                    className="animate-flood-breathe"
                  />
                  <ellipse
                    cx="575"
                    cy="275"
                    rx={55 + surgeRatio * 20}
                    ry={45 + surgeRatio * 10}
                    fill="url(#flood-surge-glow)"
                    className="animate-flood-breathe"
                  />
                  <path
                    d="M 358 0 C 378 120, 344 210, 360 315 C 376 410, 350 470, 362 520 L 456 520 C 446 465, 472 390, 454 300 C 436 205, 472 115, 452 0 Z"
                    fill="#0E253D"
                    fillOpacity={0.78 + surgeRatio * 0.18}
                  />
                  <path
                    d="M 358 0 C 378 120, 344 210, 360 315 C 376 410, 350 470, 362 520 L 456 520 C 446 465, 472 390, 454 300 C 436 205, 472 115, 452 0 Z"
                    fill="url(#flood-hatch-dark)"
                  />
                </g>
              )}

              {/* Main Eastbank River Channel */}
              <path
                d="M 378 0 C 396 125, 364 215, 378 315 C 394 405, 372 470, 382 520 L 434 520 C 424 468, 448 395, 432 305 C 416 210, 446 120, 430 0 Z"
                fill="#0C3556"
                stroke="#0EA5E9"
                strokeWidth="1.5"
                strokeOpacity="0.65"
              />

              {/* River Flow Direction Arrows */}
              <g fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.8">
                <path d="M 405 42 L 405 64 M 400 58 L 405 65 L 410 58" />
                <path d="M 403 245 L 403 267 M 398 261 L 403 268 L 408 261" />
                <path d="M 406 446 L 406 468 M 401 462 L 406 469 L 411 462" />
              </g>

              {/* Region Headers */}
              <text x="34" y="34" fontSize="11" fontWeight="600" fill="#94A3B8" letterSpacing="0.06em">
                WESTBANK · HIGH GROUND
              </text>
              <text x="405" y="28" textAnchor="middle" fontSize="11" fontWeight="600" fill="#7DD3FC">
                EASTBANK RIVER ({riverStage.split('(')[0].trim().toUpperCase()})
              </text>
              <text x="645" y="34" fontSize="11" fontWeight="600" fill="#94A3B8" letterSpacing="0.06em">
                EASTBANK FLOOD ZONE
              </text>

              {/* Road & Bridge Segments */}
              {Object.values(plan.evaluatedSegments).map((ev) => {
                const pts = getPolylinePoints(ev);
                const d = pointsToSvgPath(pts);
                const mid = getMidpoint(pts);
                const isSelected = selectedSegmentId === ev.segment.id;
                const isHighlighted = highlightedLocationId === ev.segment.id;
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
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
                  >
                    {/* Wide hit target */}
                    <path d={d} fill="none" stroke="transparent" strokeWidth="26" />

                    {/* Bridge Deck Platform Underlay */}
                    {isBridge && (
                      <rect
                        x={344}
                        y={pts[0].y - 14}
                        width={126}
                        height={28}
                        rx={4}
                        fill="#182640"
                        stroke={isSelected ? '#38BDF8' : '#33486B'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      />
                    )}

                    {/* Active Route Highlight Halo */}
                    {layers.activeRoutes && isOnActiveRoute && ev.safety !== 'blocked' && (
                      <path
                        d={d}
                        fill="none"
                        stroke={isD1 ? '#38BDF8' : '#22D3EE'}
                        strokeWidth={13}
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
                        stroke="#38BDF8"
                        strokeWidth={11}
                        strokeOpacity={0.35}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Base Road Casing */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#0A1220"
                      strokeWidth={isBridge ? 8 : 7}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Semantic Status Line */}
                    <path
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={isBridge ? 4.5 : 3.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={
                        ev.safety === 'uncertain'
                          ? '9 6'
                          : ev.safety === 'blocked'
                            ? '3 7'
                            : undefined
                      }
                    />

                    {/* Animated Flowing Route Pulse Overlay */}
                    {layers.activeRoutes && isOnActiveRoute && ev.safety !== 'blocked' && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#E0F2FE"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        strokeDasharray="6 12"
                        strokeOpacity={0.85}
                        className="animate-route-flow"
                      />
                    )}

                    {/* Alert Highlight Beacon Ring */}
                    {isHighlighted && (
                      <circle
                        cx={mid.x}
                        cy={mid.y}
                        r={22}
                        fill="none"
                        stroke={ev.safety === 'blocked' ? '#EF4444' : '#F59E0B'}
                        strokeWidth={2.5}
                        className="animate-map-beacon"
                      />
                    )}

                    {/* Blocked Crossbar */}
                    {ev.safety === 'blocked' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="13" fill="#2C1116" stroke="#EF4444" strokeWidth="2" />
                        <path
                          d="M -5 -5 L 5 5 M 5 -5 L -5 5"
                          stroke="#FCA5A5"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Uncertain Clock Badge */}
                    {ev.safety === 'uncertain' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="12" fill="#2A1F0B" stroke="#F59E0B" strokeWidth="2" />
                        <path
                          d="M 0 -5 L 0 0 L 4 2"
                          fill="none"
                          stroke="#FCD34D"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Confirmed Check */}
                    {ev.safety === 'confirmed' && isBridge && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="11" fill="#0D261C" stroke="#22C55E" strokeWidth="1.8" />
                        <path
                          d="M -4 0 L -1 3 L 5 -3"
                          fill="none"
                          stroke="#86EFAC"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}

                    {/* Bridge & Causeway Callout Labels */}
                    {layers.labels && (isBridge || ev.segment.id === 'road-causeway') && (
                      <g
                        transform={`translate(${mid.x + (ev.segment.labelOffset?.dx ?? 0)}, ${
                          mid.y + (ev.segment.labelOffset?.dy ?? 0)
                        })`}
                      >
                        <rect
                          x={ev.segment.id === 'road-causeway' ? 0 : -86}
                          y={-19}
                          width={ev.segment.id === 'road-causeway' ? 148 : 172}
                          height={36}
                          rx={5}
                          fill={style.badgeBg}
                          stroke={isSelected ? '#38BDF8' : style.badgeBorder}
                          strokeWidth={isSelected ? 1.8 : 1.1}
                        />
                        <text
                          x={ev.segment.id === 'road-causeway' ? 74 : 0}
                          y={-4}
                          textAnchor="middle"
                          fontSize="11.5"
                          fontWeight="600"
                          fill="#F8FAFC"
                        >
                          {ev.segment.name}
                        </text>
                        <text
                          x={ev.segment.id === 'road-causeway' ? 74 : 0}
                          y={11}
                          textAnchor="middle"
                          fontSize="10.5"
                          fontWeight="600"
                          fill={style.text}
                        >
                          {style.label} · {formatAgeMinutes(ev.latestReport.ageMinutes)}
                        </text>
                      </g>
                    )}

                    {/* Connector Road Labels */}
                    {layers.labels && ev.segment.id === 'road-west-north' && (
                      <text x={mid.x - 10} y={mid.y - 12} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#94A3B8">
                        Westbank Hwy
                      </text>
                    )}
                    {layers.labels && ev.segment.id === 'road-west-south' && (
                      <text x={mid.x - 10} y={mid.y + 18} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#94A3B8">
                        Westbank Mill Rd
                      </text>
                    )}
                    {layers.labels && ev.segment.id === 'road-east-north' && (
                      <text x={mid.x + 2} y={mid.y - 12} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#94A3B8">
                        St. Jude Rd
                      </text>
                    )}
                    {layers.labels && ev.segment.id === 'road-east-south' && (
                      <text x={mid.x + 2} y={mid.y + 18} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#94A3B8">
                        Riverside Ave
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Junction Nodes */}
              {(['west-north', 'west-south', 'east-north', 'east-south'] as const).map((nid) => {
                const node = MAP_NODES[nid];
                return (
                  <circle
                    key={nid}
                    cx={node.x}
                    cy={node.y}
                    r={5}
                    fill="#0F172A"
                    stroke="#94A3B8"
                    strokeWidth={2}
                  />
                );
              })}

              {/* Central Relief Depot Node with Distinct Warehouse Icon */}
              <g transform={`translate(${DEPOT_SEED.x}, ${DEPOT_SEED.y})`}>
                <rect
                  x={-22}
                  y={-22}
                  width={44}
                  height={44}
                  rx={8}
                  fill="#0284C7"
                  stroke="#E0F2FE"
                  strokeWidth={2}
                />
                {/* Warehouse Roof + Crate Vector Icon */}
                <path
                  d="M -11 -2 L 0 -11 L 11 -2 L 11 10 L -11 10 Z"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <rect x="-5" y="2" width="10" height="8" fill="#E0F2FE" fillOpacity="0.9" />
                <rect x="-78" y="28" width="156" height="36" rx={5} fill="#111B2E" stroke="#33486B" />
                <text x="0" y="43" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                  Central Relief Depot
                </text>
                <text x="0" y="57" textAnchor="middle" fontSize="10" fill="#94A3B8">
                  80 Water · 28 Med · 85 Blkt
                </text>
              </g>

              {/* Vehicle Staging Markers with Distinct Truck & Van SVG Icons */}
              {layers.vehicles && (
                <>
                  <g transform="translate(22, 132)">
                    <rect
                      x="0"
                      y="0"
                      width="148"
                      height="38"
                      rx={6}
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#2C1116' : '#111B2E'}
                      stroke={plan.vehicleStatuses?.v1?.operational === false ? '#EF4444' : '#38BDF8'}
                      strokeWidth={1.5}
                    />
                    {/* Heavy Truck SVG Icon */}
                    <g transform="translate(10, 11)" fill="none" stroke="#7DD3FC" strokeWidth="1.5">
                      <rect x="0" y="2" width="12" height="8" rx="1" />
                      <path d="M 12 4 L 16 4 L 18 7 L 18 10 L 12 10 Z" />
                      <circle cx="4" cy="12" r="1.7" fill="#7DD3FC" />
                      <circle cx="15" cy="12" r="1.7" fill="#7DD3FC" />
                    </g>
                    <text x="34" y="15" fontSize="11" fontWeight="700" fill="#7DD3FC">
                      {VEHICLES_SEED[0].callSign.split(' ')[0]} · Heavy Truck
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="10"
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#FCA5A5' : '#CBD5E1'}
                    >
                      {plan.vehicleStatuses?.v1?.operational === false
                        ? 'Breakdown · Offline'
                        : d1?.routeSafety === 'blocked'
                          ? 'Held (route blocked)'
                          : `Draft → St. Jude (${d1?.etaMinutes}m)`}
                    </text>
                  </g>

                  <g transform="translate(22, 354)">
                    <rect
                      x="0"
                      y="0"
                      width="148"
                      height="38"
                      rx={6}
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#2C1116' : '#111B2E'}
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#EF4444' : '#22D3EE'}
                      strokeWidth={1.5}
                    />
                    {/* Sprinter Van SVG Icon */}
                    <g
                      transform="translate(10, 11)"
                      fill="none"
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#FCA5A5' : '#67E8F9'}
                      strokeWidth="1.5"
                    >
                      <path d="M 0 3 L 12 3 L 17 7 L 17 10 L 0 10 Z" />
                      <circle cx="4" cy="12" r="1.7" fill="currentColor" />
                      <circle cx="13" cy="12" r="1.7" fill="currentColor" />
                    </g>
                    <text
                      x="34"
                      y="15"
                      fontSize="11"
                      fontWeight="700"
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#FCA5A5' : '#67E8F9'}
                    >
                      {VEHICLES_SEED[1].callSign.split(' ')[0]} · Sprinter Van
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="10"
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

              {/* Three Shelters with Distinct Shelter + Medical Roof Glyph */}
              {SHELTERS_SEED.map((shelter) => {
                const u = URGENCY_LABEL[shelter.urgency];
                const isSelected = selectedShelterId === shelter.id;
                const isHighlighted = highlightedLocationId === shelter.id;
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
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
                  >
                    {isHighlighted && (
                      <circle
                        r="26"
                        fill="none"
                        stroke={u.stroke}
                        strokeWidth={2.5}
                        className="animate-map-beacon"
                      />
                    )}
                    {isSelected && (
                      <circle r="24" fill="#38BDF8" fillOpacity="0.22" />
                    )}
                    <circle
                      r="17"
                      fill={u.bg}
                      stroke={isSelected ? '#38BDF8' : u.stroke}
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    {/* Shelter Roof + Count */}
                    <path
                      d="M -7 -5 L 0 -11 L 7 -5"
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
                      fontSize="10.5"
                      fontWeight="700"
                      fill={u.color}
                    >
                      {shelter.evacuees}
                    </text>

                    {/* Shelter Label Card */}
                    <rect
                      x="-78"
                      y="22"
                      width="156"
                      height="36"
                      rx={5}
                      fill="#111B2E"
                      stroke={isSelected ? '#38BDF8' : '#33486B'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text x="0" y="37" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                      {shelter.name}
                    </text>
                    <text x="0" y="50" textAnchor="middle" fontSize="10" fontWeight="600" fill={u.color}>
                      {u.text} · {shelter.evacuees} evacuees
                    </text>
                  </g>
                );
              })}

              {/* Scale Bar */}
              <g transform="translate(36, 478)">
                <line x1="0" y1="14" x2="64" y2="14" stroke="#94A3B8" strokeWidth="1.5" />
                <line x1="0" y1="10" x2="0" y2="18" stroke="#94A3B8" strokeWidth="1.5" />
                <line x1="64" y1="10" x2="64" y2="18" stroke="#94A3B8" strokeWidth="1.5" />
                <text x="32" y="8" textAnchor="middle" fontSize="10" fill="#94A3B8">
                  1 km
                </text>
              </g>
            </svg>
          </div>

          {/* Compact Interactive Inspector Overlay (does not shrink map height on desktop) */}
          {(selectedSegment || selectedShelter) && (
            <div className="mx-3 mb-2 lg:mx-0 lg:mb-0 lg:absolute lg:bottom-11 lg:left-3 lg:max-w-xl z-20 px-3.5 py-2 rounded-xl border border-[#2C4166] bg-[#0F1B30]/94 backdrop-blur-md flex flex-wrap items-center justify-between gap-2.5 shadow-2xl">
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
                      <span className="font-mono-tabular">
                        {selectedSegment.segment.travelMinutes} min transit
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-60 transition-colors whitespace-nowrap"
                      >
                        <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {activeCheckSegmentIds.has(selectedSegment.segment.id)
                          ? 'Ground check queued'
                          : 'Request ground check'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenReportModal(selectedSegment.segment.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#33486B] bg-[#182640] text-[#F8FAFC] hover:bg-[#1E2E4A] transition-colors whitespace-nowrap"
                    >
                      Update report
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSegment(null)}
                      aria-label="Close inspector"
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E2E4A]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : selectedShelter ? (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                      <span className="font-semibold text-sm text-[#F8FAFC]">
                        {selectedShelter.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedShelter.sector}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">
                        {selectedShelter.evacuees} evacuees
                      </span>
                    </div>
                    <p className="text-xs text-[#CBD5E1] mt-0.5">{selectedShelter.urgencyNote}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-xs font-mono-tabular text-[#F8FAFC]">
                      Needs: {selectedShelter.needs.water}W · {selectedShelter.needs.medicalKits}M ·{' '}
                      {selectedShelter.needs.blankets}B
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectShelter(null)}
                      aria-label="Close shelter inspector"
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#1E2E4A]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* Map Legend & Attribution Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 bg-[#0B1424]/95 border-t border-[#20304C] text-xs text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 h-1 bg-emerald-500 rounded-xs" aria-hidden="true" />
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                <span className="font-medium text-[#F8FAFC]">Confirmed Open</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dashed border-amber-400"
                  aria-hidden="true"
                />
                <Clock className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="font-medium text-[#F8FAFC]">Stale / Uncertain</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dotted border-red-400"
                  aria-hidden="true"
                />
                <OctagonX className="w-3.5 h-3.5 text-red-400" aria-hidden="true" />
                <span className="font-medium text-[#F8FAFC]">Blocked</span>
              </span>
            </div>
            <span className="text-[11px] text-[#94A3B8]">
              Eastbank Basin Simulation Grid · Schematic vector relief map · Numbers inside shelters show evacuees
            </span>
          </div>
        </div>
      )}
    </section>
  );
};
