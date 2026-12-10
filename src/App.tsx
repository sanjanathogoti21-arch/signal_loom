import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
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
import { OverviewMetrics } from './components/OverviewMetrics';
import { ReportModal } from './components/ReportModal';
import {
  DepotFleetPanel,
  UrgentSheltersPanel,
} from './components/ResourcesAndShelters';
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

  const firstUncertainSegId = plan.uncertainActiveSegmentIds[0];

  const StatusIcon =
    responseStatus.tone === 'urgent'
      ? OctagonX
      : responseStatus.tone === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const statusToneClasses =
    responseStatus.tone === 'urgent'
      ? 'text-[#FCA5A5] bg-[#261116] border-[#991B1B]'
      : responseStatus.tone === 'warning'
        ? 'text-[#FCD34D] bg-[#21190B] border-[#92400E]'
        : 'text-[#6EE7B7] bg-[#0B221B] border-[#065F46]';

  return (
    <div id="top" className="min-h-screen bg-[#0B101B] text-[#F1F5F9] flex flex-col">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-[#E2E8F0] focus:text-[#0B101B] focus:rounded-sm text-xs font-semibold"
      >
        Skip to emergency coordination workspace
      </a>

      {/* Compact Operations Header */}
      <header className="bg-[#101726] border-b border-[#223049]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          {/* Brand + Incident + Status */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
            <a
              href="#top"
              className="text-base font-bold tracking-tight text-[#F1F5F9] whitespace-nowrap shrink-0"
            >
              Signal Loom
            </a>
            <span aria-hidden="true" className="text-[#334666]">/</span>
            <h1 className="text-sm font-semibold text-[#CBD5E1] whitespace-nowrap shrink-0">
              {SCENARIO_META.incidentName}
            </h1>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-sm border text-xs font-semibold max-w-full ${statusToneClasses}`}
            >
              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{responseStatus.label}</span>
            </span>

            <span className="text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
              {scenarioContext.currentClock} · River {scenarioContext.riverStage}
            </span>
          </div>

          {/* Primary & Supporting Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!northBridgeBlocked ? (
              <button
                type="button"
                onClick={handleReportNorthBridgeBlocked}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#B91C1C] rounded-sm hover:bg-[#DC2626] transition-colors whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FCD34D] bg-[#21190B] border border-[#B45309] rounded-sm hover:bg-[#2E220D] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#141D30] border border-[#2E4061] rounded-sm hover:bg-[#19253B] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add Report
            </button>

            <button
              type="button"
              onClick={handleSimulateFlood}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#F1F5F9] bg-[#141D30] border border-[#2E4061] rounded-sm hover:bg-[#19253B] transition-colors whitespace-nowrap shrink-0"
            >
              <CloudRain className="w-3.5 h-3.5 text-[#60A5FA]" aria-hidden="true" />
              {isPlaying ? 'Pause Timeline' : 'Simulate Flood'}
            </button>

            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#94A3B8] bg-[#0D1320] border border-[#223049] rounded-sm hover:text-[#F1F5F9] hover:bg-[#141D30] transition-colors whitespace-nowrap shrink-0"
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
        className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-4 space-y-4 flex-1"
      >
        {/* Re-Plan Notice when an Event or Report Updates the Plan */}
        {changeAlert && (
          <section
            role="status"
            aria-live="polite"
            className="bg-[#21190B] border border-[#B45309] rounded-sm px-4 py-3"
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#FCD34D]">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{changeAlert.title}</span>
                </div>
                <p className="text-xs text-[#F1F5F9]">
                  <span className="font-semibold text-[#FCD34D]">Affected delivery: </span>
                  {changeAlert.affectedDelivery}
                </p>
                <p className="text-xs text-[#F1F5F9]">
                  <span className="font-semibold text-[#FCD34D]">Revised recommendation: </span>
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
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#FCD34D] bg-[#101726] border border-[#B45309] rounded-sm hover:bg-[#2E220D] disabled:opacity-55 transition-colors whitespace-nowrap"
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
                  className="p-1.5 rounded-sm text-[#FCD34D] hover:bg-[#2E220D]"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Primary Workstation Sheet: Map Focal Point + Timeline (8 cols) | Plan Inspector + Request Queue (4 cols) */}
        <div className="bg-[#101726] border border-[#223049] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-8 lg:border-r lg:border-[#223049] flex flex-col justify-between">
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

          <div className="lg:col-span-4 border-t lg:border-t-0 border-[#223049] divide-y divide-[#223049]">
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
        <div className="bg-[#101726] border border-[#223049] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 lg:border-r lg:border-[#223049]">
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

          <div className="lg:col-span-5 border-t lg:border-t-0 border-[#223049] divide-y divide-[#223049]">
            <DepotFleetPanel plan={plan} />
            <AgentSwarmSection briefs={plan.specialistBriefs} />
          </div>
        </div>
      </main>

      <footer className="border-t border-[#223049] bg-[#101726] mt-2">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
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
  );
}
