import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  CloudRain,
  OctagonX,
  Plus,
  RotateCcw,
  SearchCheck,
  X,
} from 'lucide-react';
import { AgentSwarmSection } from './components/AgentSwarmSection';
import { DraftPlanPanel } from './components/DraftPlanPanel';
import { EvidenceAndChecks } from './components/EvidenceAndChecks';
import { IncidentDrawer } from './components/IncidentDrawer';
import { OverviewMetrics } from './components/OverviewMetrics';
import { ReportModal } from './components/ReportModal';
import {
  DepotFleetPanel,
  UrgentSheltersPanel,
} from './components/ResourcesAndShelters';
import { SidebarNav, WorkspaceView } from './components/SidebarNav';
import { SupplyFlowChart } from './components/SupplyFlowChart';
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
  const [activeView, setActiveView] = useState<WorkspaceView>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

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

  const flaggedCount = useMemo(
    () =>
      Object.values(plan.evaluatedSegments).filter(
        (ev) => ev.safety !== 'confirmed'
      ).length,
    [plan]
  );

  const pendingApprovalCount = useMemo(
    () =>
      plan.deliveries.filter(
        (d) => (approvals[d.id] ?? 'draft') === 'draft' && d.routeSafety !== 'blocked'
      ).length,
    [plan, approvals]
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

  const firstUncertainSegId = plan.uncertainActiveSegmentIds[0];

  const StatusIcon =
    responseStatus.tone === 'urgent'
      ? OctagonX
      : responseStatus.tone === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const statusToneClasses =
    responseStatus.tone === 'urgent'
      ? 'text-rose-200 bg-rose-500/15 border-rose-500/40'
      : responseStatus.tone === 'warning'
        ? 'text-amber-200 bg-amber-500/15 border-amber-500/40'
        : 'text-emerald-200 bg-emerald-500/15 border-emerald-500/40';

  return (
    <div id="top" className="min-h-screen bg-[#060B16] text-[#E2E8F0] flex">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#22D3EE] focus:text-[#04121E] focus:rounded-md text-xs font-semibold"
      >
        Skip to emergency coordination workspace
      </a>

      {/* Collapsible Sidebar Navigation */}
      <SidebarNav
        activeView={activeView}
        onSelectView={setActiveView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        flaggedCount={flaggedCount}
        pendingApprovalCount={pendingApprovalCount}
        queuedChecksCount={activeCheckSegmentIds.size}
      />

      {/* Right Shell Column */}
      <div className="flex-1 min-w-0 flex flex-col pb-14 lg:pb-0">
        {/* Top Command Header */}
        <header className="bg-[#081020]/90 backdrop-blur-md border-b border-[#1B2E52] sticky top-0 z-20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
            {/* Brand + Incident + Status */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
              <a
                href="#top"
                className="lg:hidden font-display text-lg font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap shrink-0"
              >
                Signal Loom
              </a>
              <span aria-hidden="true" className="lg:hidden text-[#334E7D]">/</span>
              <h1 className="font-display text-sm sm:text-base font-semibold text-[#F8FAFC] whitespace-nowrap shrink-0">
                {SCENARIO_META.incidentName}
              </h1>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold max-w-full ${statusToneClasses}`}
              >
                <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{responseStatus.label}</span>
              </span>

              <span className="text-xs text-[#94A3B8] font-mono-tabular whitespace-nowrap">
                {scenarioContext.currentClock} · River {scenarioContext.riverStage}
              </span>
            </div>

            {/* Primary & Supporting Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {!northBridgeBlocked ? (
                <button
                  type="button"
                  onClick={handleReportNorthBridgeBlocked}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0 shadow-[0_0_20px_-6px_rgba(244,63,94,0.55)]"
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-200 bg-amber-500/15 border border-amber-500/45 rounded-lg hover:bg-amber-500/25 disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
                  >
                    <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeCheckSegmentIds.has(firstUncertainSegId)
                      ? 'Ground Check Queued'
                      : 'Request Ground Check'}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => handleOpenReportModal()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#0D1A33] border border-[#243D6B] rounded-lg hover:border-[#22D3EE]/50 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                Add Report
              </button>

              <button
                type="button"
                onClick={handleSimulateFlood}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#04121E] bg-[#22D3EE] rounded-lg hover:bg-[#67E8F9] transition-colors whitespace-nowrap shrink-0"
              >
                <CloudRain className="w-3.5 h-3.5" aria-hidden="true" />
                {isPlaying ? 'Pause Timeline' : 'Simulate Flood'}
              </button>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#E2E8F0] bg-[#0D1A33] border border-[#243D6B] rounded-lg hover:border-[#22D3EE]/50 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                <span>Incident Drawer</span>
                {flaggedCount > 0 && (
                  <span className="font-mono-tabular text-[11px] font-semibold px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-200 border border-amber-500/35">
                    {flaggedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium text-[#94A3B8] bg-[#091326] border border-[#1B2E52] rounded-lg hover:text-[#F8FAFC] hover:border-[#2A497D] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset
              </button>
            </div>
          </div>
        </header>

        {/* Main Operations Workspace */}
        <main
          id="main-workspace"
          className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5 flex-1"
        >
          {/* Top Operational KPI Summary */}
          <OverviewMetrics
            plan={plan}
            approvals={approvals}
            onInspectSegment={(segId) => handleSelectSegment(segId)}
            onRequestGroundCheck={handleRequestGroundCheck}
            activeCheckSegmentIds={activeCheckSegmentIds}
          />

          {/* Clear Re-Plan Notice when an Event or Report Updates the Plan */}
          {changeAlert && (
            <section
              role="status"
              aria-live="polite"
              className="bg-amber-500/10 border border-amber-500/40 rounded-xl px-4 py-3.5"
            >
              <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{changeAlert.title}</span>
                  </div>
                  <p className="text-xs text-[#F8FAFC]">
                    <span className="font-semibold text-amber-200">Affected delivery: </span>
                    {changeAlert.affectedDelivery}
                  </p>
                  <p className="text-xs text-[#F8FAFC]">
                    <span className="font-semibold text-amber-200">Revised recommendation: </span>
                    {changeAlert.revisedRecommendation}
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {changeAlert.explanation}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {changeAlert.requiresGroundCheck && changeAlert.targetSegmentId && (
                    <button
                      type="button"
                      onClick={() =>
                        handleRequestGroundCheck(changeAlert.targetSegmentId!)
                      }
                      disabled={activeCheckSegmentIds.has(changeAlert.targetSegmentId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-200 bg-[#0B1426] border border-amber-500/45 rounded-md hover:bg-amber-500/20 disabled:opacity-55 transition-colors whitespace-nowrap"
                    >
                      <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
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
                    className="p-1.5 rounded-md text-amber-300 hover:bg-amber-500/20"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* View 1: Overview (Unobstructed Map Focus + Orders + Timeline + Visualizations + Swarm) */}
          {activeView === 'overview' && (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8 space-y-4">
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

                <div className="lg:col-span-4 space-y-4">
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
                </div>
              </div>

              <SupplyFlowChart plan={plan} />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-7">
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

                <div className="lg:col-span-5 space-y-4">
                  <UrgentSheltersPanel
                    plan={plan}
                    selectedShelterId={selectedShelterId}
                    onSelectShelter={handleSelectShelter}
                  />

                  <DepotFleetPanel plan={plan} />
                </div>
              </div>

              <AgentSwarmSection briefs={plan.specialistBriefs} />
            </>
          )}

          {/* View 2: Full-Stage Operations Map */}
          {activeView === 'map' && (
            <div className="space-y-4">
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
          )}

          {/* View 3: Delivery Orders */}
          {activeView === 'orders' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-4">
                <DraftPlanPanel
                  plan={plan}
                  approvals={approvals}
                  onSetApproval={(id, state) =>
                    setApprovals((prev) => ({ ...prev, [id]: state }))
                  }
                  onRequestGroundCheck={handleRequestGroundCheck}
                  onSelectSegment={(segId) => {
                    handleSelectSegment(segId);
                    setActiveView('map');
                  }}
                  activeCheckSegmentIds={activeCheckSegmentIds}
                />
              </div>
              <div className="lg:col-span-5 space-y-4">
                <UrgentSheltersPanel
                  plan={plan}
                  selectedShelterId={selectedShelterId}
                  onSelectShelter={handleSelectShelter}
                />
                <DepotFleetPanel plan={plan} />
              </div>
            </div>
          )}

          {/* View 4: Supply & Fleet */}
          {activeView === 'supply' && (
            <div className="space-y-5">
              <SupplyFlowChart plan={plan} />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-6">
                  <DepotFleetPanel plan={plan} />
                </div>
                <div className="lg:col-span-6">
                  <UrgentSheltersPanel
                    plan={plan}
                    selectedShelterId={selectedShelterId}
                    onSelectShelter={handleSelectShelter}
                  />
                </div>
              </div>
            </div>
          )}

          {/* View 5: Evidence & Recon */}
          {activeView === 'evidence' && (
            <EvidenceAndChecks
              reports={reports}
              plan={plan}
              groundChecks={groundChecks}
              onSelectSegment={(segId) => {
                handleSelectSegment(segId);
                setActiveView('map');
              }}
              onRequestGroundCheck={handleRequestGroundCheck}
              onResolveGroundCheck={handleResolveGroundCheck}
              onOpenReportModal={handleOpenReportModal}
            />
          )}

          {/* View 6: Planning Swarm */}
          {activeView === 'swarm' && (
            <div className="space-y-5">
              <AgentSwarmSection briefs={plan.specialistBriefs} />
              <SupplyFlowChart plan={plan} />
            </div>
          )}
        </main>

        <footer className="border-t border-[#1B2E52] bg-[#081020] mt-4">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>Signal Loom · Eastbank Flood Emergency Logistics Prototype</span>
            <span>
              Local deterministic simulation · All dispatch proposals require human approval
            </span>
          </div>
        </footer>
      </div>

      {/* Collapsible Incident Drawer */}
      <IncidentDrawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        plan={plan}
        changeAlert={changeAlert}
        approvals={approvals}
        activeCheckSegmentIds={activeCheckSegmentIds}
        onSelectSegment={(segId) => handleSelectSegment(segId)}
        onSelectShelter={(shelterId) => handleSelectShelter(shelterId)}
        onRequestGroundCheck={handleRequestGroundCheck}
        onSetApproval={(id, state) =>
          setApprovals((prev) => ({ ...prev, [id]: state }))
        }
      />

      <ReportModal
        isOpen={reportModalOpen}
        initialSegmentId={modalSegmentId}
        onClose={() => setReportModalOpen(false)}
        onSubmitReport={applyNewReport}
      />
    </div>
  );
}
