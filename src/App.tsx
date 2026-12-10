import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CloudRain,
  Menu,
  OctagonX,
  Plus,
  RotateCcw,
  SearchCheck,
  X,
} from 'lucide-react';
import { AgentSwarmSection } from './components/AgentSwarmSection';
import { DraftPlanPanel } from './components/DraftPlanPanel';
import { EvidenceAndChecks } from './components/EvidenceAndChecks';
import { OverviewMetrics } from './components/OverviewMetrics';
import { ReportModal } from './components/ReportModal';
import {
  DepotFleetPanel,
  UrgentSheltersPanel,
} from './components/ResourcesAndShelters';
import { Sidebar, WorkspaceSectionId } from './components/Sidebar';
import { TacticalMap } from './components/TacticalMap';
import { TimelineControlPanel } from './components/TimelineControlPanel';
import {
  DEFAULT_SCENARIO_CONTEXT,
  INITIAL_REPORTS_SEED,
  NORTH_BRIDGE_BLOCKED_PRESET,
  SCENARIO_META,
  TIMELINE_EVENTS,
} from './data/eastbankSeed';
import {
  buildTimelineSnapshot,
  computeSwarmPlan,
  describePlanTransition,
} from './engine/swarmPlanner';
import {
  ApprovalState,
  ComputedPlan,
  FieldReport,
  GroundCheckTask,
  PlanChangeAlert,
  ReportCondition,
  ScenarioContext,
  SourceTrust,
} from './types/logistics';

export default function App() {
  const [timelineIndex, setTimelineIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [scenarioContext, setScenarioContext] = useState<ScenarioContext>(
    DEFAULT_SCENARIO_CONTEXT
  );
  const [reports, setReports] = useState<FieldReport[]>(INITIAL_REPORTS_SEED);
  const [previousPlan, setPreviousPlan] = useState<ComputedPlan | undefined>(
    undefined
  );
  const [changeAlert, setChangeAlert] = useState<PlanChangeAlert | null>(null);
  const [groundChecks, setGroundChecks] = useState<GroundCheckTask[]>([]);
  const [approvals, setApprovals] = useState<Record<string, ApprovalState>>({});
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [modalSegmentId, setModalSegmentId] = useState<string | undefined>(
    undefined
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [activeSection, setActiveSection] =
    useState<WorkspaceSectionId>('map-section');

  const plan = useMemo(
    () => computeSwarmPlan(reports, previousPlan, scenarioContext),
    [reports, previousPlan, scenarioContext]
  );

  const northBridgeBlocked =
    plan.evaluatedSegments['bridge-north']?.safety === 'blocked';
  const v2Down = plan.vehicleStatuses?.v2?.operational === false;

  const activeCheckSegmentIds = useMemo(
    () =>
      new Set(
        groundChecks
          .filter((g) => g.status === 'draft-queued')
          .map((g) => g.segmentId)
      ),
    [groundChecks]
  );

  const responseStatus = useMemo(() => {
    if (plan.deliveries[0]?.routeSafety === 'blocked') {
      return {
        label: 'North Access Blocked — Boat Transfer Required',
        tone: 'urgent' as const,
      };
    }
    if (v2Down && plan.hasUncertainActiveRoute) {
      return {
        label: 'V-2 Breakdown & Uncertain Detour — Ground Check Needed',
        tone: 'warning' as const,
      };
    }
    if (v2Down) {
      return {
        label: 'Single-Truck Mode (V-1 Cleared) — Backup Van Needed',
        tone: 'warning' as const,
      };
    }
    if (plan.hasUncertainActiveRoute) {
      return {
        label: northBridgeBlocked
          ? 'Rerouted via Detour — Ground Check Needed'
          : 'Active Drafts — Stale Bridge Report Flagged',
        tone: 'warning' as const,
      };
    }
    return {
      label: 'All Active Routes Verified — Ready for Draft Approval',
      tone: 'confirmed' as const,
    };
  }, [plan, v2Down, northBridgeBlocked]);

  const handleScrubTimeline = (nextIndex: number, stopPlayback = true) => {
    if (stopPlayback) setIsPlaying(false);
    const clamped = Math.max(0, Math.min(TIMELINE_EVENTS.length - 1, nextIndex));
    const snapshot = buildTimelineSnapshot(clamped);

    setTimelineIndex(clamped);
    setPreviousPlan(plan);
    setReports(snapshot.reports);
    setScenarioContext(snapshot.context);
    setChangeAlert(snapshot.alert);
    setApprovals({});

    const evt = TIMELINE_EVENTS[clamped];
    if (evt.addedReport) {
      setSelectedSegmentId(evt.addedReport.segmentId);
      setSelectedShelterId(null);
    } else if (evt.category === 'fleet') {
      setSelectedSegmentId('bridge-south');
      setSelectedShelterId(null);
    }
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (timelineIndex >= TIMELINE_EVENTS.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      handleScrubTimeline(timelineIndex + 1, false);
    }, 3200);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, timelineIndex]);

  const handleSimulateFlood = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (timelineIndex === 0) {
      handleScrubTimeline(1, false);
      setIsPlaying(true);
    } else if (timelineIndex >= TIMELINE_EVENTS.length - 1) {
      handleScrubTimeline(0, false);
      setIsPlaying(true);
    } else {
      setIsPlaying(true);
    }
  };

  const applyNewReport = (payload: {
    segmentId: string;
    condition: ReportCondition;
    source: string;
    sourceTrust: SourceTrust;
    summary: string;
  }) => {
    setIsPlaying(false);
    const newId = `rep-${Date.now()}`;
    const newReport: FieldReport = {
      id: newId,
      segmentId: payload.segmentId,
      condition: payload.condition,
      source: payload.source,
      sourceTrust: payload.sourceTrust,
      ageMinutes: 0,
      timestampLabel: `${scenarioContext.currentClock} (Just now)`,
      summary: payload.summary,
    };

    const updatedReports = reports.map((r) =>
      r.segmentId === payload.segmentId && !r.superseded
        ? { ...r, superseded: true, conflictWithId: newId }
        : r
    );
    const nextReports = [newReport, ...updatedReports];
    const nextPlan = computeSwarmPlan(nextReports, plan, scenarioContext);
    const alert = describePlanTransition(plan, nextPlan, newReport);

    setPreviousPlan(plan);
    setReports(nextReports);
    setChangeAlert(alert);
    setSelectedSegmentId(payload.segmentId);
    setSelectedShelterId(null);

    setApprovals((prev) => {
      const next = { ...prev };
      if (plan.deliveries[0]?.routeLabel !== nextPlan.deliveries[0]?.routeLabel) {
        delete next['del-1'];
      }
      return next;
    });
  };

  const handleReportNorthBridgeBlocked = () => {
    applyNewReport(NORTH_BRIDGE_BLOCKED_PRESET);
  };

  const handleRequestGroundCheck = (segmentId: string) => {
    if (activeCheckSegmentIds.has(segmentId)) return;
    const evalSeg = plan.evaluatedSegments[segmentId];
    if (!evalSeg) return;

    const newTask: GroundCheckTask = {
      id: `gc-${Date.now()}`,
      segmentId,
      segmentName: evalSeg.segment.name,
      reason: evalSeg.reason,
      requestedAtLabel: scenarioContext.currentClock,
      status: 'draft-queued',
      assignedUnit:
        segmentId === 'bridge-north' ? 'Patrol Scout Unit 2' : 'Swiftwater Recon 1',
    };

    setGroundChecks((prev) => [newTask, ...prev]);
    setSelectedSegmentId(segmentId);
    setSelectedShelterId(null);
  };

  const handleResolveGroundCheck = (
    taskId: string,
    outcome: 'passable' | 'blocked'
  ) => {
    const task = groundChecks.find((g) => g.id === taskId);
    if (!task) return;

    const isPassable = outcome === 'passable';
    const summary = isPassable
      ? `${task.segmentName} verified passable for high-axle V-1 (water depth 6 in, firm roadbed).`
      : `${task.segmentName} confirmed impassable — 24 in fast-moving floodwater across road.`;

    setGroundChecks((prev) =>
      prev.map((g) =>
        g.id === taskId
          ? {
              ...g,
              status: isPassable ? 'resolved-passable' : 'resolved-blocked',
              outcomeNote: summary,
            }
          : g
      )
    );

    applyNewReport({
      segmentId: task.segmentId,
      condition: isPassable ? 'open' : 'blocked',
      source: task.assignedUnit,
      sourceTrust: 'verified',
      summary,
    });
  };

  const handleResetDemo = () => {
    setIsPlaying(false);
    setTimelineIndex(0);
    setScenarioContext(DEFAULT_SCENARIO_CONTEXT);
    setReports(INITIAL_REPORTS_SEED);
    setPreviousPlan(undefined);
    setChangeAlert(null);
    setGroundChecks([]);
    setApprovals({});
    setSelectedSegmentId(null);
    setSelectedShelterId(null);
  };

  const handleSelectSegment = (segmentId: string | null) => {
    setSelectedSegmentId(segmentId);
    if (segmentId) setSelectedShelterId(null);
  };

  const handleSelectShelter = (shelterId: string | null) => {
    setSelectedShelterId(shelterId);
    if (shelterId) setSelectedSegmentId(null);
  };

  const handleOpenReportModal = (segmentId?: string) => {
    setModalSegmentId(segmentId);
    setReportModalOpen(true);
  };

  const handleNavigateSection = (sectionId: WorkspaceSectionId) => {
    setActiveSection(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const firstUncertainSegId = plan.uncertainActiveSegmentIds[0];

  const StatusIcon =
    responseStatus.tone === 'urgent'
      ? OctagonX
      : responseStatus.tone === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const statusTextClass =
    responseStatus.tone === 'urgent'
      ? 'text-[#F87171]'
      : responseStatus.tone === 'warning'
        ? 'text-[#FBBF24]'
        : 'text-[#34D399]';

  return (
    <div
      id="top"
      className="min-h-screen bg-[#090D16] bg-[radial-gradient(ellipse_80%_40%_at_50%_0%,rgba(30,58,138,0.14),transparent)] text-[#F1F5F9] flex"
    >
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#2563EB] focus:text-white focus:rounded-md text-xs font-semibold"
      >
        Skip to emergency coordination workspace
      </a>

      <Sidebar
        plan={plan}
        groundChecks={groundChecks}
        activeSection={activeSection}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileSidebarOpen}
        isPlaying={isPlaying}
        northBridgeBlocked={northBridgeBlocked}
        firstUncertainSegId={firstUncertainSegId}
        activeCheckSegmentIds={activeCheckSegmentIds}
        currentClock={scenarioContext.currentClock}
        riverStage={scenarioContext.riverStage}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNavigateSection={handleNavigateSection}
        onReportNorthBridgeBlocked={handleReportNorthBridgeBlocked}
        onRequestGroundCheck={handleRequestGroundCheck}
        onOpenReportModal={() => handleOpenReportModal()}
        onSimulateFlood={handleSimulateFlood}
        onReset={handleResetDemo}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Compact Operations Header */}
        <header className="bg-[#0D1320]/95 backdrop-blur-xs border-b border-[#1E2A40]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Brand / Context + Inline Status */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                className="lg:hidden p-1.5 -ml-1.5 rounded-md text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-[#172236] transition-colors shrink-0"
              >
                <Menu className="w-4 h-4" aria-hidden="true" />
              </button>
              <a
                href="#top"
                className={`font-display text-[17px] font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0 ${
                  sidebarCollapsed ? '' : 'lg:hidden'
                }`}
              >
                Signal Loom
              </a>
              <span
                aria-hidden="true"
                className={`text-[#334155] ${sidebarCollapsed ? '' : 'lg:hidden'}`}
              >
                /
              </span>
              <h1 className="text-sm font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0">
                {SCENARIO_META.incidentName}
              </h1>
              <span aria-hidden="true" className="hidden sm:inline text-[#334155]">·</span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-semibold max-w-full ${statusTextClass}`}
              >
                <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{responseStatus.label}</span>
              </span>
              <span aria-hidden="true" className="hidden md:inline text-[#334155]">·</span>
              <span className="text-xs text-[#94A3B8] font-mono-data whitespace-nowrap">
                {scenarioContext.currentClock} · River {scenarioContext.riverStage}
              </span>
            </div>

          {/* Primary & Supporting Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!northBridgeBlocked ? (
              <button
                type="button"
                onClick={handleReportNorthBridgeBlocked}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#DC2626] rounded-md shadow-[inset_0_1px_0_rgba(255,255,255,0.16)] hover:bg-[#EF4444] transition-colors whitespace-nowrap shrink-0"
              >
                <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
                Report North Bridge Blocked
              </button>
            ) : (
              firstUncertainSegId && (
                <button
                  type="button"
                  onClick={() => handleRequestGroundCheck(firstUncertainSegId)}
                  disabled={activeCheckSegmentIds.has(firstUncertainSegId)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-[#FDE68A] bg-[#241B0A] border border-[#B45309]/70 rounded-md hover:bg-[#2F230D] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
                >
                  <SearchCheck className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                  {activeCheckSegmentIds.has(firstUncertainSegId)
                    ? 'Ground Check Queued'
                    : 'Request Ground Check'}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => handleOpenReportModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#141D2F] border border-[#2B3C59] rounded-md hover:bg-[#1A263D] hover:border-[#3B5278] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
              Add Report
            </button>

            <button
              type="button"
              onClick={handleSimulateFlood}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#141D2F] border border-[#2B3C59] rounded-md hover:bg-[#1A263D] hover:border-[#3B5278] transition-colors whitespace-nowrap shrink-0"
            >
              <CloudRain className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
              {isPlaying ? 'Pause Timeline' : 'Simulate Flood'}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] bg-[#0B111D] border border-[#1E2A40] rounded-md hover:text-[#F1F5F9] hover:bg-[#141D2F] transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>
      </header>

      {/* Seamless Operational Summary Ledger */}
      <OverviewMetrics
        plan={plan}
        approvals={approvals}
        onInspectSegment={(segId) => handleSelectSegment(segId)}
        onRequestGroundCheck={handleRequestGroundCheck}
        activeCheckSegmentIds={activeCheckSegmentIds}
      />

      {/* Main Dispatch Workstation */}
      <main
        id="main-workspace"
        className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5 flex-1"
      >
        {/* Re-Plan Notice when an Event or Report Updates the Plan */}
        {changeAlert && (
          <section
            role="status"
            aria-live="polite"
            className="bg-[#1B150A] border border-[#B45309]/65 rounded-lg px-4 py-3.5 shadow-[inset_0_1px_0_rgba(251,191,36,0.08)]"
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FDE68A]">
                  <AlertTriangle className="w-4 h-4 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  <span>{changeAlert.title}</span>
                </div>
                <p className="text-xs text-[#F1F5F9]">
                  <span className="font-semibold text-[#FBBF24]">Affected delivery: </span>
                  {changeAlert.affectedDelivery}
                </p>
                <p className="text-xs text-[#F1F5F9]">
                  <span className="font-semibold text-[#FBBF24]">Revised recommendation: </span>
                  {changeAlert.revisedRecommendation}
                </p>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">
                  {changeAlert.explanation}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {changeAlert.requiresGroundCheck && changeAlert.targetSegmentId && (
                  <button
                    type="button"
                    onClick={() =>
                      handleRequestGroundCheck(changeAlert.targetSegmentId!)
                    }
                    disabled={activeCheckSegmentIds.has(changeAlert.targetSegmentId)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FDE68A] bg-[#0F1624] border border-[#B45309]/70 rounded-md hover:bg-[#291F0C] disabled:opacity-55 transition-colors whitespace-nowrap"
                  >
                    <SearchCheck className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                    {activeCheckSegmentIds.has(changeAlert.targetSegmentId)
                      ? 'Ground check requested'
                      : `Request ground check (${
                          plan.evaluatedSegments[changeAlert.targetSegmentId]?.segment
                            .name
                        })`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setChangeAlert(null)}
                  aria-label="Dismiss update notice"
                  className="p-1.5 rounded-md text-[#FBBF24] hover:bg-[#291F0C] transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Primary Workstation Sheet: Map Focal Point + Timeline (8 cols) | Plan Inspector + Request Queue (4 cols) */}
        <div className="bg-[#0F1624] border border-[#1E2A40] rounded-lg overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.03)] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 lg:border-r lg:border-[#1E2A40] flex flex-col justify-between">
            <TacticalMap
              plan={plan}
              riverStage={scenarioContext.riverStage}
              selectedSegmentId={selectedSegmentId}
              selectedShelterId={selectedShelterId}
              onSelectSegment={handleSelectSegment}
              onSelectShelter={handleSelectShelter}
              onRequestGroundCheck={handleRequestGroundCheck}
              onOpenReportModal={handleOpenReportModal}
              activeCheckSegmentIds={activeCheckSegmentIds}
            />

            <TimelineControlPanel
              currentIndex={timelineIndex}
              isPlaying={isPlaying}
              onScrub={(idx) => handleScrubTimeline(idx, true)}
              onTogglePlay={handleSimulateFlood}
            />
          </div>

          <div className="lg:col-span-4 border-t lg:border-t-0 border-[#1E2A40] divide-y divide-[#1E2A40]">
            <DraftPlanPanel
              plan={plan}
              approvals={approvals}
              onSetApproval={(id, state) =>
                setApprovals((prev) => ({ ...prev, [id]: state }))
              }
              onRequestGroundCheck={handleRequestGroundCheck}
              onSelectSegment={handleSelectSegment}
              activeCheckSegmentIds={activeCheckSegmentIds}
            />

            <UrgentSheltersPanel
              plan={plan}
              selectedShelterId={selectedShelterId}
              onSelectShelter={handleSelectShelter}
            />
          </div>
        </div>

        {/* Secondary Operations Sheet: Evidence & Ground Checks (7 cols) | Depot Stock, Fleet & Planning Reasoning (5 cols) */}
        <div className="bg-[#0F1624] border border-[#1E2A40] rounded-lg overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.03)] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 lg:border-r lg:border-[#1E2A40]">
            <EvidenceAndChecks
              reports={reports}
              plan={plan}
              groundChecks={groundChecks}
              onSelectSegment={handleSelectSegment}
              onRequestGroundCheck={handleRequestGroundCheck}
              onResolveGroundCheck={handleResolveGroundCheck}
              onOpenReportModal={handleOpenReportModal}
            />
          </div>

          <div className="lg:col-span-5 border-t lg:border-t-0 border-[#1E2A40] divide-y divide-[#1E2A40]">
            <DepotFleetPanel plan={plan} />
            <AgentSwarmSection briefs={plan.specialistBriefs} />
          </div>
        </div>
      </main>

      <footer className="border-t border-[#1E2A40] bg-[#0D1320] mt-2">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>Signal Loom · Eastbank Flood Emergency Logistics Prototype</span>
          <span>
            Local deterministic simulation · All dispatch proposals require human approval
          </span>
        </div>
      </footer>

        <ReportModal
          isOpen={reportModalOpen}
          initialSegmentId={modalSegmentId}
          onClose={() => setReportModalOpen(false)}
          onSubmitReport={applyNewReport}
        />
      </div>
    </div>
  );
}
