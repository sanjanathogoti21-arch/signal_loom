import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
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

function parseRiverFeet(stage: string): number {
  const match = stage.match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : 14.8;
}

export const TimelineControlPanel: React.FC<TimelineControlPanelProps> = ({
  currentIndex,
  isPlaying,
  onScrub,
  onTogglePlay,
}) => {
  const activeEvent = TIMELINE_EVENTS[currentIndex] ?? TIMELINE_EVENTS[0];
  const maxIndex = TIMELINE_EVENTS.length - 1;

  // River stage sparkline points derived strictly from TIMELINE_EVENTS
  const feetValues = TIMELINE_EVENTS.map((e) => parseRiverFeet(e.riverStage));
  const minFeet = 14.5;
  const maxFeet = 16.6;
  const sparkPoints = feetValues.map((ft, idx) => {
    const x = 10 + (idx / maxIndex) * 100;
    const y = 24 - ((ft - minFeet) / (maxFeet - minFeet)) * 18;
    return { x, y, ft, idx };
  });
  const sparkPath = sparkPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <section
      aria-label="Scenario timeline control panel"
      className="cmd-panel rounded-xl overflow-hidden"
    >
      <div className="cmd-panel-header px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h2 className="font-display text-sm font-semibold text-[#F8FAFC] whitespace-nowrap">
            Scenario Timeline
          </h2>
          <span aria-hidden="true" className="text-[#334E7D]">·</span>
          <span className="font-mono-tabular text-xs font-semibold text-[#22D3EE] whitespace-nowrap">
            {activeEvent.timeLabel} · {activeEvent.title}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#334E7D]">·</span>
          <span className="text-xs text-[#94A3B8] whitespace-nowrap">
            Step {currentIndex + 1} of {TIMELINE_EVENTS.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* River Crest Mini Sparkline from real TIMELINE_EVENTS */}
          <div
            className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#081020] border border-[#1B2E52]"
            title="River crest progression across timeline events"
          >
            <span className="text-[11px] text-[#94A3B8] whitespace-nowrap">River Crest</span>
            <svg width="72" height="22" viewBox="0 0 120 28" aria-hidden="true">
              <path
                d={sparkPath}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity="0.45"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {sparkPoints.map((p) => (
                <circle
                  key={p.idx}
                  cx={p.x}
                  cy={p.y}
                  r={p.idx === currentIndex ? 3.8 : 2.2}
                  fill={p.idx === currentIndex ? '#22D3EE' : '#38BDF8'}
                />
              ))}
            </svg>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#67E8F9] whitespace-nowrap">
              {feetValues[currentIndex].toFixed(1)} ft
            </span>
          </div>

          <div className="flex items-center gap-2 min-w-[120px] sm:w-32">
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
              className="w-full h-1.5 bg-[#1B2E52] rounded-lg appearance-none cursor-pointer accent-[#22D3EE]"
            />
          </div>

          <button
            type="button"
            onClick={() => onScrub(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            aria-label="Previous timeline event"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0B152A] border border-[#1E355E] rounded-md hover:border-[#22D3EE]/50 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Prev
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#04121E] bg-[#22D3EE] rounded-md hover:bg-[#67E8F9] transition-colors whitespace-nowrap"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0B152A] border border-[#1E355E] rounded-md hover:border-[#22D3EE]/50 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Milestone Stepper */}
      <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#1B2E52]">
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
              className={`text-left px-3 py-2.5 transition-colors flex items-center gap-2 min-h-[44px] ${
                isActive
                  ? 'bg-[#22D3EE]/12 text-[#F8FAFC]'
                  : isPast
                    ? 'bg-[#0A1324] text-[#CBD5E1] hover:bg-[#101D36]'
                    : 'bg-[#070E1D] text-[#94A3B8] hover:bg-[#0E1930]'
              }`}
            >
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive
                    ? 'text-[#22D3EE]'
                    : evt.category === 'infrastructure' || evt.category === 'fleet'
                      ? 'text-rose-400'
                      : evt.category === 'weather'
                        ? 'text-amber-400'
                        : evt.category === 'recon'
                          ? 'text-emerald-400'
                          : 'text-[#64748B]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-mono-tabular text-[11px] text-[#94A3B8] leading-tight">
                  {evt.timeLabel}
                </div>
                <div className="text-xs font-semibold truncate text-[#F8FAFC] leading-tight mt-0.5">
                  {evt.shortLabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Event Summary & Weather Note */}
      <div className="px-4 py-2.5 bg-[#091224] border-t border-[#1B2E52] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <p className="text-[#CBD5E1] leading-relaxed">
          <span className="font-semibold text-[#F8FAFC]">{activeEvent.title}: </span>
          {activeEvent.summary}
        </p>
        <span className="font-mono-tabular text-xs text-[#94A3B8] sm:whitespace-nowrap sm:shrink-0">
          {activeEvent.weatherNote}
        </span>
      </div>
    </section>
  );
};
