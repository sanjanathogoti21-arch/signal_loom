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

export const TimelineControlPanel: React.FC<TimelineControlPanelProps> = ({
  currentIndex,
  isPlaying,
  onScrub,
  onTogglePlay,
}) => {
  const activeEvent = TIMELINE_EVENTS[currentIndex] ?? TIMELINE_EVENTS[0];
  const maxIndex = TIMELINE_EVENTS.length - 1;

  return (
    <section
      aria-label="Scenario timeline control panel"
      className="bg-[#0F1624] border-t border-[#1E2A40]"
    >
      <div className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 border-b border-[#1E2A40] bg-[#131C2E]">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
          <h2 className="font-display text-xs font-semibold text-[#F8FAFC] tracking-tight whitespace-nowrap">
            Scenario Timeline
          </h2>
          <span aria-hidden="true" className="text-[#334155]">·</span>
          <span className="font-mono-data text-xs font-semibold text-[#60A5FA] whitespace-nowrap">
            {activeEvent.timeLabel} · {activeEvent.title}
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#334155]">·</span>
          <span className="text-xs text-[#94A3B8] font-mono-data whitespace-nowrap">
            Event {currentIndex + 1} / {TIMELINE_EVENTS.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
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
              className="dispatch-range w-full cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => onScrub(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
            aria-label="Previous timeline event"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0B111D] border border-[#2B3C59] rounded-md hover:bg-[#172236] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Prev
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-[#3B82F6] transition-colors whitespace-nowrap"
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
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0B111D] border border-[#2B3C59] rounded-md hover:bg-[#172236] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Milestone Log Steps */}
      <div className="grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#1E2A40]">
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
              className={`relative text-left px-3 py-2.5 transition-colors flex items-center gap-2 min-h-[46px] ${
                isActive
                  ? 'bg-[#162744] text-[#F8FAFC]'
                  : isPast
                    ? 'bg-[#0F1624] text-[#CBD5E1] hover:bg-[#141E32]'
                    : 'bg-[#0B111D] text-[#94A3B8] hover:bg-[#131C2E]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-0.5 bg-[#60A5FA]"
                />
              )}
              <Icon
                className={`w-3.5 h-3.5 shrink-0 ${
                  isActive
                    ? 'text-[#60A5FA]'
                    : evt.category === 'infrastructure' || evt.category === 'fleet'
                      ? 'text-[#F87171]'
                      : evt.category === 'weather'
                        ? 'text-[#FBBF24]'
                        : evt.category === 'recon'
                          ? 'text-[#34D399]'
                          : 'text-[#94A3B8]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="font-mono-data text-[11px] text-[#94A3B8] leading-tight">
                  {evt.timeLabel}
                </div>
                <div className="text-xs font-semibold truncate text-[#F1F5F9] leading-tight mt-0.5">
                  {evt.shortLabel}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Event Summary & Weather Note */}
      <div className="px-4 py-2.5 bg-[#131C2E] border-t border-[#1E2A40] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
        <p className="text-[#CBD5E1] leading-relaxed">
          <span className="font-semibold text-[#F8FAFC]">{activeEvent.title}: </span>
          {activeEvent.summary}
        </p>
        <span className="font-mono-data text-xs text-[#94A3B8] sm:whitespace-nowrap sm:shrink-0">
          {activeEvent.weatherNote}
        </span>
      </div>
    </section>
  );
};
