import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CloudRain,
  OctagonX,
  Pause,
  Play,
  SearchCheck,
  Wrench,
} from 'lucide-react';
import { TIMELINE_EVENTS } from '../data/eastbankSeed';
import { TimelineEvent } from '../types/logistics';

interface TimelineControlPanelProps {
  currentIndex: number;
  isPlaying: boolean;
  onScrub: (index: number) => void;
  onTogglePlay: () => void;
}

const EVENT_ICONS: Record<
  TimelineEvent['category'],
  React.FC<{ className?: string }>
> = {
  baseline: Clock,
  weather: CloudRain,
  infrastructure: OctagonX,
  fleet: Wrench,
  recon: SearchCheck,
};

function parseRiverStageFt(stage: string): number {
  const m = stage.match(/(\d+(?:\.\d+)?)\s*ft/i);
  return m ? parseFloat(m[1]) : 14.8;
}

export const TimelineControlPanel: React.FC<TimelineControlPanelProps> = ({
  currentIndex,
  isPlaying,
  onScrub,
  onTogglePlay,
}) => {
  const [expanded, setExpanded] = useState<boolean>(false);
  const activeEvent = TIMELINE_EVENTS[currentIndex] ?? TIMELINE_EVENTS[0];
  const maxIndex = TIMELINE_EVENTS.length - 1;

  // River stage polyline coordinates from actual TIMELINE_EVENTS
  const stagePoints = TIMELINE_EVENTS.map((evt, idx) => {
    const ft = parseRiverStageFt(evt.riverStage);
    const x = 14 + idx * 36;
    const y = 24 - ((ft - 14.5) / 2.2) * 18;
    return { x, y, ft, idx };
  });
  const sparkPath = stagePoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  return (
    <section
      aria-label="Expandable mission timeline control panel"
      className="bg-[#0B1323]/95 backdrop-blur-md border-t border-[#20304C] z-20 shrink-0"
    >
      {/* Compact Bottom Ribbon */}
      <div className="px-3 sm:px-5 py-2 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Scenario Event Timeline</span>
          </button>

          <span aria-hidden="true" className="text-[#33486B]">·</span>

          <span className="font-mono-tabular text-xs font-semibold text-[#F8FAFC] whitespace-nowrap">
            {activeEvent.timeLabel} · {activeEvent.title}
          </span>

          <span aria-hidden="true" className="hidden sm:inline text-[#33486B]">·</span>
          <span className="text-xs text-[#94A3B8] whitespace-nowrap">
            Event {currentIndex + 1} of {TIMELINE_EVENTS.length}
          </span>

          <span aria-hidden="true" className="hidden xl:inline text-[#33486B]">·</span>
          <span className="hidden xl:inline text-xs text-sky-300 font-mono-tabular truncate max-w-[260px]">
            {activeEvent.weatherNote.split('·')[0].trim()}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-[140px] sm:w-44">
            <label htmlFor="timeline-scrubber" className="sr-only">
              Scrub scenario timeline
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={maxIndex}
              step={1}
              value={currentIndex}
              onChange={(e) => onScrub(Number(e.target.value))}
              aria-valuetext={`${activeEvent.timeLabel}: ${activeEvent.title}`}
              className="w-full h-2 bg-[#1E2E4A] rounded-lg appearance-none cursor-pointer accent-sky-400"
            />
          </div>

          <button
            type="button"
            onClick={() => onScrub(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            aria-label="Previous timeline event"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#16233A] border border-[#33486B] rounded-lg hover:bg-[#1E2E4A] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Prev
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1220] bg-sky-400 rounded-lg hover:bg-sky-300 transition-colors whitespace-nowrap"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                Play
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onScrub(Math.min(maxIndex, currentIndex + 1))}
            disabled={currentIndex === maxIndex}
            aria-label="Next timeline event"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#16233A] border border-[#33486B] rounded-lg hover:bg-[#1E2E4A] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0F172A] border border-[#24324D] rounded-lg hover:bg-[#182640] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
          >
            {expanded ? 'Collapse' : 'Milestones'}
          </button>
        </div>
      </div>

      {/* Expandable Milestone Track & River Stage Sparkline */}
      {expanded && (
        <div className="border-t border-[#20304C] bg-[#091120]">
          <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#20304C]">
            {TIMELINE_EVENTS.map((evt) => {
              const Icon = EVENT_ICONS[evt.category];
              const isActive = evt.index === currentIndex;
              const isPast = evt.index < currentIndex;

              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => onScrub(evt.index)}
                  aria-current={isActive ? 'step' : undefined}
                  className={`text-left px-3.5 py-2.5 transition-colors flex items-center gap-2.5 min-h-[48px] ${
                    isActive
                      ? 'bg-[#172846] text-[#F8FAFC]'
                      : isPast
                        ? 'bg-[#0E182B] text-[#CBD5E1] hover:bg-[#152238]'
                        : 'bg-[#091120] text-[#94A3B8] hover:bg-[#152238]'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-sky-400'
                        : evt.category === 'infrastructure' || evt.category === 'fleet'
                          ? 'text-red-400'
                          : evt.category === 'weather'
                            ? 'text-amber-400'
                            : evt.category === 'recon'
                              ? 'text-emerald-400'
                              : 'text-[#94A3B8]'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="font-mono-tabular text-[11px] text-[#94A3B8] leading-tight">
                      {evt.timeLabel} · {evt.riverStage.split(' ')[0]} ft
                    </div>
                    <div className="text-xs font-semibold truncate text-[#F8FAFC] leading-tight mt-0.5">
                      {evt.shortLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="px-4 py-2 bg-[#0B1323] border-t border-[#20304C] flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
            <p className="text-[#CBD5E1] leading-relaxed">
              <span className="font-semibold text-[#F8FAFC]">{activeEvent.title}: </span>
              {activeEvent.summary}
            </p>

            {/* Real River Stage Sparkline across 14:20-15:20 */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">
                River Crest Track:
              </span>
              <svg
                width="172"
                height="28"
                viewBox="0 0 172 28"
                aria-label="River stage progression across timeline milestones"
                className="shrink-0"
              >
                <path
                  d={sparkPath}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {stagePoints.map((pt) => (
                  <circle
                    key={pt.idx}
                    cx={pt.x}
                    cy={pt.y}
                    r={pt.idx === currentIndex ? 4 : 2.5}
                    fill={pt.idx === currentIndex ? '#F59E0B' : '#38BDF8'}
                    stroke="#0B1323"
                    strokeWidth="1"
                  />
                ))}
              </svg>
              <span className="font-mono-tabular text-xs text-sky-300 whitespace-nowrap">
                {activeEvent.riverStage}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
