import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudRain,
  OctagonX,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  SearchCheck,
  Waves,
} from 'lucide-react';
import { SCENARIO_META } from '../data/eastbankSeed';
import { ScenarioContext } from '../types/logistics';

interface TopStatusRibbonProps {
  scenarioContext: ScenarioContext;
  responseStatus: {
    label: string;
    tone: 'urgent' | 'warning' | 'confirmed';
  };
  isPlaying: boolean;
  northBridgeBlocked: boolean;
  hasUncertainActiveRoute: boolean;
  firstUncertainSegId?: string;
  activeCheckSegmentIds: Set<string>;
  drawerOpen: boolean;
  onToggleDrawer: () => void;
  onSimulateFlood: () => void;
  onReportNorthBridgeBlocked: () => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onOpenReportModal: () => void;
  onResetDemo: () => void;
}

export const TopStatusRibbon: React.FC<TopStatusRibbonProps> = ({
  scenarioContext,
  responseStatus,
  isPlaying,
  northBridgeBlocked,
  hasUncertainActiveRoute,
  firstUncertainSegId,
  activeCheckSegmentIds,
  drawerOpen,
  onToggleDrawer,
  onSimulateFlood,
  onReportNorthBridgeBlocked,
  onRequestGroundCheck,
  onOpenReportModal,
  onResetDemo,
}) => {
  const StatusIcon =
    responseStatus.tone === 'urgent'
      ? OctagonX
      : responseStatus.tone === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const statusToneClasses =
    responseStatus.tone === 'urgent'
      ? 'text-red-300 bg-red-500/15 border-red-500/40'
      : responseStatus.tone === 'warning'
        ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
        : 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40';

  return (
    <header className="bg-[#0B1323]/95 backdrop-blur-md border-b border-[#20304C] z-30 shrink-0">
      <div className="px-3 sm:px-5 py-2.5 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
        {/* Zone 1: Brand + Weather + System Status + Clock */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap">
              Signal Loom
            </span>
            <span aria-hidden="true" className="text-[#33486B]">
              /
            </span>
            <h1 className="font-display text-sm sm:text-base font-semibold text-sky-300 whitespace-nowrap">
              {SCENARIO_META.incidentName} Command
            </h1>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold max-w-full ${statusToneClasses}`}
          >
            <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{responseStatus.label}</span>
          </span>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1 font-mono-tabular text-[#E2E8F0] whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              Clock {scenarioContext.currentClock}
            </span>
            <span aria-hidden="true" className="text-[#33486B]">·</span>
            <span className="inline-flex items-center gap-1 font-mono-tabular text-sky-300 whitespace-nowrap">
              <Waves className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              River {scenarioContext.riverStage}
            </span>
            <span aria-hidden="true" className="hidden md:inline text-[#33486B]">·</span>
            <span className="hidden md:inline text-[#CBD5E1] truncate max-w-[320px]">
              {scenarioContext.weatherNote}
            </span>
            <span aria-hidden="true" className="hidden 2xl:inline text-[#33486B]">·</span>
            <span className="hidden 2xl:inline text-[#94A3B8] whitespace-nowrap">
              Local Simulation · Human Draft Review Only
            </span>
          </div>
        </div>

        {/* Zone 2: Simulation & Field Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSimulateFlood}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1220] bg-sky-400 rounded-lg hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0"
          >
            <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
            {isPlaying ? 'Pause Flood Sim' : 'Simulate Flood'}
          </button>

          {!northBridgeBlocked ? (
            <button
              type="button"
              onClick={onReportNorthBridgeBlocked}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-500 transition-colors whitespace-nowrap shrink-0"
            >
              <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
              Report North Bridge Blocked
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-red-300 bg-red-500/15 border border-red-500/40 rounded-lg whitespace-nowrap">
              <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
              North Span Bridge Blocked
            </span>
          )}

          {hasUncertainActiveRoute && firstUncertainSegId && (
            <button
              type="button"
              onClick={() => onRequestGroundCheck(firstUncertainSegId)}
              disabled={activeCheckSegmentIds.has(firstUncertainSegId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-500/50 rounded-lg hover:bg-amber-500/25 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {activeCheckSegmentIds.has(firstUncertainSegId)
                ? 'Ground Check Queued'
                : 'Request Ground Check'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F8FAFC] bg-[#16233A] border border-[#33486B] rounded-lg hover:bg-[#1E2E4A] transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            Add Field Report
          </button>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] bg-[#0F172A] border border-[#24324D] rounded-lg hover:bg-[#182640] hover:text-[#F8FAFC] transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset Demo
          </button>

          <button
            type="button"
            onClick={onToggleDrawer}
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? 'Hide incident drawer' : 'Show incident drawer'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-sky-300 bg-[#132038] border border-[#2E4366] rounded-lg hover:bg-[#1A2B4A] transition-colors whitespace-nowrap shrink-0"
          >
            {drawerOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{drawerOpen ? 'Hide Drawer' : 'Incident Drawer'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
