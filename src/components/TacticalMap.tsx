import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Layers,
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
    badgeBg: '#09182D',
    badgeBorder: '#10B981',
    text: '#6EE7B7',
    label: 'Confirmed',
  },
  uncertain: {
    stroke: '#F59E0B',
    badgeBg: '#19140B',
    badgeBorder: '#F59E0B',
    text: '#FCD34D',
    label: 'Uncertain',
  },
  blocked: {
    stroke: '#F43F5E',
    badgeBg: '#1F0D16',
    badgeBorder: '#F43F5E',
    text: '#FDA4AF',
    label: 'Blocked',
  },
};

const URGENCY_LABEL: Record<
  Shelter['urgency'],
  { text: string; color: string; bg: string; stroke: string }
> = {
  urgent: { text: 'Urgent', color: '#FDA4AF', bg: '#260E18', stroke: '#F43F5E' },
  high: { text: 'High', color: '#FCD34D', bg: '#241809', stroke: '#F59E0B' },
  moderate: { text: 'Moderate', color: '#7DD3FC', bg: '#0B1E36', stroke: '#38BDF8' },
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
    labels: true,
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
      className="cmd-panel rounded-xl overflow-hidden"
    >
      {/* Map Header Toolbar */}
      <div className="cmd-panel-header flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Eastbank Flood Operations Map
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Select any crossing, road, or shelter to inspect report source, age, and route safety.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Layer Toggles */}
          {!showTextAlternative && (
            <div className="hidden sm:flex items-center gap-1 mr-1">
              <Layers className="w-3.5 h-3.5 text-[#64748B] mr-0.5" aria-hidden="true" />
              {(
                [
                  { key: 'floodZones', label: 'Floodplain' },
                  { key: 'activeRoutes', label: 'Routes' },
                  { key: 'vehicles', label: 'Vehicles' },
                  { key: 'labels', label: 'Labels' },
                ] as const
              ).map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={layers[key]}
                  onClick={() => toggleLayer(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    layers[key]
                      ? 'bg-[#22D3EE]/15 border-[#22D3EE]/45 text-[#67E8F9]'
                      : 'bg-[#091224] border-[#1B2E52] text-[#94A3B8] hover:text-[#E2E8F0]'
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
              className="inline-flex items-center p-0.5 bg-[#081020] rounded-lg border border-[#1B2E52]"
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 1}
                aria-label="Zoom out map"
                className="p-1.5 rounded text-[#CBD5E1] hover:bg-[#132240] hover:text-[#22D3EE] disabled:opacity-35 transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-1.5 text-[11px] font-mono-tabular text-[#94A3B8]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 2.0}
                aria-label="Zoom in map"
                className="p-1.5 rounded text-[#CBD5E1] hover:bg-[#132240] hover:text-[#22D3EE] disabled:opacity-35 transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="Reset map view"
                  className="p-1.5 rounded text-[#22D3EE] hover:bg-[#132240] transition-colors"
                >
                  <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {/* Map / Route Table Switch */}
          <div className="inline-flex items-center p-0.5 bg-[#081020] rounded-lg border border-[#1B2E52]">
            <button
              type="button"
              onClick={() => setShowTextAlternative(false)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                !showTextAlternative
                  ? 'bg-[#152645] text-[#F8FAFC] border border-[#22D3EE]/35'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => setShowTextAlternative(true)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 ${
                showTextAlternative
                  ? 'bg-[#152645] text-[#F8FAFC] border border-[#22D3EE]/35'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              Route Table
            </button>
          </div>
        </div>
      </div>

      {showTextAlternative ? (
        <div className="p-4 overflow-x-auto bg-[#081020]">
          <p className="text-xs text-[#94A3B8] mb-3">
            Structured route and road-condition table for all Eastbank Flood crossings and access roads.
          </p>
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#1B2E52] text-[#94A3B8]">
                <th className="py-2 pr-3 font-semibold">Segment</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 pr-3 font-semibold">Report Source & Age</th>
                <th className="py-2 pr-3 font-semibold text-right">Drive Time</th>
                <th className="py-2 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#132240]">
              {Object.values(plan.evaluatedSegments).map((ev) => {
                const st = SAFETY_STYLES[ev.safety];
                return (
                  <tr key={ev.segment.id} className="hover:bg-[#0F1B33] transition-colors">
                    <td className="py-2.5 pr-3 font-medium text-[#F8FAFC]">
                      {ev.segment.name}
                      {activeRouteSegments.has(ev.segment.id) && (
                        <span className="ml-2 text-xs font-normal text-[#22D3EE]">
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
                        className="text-[#22D3EE] hover:underline font-medium whitespace-nowrap"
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
        <div className="bg-[#060D1C]">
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
                Operations map showing Central Relief Depot on the Westbank, Eastbank River channel, North Span Bridge, South Mill Bridge, Eastbank Causeway Road, two relief vehicles, and three emergency shelters.
              </desc>

              <defs>
                <pattern id="map-grid-dark" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path
                    d="M 40 0 L 0 0 0 40"
                    fill="none"
                    stroke="#11213D"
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
                    stroke="#22D3EE"
                    strokeWidth="1.1"
                    strokeOpacity="0.22"
                  />
                </pattern>
                <linearGradient id="river-grad-dark" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0D3B5E" />
                  <stop offset="50%" stopColor="#0A2B4B" />
                  <stop offset="100%" stopColor="#0D3859" />
                </linearGradient>
                <radialGradient id="depot-glow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Deep Navy Cartographic Base */}
              <rect width="840" height="520" fill="#060D1C" />
              <rect width="840" height="520" fill="url(#map-grid-dark)" />

              {/* Subtle Topographic Elevation Contours */}
              <path
                d="M 20 140 Q 160 155 180 265 Q 165 375 30 410"
                fill="none"
                stroke="#15284A"
                strokeWidth="1.5"
              />
              <path
                d="M 620 180 Q 675 260 630 340 Q 750 385 830 330"
                fill="#09152B"
                stroke="#182D54"
                strokeWidth="1.3"
              />

              {/* Floodplain Overflow Margin along Eastbank River */}
              {layers.floodZones && (
                <g>
                  <path
                    d="M 358 0 C 378 120, 344 210, 360 315 C 376 410, 350 470, 362 520 L 456 520 C 446 465, 472 390, 454 300 C 436 205, 472 115, 452 0 Z"
                    fill="#0A203B"
                    fillOpacity="0.72"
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
                fill="url(#river-grad-dark)"
                stroke="#22D3EE"
                strokeOpacity="0.5"
                strokeWidth="1.5"
              />

              {/* River Flow Direction Arrows */}
              <g fill="none" stroke="#38BDF8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.72">
                <path d="M 405 44 L 405 66 M 400 60 L 405 67 L 410 60" />
                <path d="M 403 245 L 403 267 M 398 261 L 403 268 L 408 261" />
                <path d="M 406 446 L 406 468 M 401 462 L 406 469 L 411 462" />
              </g>

              {/* Region Headers */}
              <text x="34" y="32" fontSize="11" fontWeight="600" fill="#64748B" letterSpacing="0.06em">
                WESTBANK · HIGH GROUND
              </text>
              <text x="405" y="28" textAnchor="middle" fontSize="11" fontWeight="600" fill="#38BDF8">
                EASTBANK RIVER ({riverStage.split('(')[0].trim().toUpperCase()})
              </text>
              <text x="640" y="32" fontSize="11" fontWeight="600" fill="#64748B" letterSpacing="0.06em">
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
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
                  >
                    {/* Wide interactive hit target */}
                    <path d={d} fill="none" stroke="transparent" strokeWidth="26" />

                    {/* Bridge Deck Platform Underlay */}
                    {isBridge && (
                      <rect
                        x={344}
                        y={pts[0].y - 14}
                        width={126}
                        height={28}
                        rx={5}
                        fill="#0C1930"
                        stroke={isSelected ? '#22D3EE' : '#254270'}
                        strokeWidth={isSelected ? 2 : 1.2}
                      />
                    )}

                    {/* Active Route Glow Halo */}
                    {layers.activeRoutes && isOnActiveRoute && ev.safety !== 'blocked' && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth={13}
                        strokeOpacity={0.16}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Selected Halo */}
                    {isSelected && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth={12}
                        strokeOpacity={0.28}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {/* Base Road Casing */}
                    <path
                      d={d}
                      fill="none"
                      stroke="#09152B"
                      strokeWidth={isBridge ? 8.5 : 7.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Semantic Status Line */}
                    <path
                      d={d}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth={isBridge ? 4.4 : 3.6}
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

                    {/* Animated Cyan Flow Stream on Active Non-Blocked Route */}
                    {layers.activeRoutes && isOnActiveRoute && ev.safety === 'confirmed' && (
                      <path
                        d={d}
                        fill="none"
                        stroke="#67E8F9"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeDasharray="6 12"
                        className="animate-route-flow"
                      />
                    )}

                    {/* Blocked Crossbar */}
                    {ev.safety === 'blocked' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="12" fill="#280D18" stroke="#F43F5E" strokeWidth="2" />
                        <path
                          d="M -4.5 -4.5 L 4.5 4.5 M 4.5 -4.5 L -4.5 4.5"
                          stroke="#FDA4AF"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Uncertain Clock Badge */}
                    {ev.safety === 'uncertain' && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="11" fill="#241809" stroke="#F59E0B" strokeWidth="2" />
                        <path
                          d="M 0 -4.5 L 0 0 L 3.5 2"
                          fill="none"
                          stroke="#FCD34D"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                        />
                      </g>
                    )}

                    {/* Confirmed Check */}
                    {ev.safety === 'confirmed' && isBridge && (
                      <g transform={`translate(${mid.x}, ${mid.y})`}>
                        <circle r="10.5" fill="#08241C" stroke="#10B981" strokeWidth="1.8" />
                        <path
                          d="M -4 0 L -1 3 L 4.5 -3"
                          fill="none"
                          stroke="#6EE7B7"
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
                          rx={6}
                          fill={style.badgeBg}
                          stroke={isSelected ? '#22D3EE' : style.badgeBorder}
                          strokeOpacity={isSelected ? 1 : 0.65}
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
                    fill="#081021"
                    stroke="#38BDF8"
                    strokeWidth={2}
                  />
                );
              })}

              {/* Central Relief Depot Node */}
              <g transform={`translate(${DEPOT_SEED.x}, ${DEPOT_SEED.y})`}>
                <circle r="38" fill="url(#depot-glow)" />
                <rect
                  x={-22}
                  y={-22}
                  width={44}
                  height={44}
                  rx={9}
                  fill="#0D1D38"
                  stroke="#22D3EE"
                  strokeWidth={2}
                />
                <path
                  d="M -11 -2 L 0 -11 L 11 -2 L 11 10 L -11 10 Z"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <rect x="-5" y="2" width="10" height="8" fill="#22D3EE" fillOpacity="0.85" />
                {layers.labels && (
                  <>
                    <rect x="-78" y="28" width="156" height="36" rx={6} fill="#0A1428" stroke="#1E355E" />
                    <text x="0" y="43" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                      Central Relief Depot
                    </text>
                    <text x="0" y="57" textAnchor="middle" fontSize="10" fill="#94A3B8">
                      80 Water · 28 Med · 85 Blkt
                    </text>
                  </>
                )}
              </g>

              {/* Vehicle Staging Markers */}
              {layers.vehicles && (
                <>
                  <g transform="translate(22, 132)">
                    <rect
                      x="0"
                      y="0"
                      width="152"
                      height="38"
                      rx={6}
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#260E18' : '#0B1830'}
                      stroke={plan.vehicleStatuses?.v1?.operational === false ? '#F43F5E' : '#22D3EE'}
                      strokeOpacity={0.8}
                      strokeWidth={1.3}
                    />
                    <g transform="translate(10, 11)" fill="none" stroke="#22D3EE" strokeWidth="1.5">
                      <rect x="0" y="2" width="12" height="8" rx="1" />
                      <path d="M 12 4 L 16 4 L 18 7 L 18 10 L 12 10 Z" />
                      <circle cx="4" cy="12" r="1.6" fill="#22D3EE" />
                      <circle cx="15" cy="12" r="1.6" fill="#22D3EE" />
                    </g>
                    <text x="34" y="15" fontSize="11" fontWeight="700" fill="#F8FAFC">
                      {VEHICLES_SEED[0].callSign.split(' ')[0]} · Heavy Truck
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="10"
                      fill={plan.vehicleStatuses?.v1?.operational === false ? '#FDA4AF' : '#94A3B8'}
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
                      width="152"
                      height="38"
                      rx={6}
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#260E18' : '#0B1830'}
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#F43F5E' : '#14B8A6'}
                      strokeOpacity={0.85}
                      strokeWidth={1.3}
                    />
                    <g
                      transform="translate(10, 11)"
                      fill="none"
                      stroke={plan.vehicleStatuses?.v2?.operational === false ? '#F43F5E' : '#14B8A6'}
                      strokeWidth="1.5"
                    >
                      <path d="M 0 3 L 12 3 L 17 7 L 17 10 L 0 10 Z" />
                      <circle cx="4" cy="12" r="1.6" fill="currentColor" />
                      <circle cx="13" cy="12" r="1.6" fill="currentColor" />
                    </g>
                    <text
                      x="34"
                      y="15"
                      fontSize="11"
                      fontWeight="700"
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#FDA4AF' : '#F8FAFC'}
                    >
                      {VEHICLES_SEED[1].callSign.split(' ')[0]} · Sprinter Van
                    </text>
                    <text
                      x="34"
                      y="29"
                      fontSize="10"
                      fill={plan.vehicleStatuses?.v2?.operational === false ? '#FDA4AF' : '#94A3B8'}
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
                    className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#22D3EE]"
                  >
                    {isSelected && (
                      <circle r="25" fill="#22D3EE" fillOpacity="0.18" />
                    )}
                    <circle
                      r="17"
                      fill={u.bg}
                      stroke={isSelected ? '#22D3EE' : u.stroke}
                      strokeWidth={isSelected ? 2.5 : 2}
                    />
                    <path
                      d="M -7 -5 L 0 -11 L 7 -5"
                      fill="none"
                      stroke={u.color}
                      strokeWidth="1.6"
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
                    {layers.labels && (
                      <>
                        <rect
                          x="-78"
                          y="22"
                          width="156"
                          height="36"
                          rx={6}
                          fill="#0A1428"
                          stroke={isSelected ? '#22D3EE' : '#1E355E'}
                          strokeWidth={isSelected ? 1.8 : 1.1}
                        />
                        <text x="0" y="37" textAnchor="middle" fontSize="11" fontWeight="600" fill="#F8FAFC">
                          {shelter.name}
                        </text>
                        <text x="0" y="50" textAnchor="middle" fontSize="10" fontWeight="600" fill={u.color}>
                          {u.text} · {shelter.evacuees} evacuees
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {/* Scale Bar */}
              <g transform="translate(36, 478)">
                <line x1="0" y1="14" x2="64" y2="14" stroke="#64748B" strokeWidth="1.5" />
                <line x1="0" y1="10" x2="0" y2="18" stroke="#64748B" strokeWidth="1.5" />
                <line x1="64" y1="10" x2="64" y2="18" stroke="#64748B" strokeWidth="1.5" />
                <text x="32" y="8" textAnchor="middle" fontSize="10" fill="#94A3B8">
                  1 km
                </text>
              </g>
            </svg>
          </div>

          {/* Map Legend Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#091326] border-t border-[#1B2E52] text-xs text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block w-5 h-1 bg-[#10B981] rounded-xs" aria-hidden="true" />
                <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981]" aria-hidden="true" />
                <span className="font-medium text-[#E2E8F0]">Confirmed Open</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dashed border-[#F59E0B]"
                  aria-hidden="true"
                />
                <Clock className="w-3.5 h-3.5 text-[#FCD34D]" aria-hidden="true" />
                <span className="font-medium text-[#E2E8F0]">Stale / Uncertain</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block w-5 h-0 border-t-2 border-dotted border-[#F43F5E]"
                  aria-hidden="true"
                />
                <OctagonX className="w-3.5 h-3.5 text-[#FDA4AF]" aria-hidden="true" />
                <span className="font-medium text-[#E2E8F0]">Blocked</span>
              </span>
            </div>
            <span>Numbers inside shelter markers show evacuees</span>
          </div>

          {/* Non-obstructing Map Selection Inspector */}
          {(selectedSegment || selectedShelter) && (
            <div className="px-4 py-3 border-t border-[#1B2E52] bg-[#0B162B] flex flex-wrap items-center justify-between gap-3">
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
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-55 transition-colors whitespace-nowrap"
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#243D6B] bg-[#101E38] text-[#E2E8F0] hover:border-[#22D3EE]/50 hover:text-white transition-colors whitespace-nowrap"
                    >
                      Update report
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectSegment(null)}
                      aria-label="Close inspector"
                      className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#132240]"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </>
              ) : selectedShelter ? (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
                      <MapPin className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" aria-hidden="true" />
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
                    <p className="text-xs text-[#CBD5E1] mt-1">{selectedShelter.urgencyNote}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-xs font-mono-tabular text-[#E2E8F0]">
                      Needs: {selectedShelter.needs.water} Water · {selectedShelter.needs.medicalKits} Med Kits ·{' '}
                      {selectedShelter.needs.blankets} Blankets
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectShelter(null)}
                      aria-label="Close shelter inspector"
                      className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#132240]"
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
