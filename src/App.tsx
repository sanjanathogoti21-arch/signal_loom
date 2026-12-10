import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AgentSwarmSection } from './components/AgentSwarmSection';
import { DraftPlanPanel } from './components/DraftPlanPanel';
import { EvidenceAndChecks } from './components/EvidenceAndChecks';
import { IncidentDrawer } from './components/IncidentDrawer';
import { MissionFlowPanel } from './components/MissionFlowPanel';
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
import { ToastOverlay } from './components/ToastOverlay';
import { TopStatusRibbon } from './components/TopStatusRibbon';
import {
  DEFAULT_SCENARIO_CONTEXT,
  INITIAL_REPORTS_SEED,
  NORTH_BRIDGE_BLOCKED_PRESET,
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
  const [activeView, setActiveView] = useState<WorkspaceView>('situation-room');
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
  const [highlightedLocationId, setHighlightedLocationId] = useState<string | null>(null);
  const [pulseKey, setPulseKey] = useState<number>(0);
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

  const alertCount = useMemo(() => {
    let count = 1; // Urgent St. Jude shelter + shortage baseline
    if (plan.hasUncertainActiveRoute) count += plan.uncertainActiveSegmentIds.length;
    if (northBridgeBlocked) count += 1;
    if (v2Down) count += 1;
    return count;
  }, [plan, northBridgeBlocked, v2Down]);

  const swarmUpdatedCount = useMemo(
    () => plan.specialistBriefs.filter((b) => b.changedInLastUpdate).length,
    [plan.specialistBriefs]
  );

  // Clear transient map highlight beacon after 3.8s
  useEffect(() => {
    if (!highlightedLocationId) return;
    const timer = window.setTimeout(() => {
      setHighlightedLocationId(null);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [highlightedLocationId]);

  const triggerHighlight = (locationId: string | null) => {
    if (!locationId) return;
    setHighlightedLocationId(locationId);
  };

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
    setPulseKey((k) => k + 1);

    const evt = TIMELINE_EVENTS[clamped];
    if (evt.addedReport) {
      setSelectedSegmentId(evt.addedReport.segmentId);
      setSelectedShelterId(null);
      triggerHighlight(evt.addedReport.segmentId);
    } else if (evt.category === 'fleet') {
      setSelectedSegmentId('bridge-south');
      setSelectedShelterId(null);
      triggerHighlight('bridge-south');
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
    triggerHighlight(payload.segmentId);
    setPulseKey((k) => k + 1);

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
    triggerHighlight(segmentId);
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
    setSelectedSegmentId('bridge-north');
    setSelectedShelterId(null);
    setHighlightedLocationId(null);
    setPulseKey((k) => k + 1);
  };

  const handleSelectSegment = (segmentId: string | null) => {
    setSelectedSegmentId(segmentId);
    if (segmentId) setSelectedShelterId(null);
  };

  const handleSelectShelter = (shelterId: string | null) => {
    setSelectedShelterId(shelterId);
    if (shelterId) setSelectedSegmentId(null);
  };

  const handleLocateSegmentOnMap = (segmentId: string) => {
    setActiveView('situation-room');
    setSelectedSegmentId(segmentId);
    setSelectedShelterId(null);
    triggerHighlight(segmentId);
  };

  const handleOpenReportModal = (segmentId?: string) => {
    setModalSegmentId(segmentId);
    setReportModalOpen(true);
  };

  const firstUncertainSegId = plan.uncertainActiveSegmentIds[0];

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen lg:h-screen lg:overflow-hidden bg-[#070D19] text-[#F1F5F9] flex flex-col"
      >
        <a
          href="#main-workspace"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-sky-400 focus:text-[#0B1220] focus:rounded-lg text-xs font-semibold"
        >
          Skip to emergency command workspace
        </a>

        {/* Top Situation Room Status Ribbon */}
        <TopStatusRibbon
          scenarioContext={scenarioContext}
          responseStatus={responseStatus}
          isPlaying={isPlaying}
          northBridgeBlocked={northBridgeBlocked}
          hasUncertainActiveRoute={plan.hasUncertainActiveRoute}
          firstUncertainSegId={firstUncertainSegId}
          activeCheckSegmentIds={activeCheckSegmentIds}
          drawerOpen={drawerOpen}
          onToggleDrawer={() => setDrawerOpen((prev) => !prev)}
          onSimulateFlood={handleSimulateFlood}
          onReportNorthBridgeBlocked={handleReportNorthBridgeBlocked}
          onRequestGroundCheck={handleRequestGroundCheck}
          onOpenReportModal={() => handleOpenReportModal()}
          onResetDemo={handleResetDemo}
        />

        {/* Workspace Shell: Left Rail + Center Stage + Bottom Timeline */}
        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          <SidebarNav
            activeView={activeView}
            onSelectView={setActiveView}
            alertCount={alertCount}
            uncertainCount={plan.uncertainActiveSegmentIds.length}
            swarmUpdatedCount={swarmUpdatedCount}
          />

          <main
            id="main-workspace"
            className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden"
          >
            {/* Primary Active Stage */}
            <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-y-auto lg:overflow-hidden">
              <AnimatePresence mode="wait">
                {activeView === 'situation-room' ? (
                  <motion.div
                    key="situation-room"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0"
                  >
                    {/* Map Stage + Compact Top KPI Strip */}
                    <div className="flex-1 flex flex-col min-w-0 min-h-0 relative bg-[#070D19]">
                      <div className="px-3 pt-2 pb-1 z-10 shrink-0">
                        <OverviewMetrics plan={plan} variant="dock" />
                      </div>

                      <div className="flex-1 min-h-[420px] sm:min-h-[480px] lg:min-h-0 flex flex-col">
                        <TacticalMap
                          plan={plan}
                          riverStage={scenarioContext.riverStage}
                          selectedSegmentId={selectedSegmentId}
                          selectedShelterId={selectedShelterId}
                          highlightedLocationId={highlightedLocationId}
                          onSelectSegment={handleSelectSegment}
                          onSelectShelter={handleSelectShelter}
                          onRequestGroundCheck={handleRequestGroundCheck}
                          onOpenReportModal={handleOpenReportModal}
                          activeCheckSegmentIds={activeCheckSegmentIds}
                          drawerOpen={drawerOpen}
                          alertCount={alertCount}
                          onOpenDrawer={() => setDrawerOpen(true)}
                          stageMode
                        />
                      </div>
                    </div>

                    {/* Right Collapsible Slide-Over Incident Drawer (Desktop) / Stacked Sheet (Mobile) */}
                    <IncidentDrawer
                      isOpen={drawerOpen}
                      onClose={() => setDrawerOpen(false)}
                      plan={plan}
                      reports={reports}
                      groundChecks={groundChecks}
                      approvals={approvals}
                      selectedShelterId={selectedShelterId}
                      activeCheckSegmentIds={activeCheckSegmentIds}
                      onSetApproval={(id, state) =>
                        setApprovals((prev) => ({ ...prev, [id]: state }))
                      }
                      onSelectSegment={(segId) => handleSelectSegment(segId)}
                      onSelectShelter={(shelterId) => handleSelectShelter(shelterId)}
                      onRequestGroundCheck={handleRequestGroundCheck}
                      onResolveGroundCheck={handleResolveGroundCheck}
                      onOpenReportModal={handleOpenReportModal}
                      onHighlightLocation={triggerHighlight}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={activeView}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-5"
                  >
                    {activeView === 'mission-flow' && (
                      <>
                        <MissionFlowPanel
                          plan={plan}
                          reports={reports}
                          approvals={approvals}
                          groundChecks={groundChecks}
                          scenarioContext={scenarioContext}
                          onSelectSegment={handleLocateSegmentOnMap}
                        />
                        <EvidenceAndChecks
                          reports={reports}
                          plan={plan}
                          groundChecks={groundChecks}
                          onSelectSegment={handleLocateSegmentOnMap}
                          onRequestGroundCheck={handleRequestGroundCheck}
                          onResolveGroundCheck={handleResolveGroundCheck}
                          onOpenReportModal={handleOpenReportModal}
                        />
                      </>
                    )}

                    {activeView === 'orders' && (
                      <>
                        <DraftPlanPanel
                          plan={plan}
                          approvals={approvals}
                          onSetApproval={(id, state) =>
                            setApprovals((prev) => ({ ...prev, [id]: state }))
                          }
                          onRequestGroundCheck={handleRequestGroundCheck}
                          onSelectSegment={handleLocateSegmentOnMap}
                          activeCheckSegmentIds={activeCheckSegmentIds}
                        />
                        <UrgentSheltersPanel
                          plan={plan}
                          selectedShelterId={selectedShelterId}
                          onSelectShelter={(id) => {
                            setActiveView('situation-room');
                            handleSelectShelter(id);
                            triggerHighlight(id);
                          }}
                        />
                      </>
                    )}

                    {activeView === 'inventory' && (
                      <>
                        <SupplyFlowChart plan={plan} />
                        <DepotFleetPanel plan={plan} />
                      </>
                    )}

                    {activeView === 'agents' && (
                      <AgentSwarmSection
                        briefs={plan.specialistBriefs}
                        pulseKey={pulseKey}
                      />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Bottom Expandable Mission Timeline */}
            <div className="mb-[52px] lg:mb-0 shrink-0">
              <TimelineControlPanel
                currentIndex={timelineIndex}
                isPlaying={isPlaying}
                onScrub={(idx) => handleScrubTimeline(idx, true)}
                onTogglePlay={handleSimulateFlood}
              />
            </div>
          </main>
        </div>

        {/* Severity-Coded Transient Alert Toast */}
        <ToastOverlay
          changeAlert={changeAlert}
          plan={plan}
          activeCheckSegmentIds={activeCheckSegmentIds}
          onDismiss={() => setChangeAlert(null)}
          onFocusLocation={handleLocateSegmentOnMap}
          onRequestGroundCheck={handleRequestGroundCheck}
        />

        <ReportModal
          isOpen={reportModalOpen}
          initialSegmentId={modalSegmentId}
          onClose={() => setReportModalOpen(false)}
          onSubmitReport={applyNewReport}
        />
      </div>
    </MotionConfig>
  );
}
