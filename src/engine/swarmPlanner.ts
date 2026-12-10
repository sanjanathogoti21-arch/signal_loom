import {
  DEFAULT_SCENARIO_CONTEXT,
  DEPOT_SEED,
  INITIAL_REPORTS_SEED,
  ROAD_SEGMENTS_SEED,
  SCENARIO_META,
  SHELTERS_SEED,
  TIMELINE_EVENTS,
  VEHICLES_SEED,
} from '../data/eastbankSeed';
import {
  ComputedPlan,
  DraftDelivery,
  EvaluatedSegment,
  FieldReport,
  PlanChangeAlert,
  RoadSegment,
  ScenarioContext,
  SegmentSafety,
  Shelter,
  SpecialistBrief,
  SupplyAllocation,
  Vehicle,
  VehicleRuntimeStatus,
} from '../types/logistics';

export function formatAgeMinutes(ageMinutes: number): string {
  if (ageMinutes <= 0) return 'Just now (0m ago)';
  if (ageMinutes < 60) return `${ageMinutes}m ago`;
  const hrs = Math.floor(ageMinutes / 60);
  const mins = ageMinutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m ago` : `${hrs}h ago`;
}

export function evaluateSegments(reports: FieldReport[]): Record<string, EvaluatedSegment> {
  const result: Record<string, EvaluatedSegment> = {};

  for (const segment of ROAD_SEGMENTS_SEED) {
    const segReports = reports
      .filter((r) => r.segmentId === segment.id)
      .sort((a, b) => a.ageMinutes - b.ageMinutes);

    const latest = segReports[0];
    const hasConflict = segReports.some((r) => Boolean(r.conflictWithId) || Boolean(r.superseded));

    if (!latest) {
      result[segment.id] = {
        segment,
        safety: 'uncertain',
        latestReport: {
          id: `missing-${segment.id}`,
          segmentId: segment.id,
          condition: 'caution',
          source: 'No report on file',
          sourceTrust: 'citizen',
          ageMinutes: 999,
          timestampLabel: 'Unknown',
          summary: 'No recent observation recorded.',
        },
        isStale: true,
        hasConflict: false,
        reason: 'No field observation recorded.',
      };
      continue;
    }

    const isStale = latest.ageMinutes > SCENARIO_META.staleThresholdMinutes;
    let safety: SegmentSafety = 'confirmed';
    let reason = `Confirmed ${latest.condition} by ${latest.source} (${formatAgeMinutes(latest.ageMinutes)}).`;

    if (latest.condition === 'blocked') {
      safety = 'blocked';
      reason = `Blocked per ${latest.source} (${formatAgeMinutes(latest.ageMinutes)}).`;
    } else if (latest.condition === 'caution' || isStale || latest.sourceTrust === 'citizen') {
      safety = 'uncertain';
      if (isStale && latest.condition === 'open') {
        reason = `Stale "open" report (${formatAgeMinutes(latest.ageMinutes)} from ${latest.source}) while river is rising.`;
      } else if (latest.sourceTrust === 'citizen') {
        reason = `Unverified ${latest.source} report (${formatAgeMinutes(latest.ageMinutes)}): ${latest.summary}`;
      } else {
        reason = `Caution reported (${formatAgeMinutes(latest.ageMinutes)} by ${latest.source}).`;
      }
    }

    result[segment.id] = {
      segment,
      safety,
      latestReport: latest,
      isStale,
      hasConflict,
      reason,
    };
  }

  return result;
}

interface PathResult {
  reachable: boolean;
  segmentIds: string[];
  nodeIds: string[];
  totalMinutes: number;
  safety: SegmentSafety;
  uncertainSegmentIds: string[];
  blockedSegmentNames: string[];
}

function findBestPath(
  startNodeId: string,
  endNodeId: string,
  evaluatedSegments: Record<string, EvaluatedSegment>,
  vehicle: Vehicle
): PathResult {
  const adjacency: Record<string, Array<{ to: string; segment: RoadSegment; weight: number }>> = {};

  for (const evalSeg of Object.values(evaluatedSegments)) {
    const { segment, safety } = evalSeg;
    if (safety === 'blocked') continue;
    // Standard van cannot traverse a caution / standing-water segment without confirmation
    if (
      vehicle.clearance === 'standard' &&
      evalSeg.latestReport.condition === 'caution'
    ) {
      continue;
    }

    // Small penalty for uncertain routes so confirmed routes win if comparable
    const uncertaintyPenalty = safety === 'uncertain' ? 4 : 0;
    const weight = segment.travelMinutes + uncertaintyPenalty;

    if (!adjacency[segment.fromNodeId]) adjacency[segment.fromNodeId] = [];
    if (!adjacency[segment.toNodeId]) adjacency[segment.toNodeId] = [];

    adjacency[segment.fromNodeId].push({ to: segment.toNodeId, segment, weight });
    adjacency[segment.toNodeId].push({ to: segment.fromNodeId, segment, weight });
  }

  const dist: Record<string, number> = { [startNodeId]: 0 };
  const prev: Record<string, { nodeId: string; segment: RoadSegment } | undefined> = {};
  const visited = new Set<string>();
  const queue = new Set<string>([startNodeId]);

  while (queue.size > 0) {
    let current: string | null = null;
    for (const node of queue) {
      if (current === null || (dist[node] ?? Infinity) < (dist[current] ?? Infinity)) {
        current = node;
      }
    }
    if (!current || current === endNodeId) break;
    queue.delete(current);
    visited.add(current);

    for (const edge of adjacency[current] ?? []) {
      if (visited.has(edge.to)) continue;
      const alt = (dist[current] ?? Infinity) + edge.weight;
      if (alt < (dist[edge.to] ?? Infinity)) {
        dist[edge.to] = alt;
        prev[edge.to] = { nodeId: current, segment: edge.segment };
        queue.add(edge.to);
      }
    }
  }

  if (dist[endNodeId] === undefined) {
    const blockedNames = Object.values(evaluatedSegments)
      .filter((e) => e.safety === 'blocked')
      .map((e) => e.segment.name);

    return {
      reachable: false,
      segmentIds: [],
      nodeIds: [],
      totalMinutes: 0,
      safety: 'blocked',
      uncertainSegmentIds: [],
      blockedSegmentNames: blockedNames,
    };
  }

  const segmentIds: string[] = [];
  const nodeIds: string[] = [endNodeId];
  let cursor = endNodeId;
  while (cursor !== startNodeId && prev[cursor]) {
    const step = prev[cursor]!;
    segmentIds.unshift(step.segment.id);
    nodeIds.unshift(step.nodeId);
    cursor = step.nodeId;
  }

  const totalMinutes = segmentIds.reduce(
    (sum, id) => sum + evaluatedSegments[id].segment.travelMinutes,
    0
  );
  const uncertainSegmentIds = segmentIds.filter(
    (id) => evaluatedSegments[id].safety === 'uncertain'
  );
  const safety: SegmentSafety = uncertainSegmentIds.length > 0 ? 'uncertain' : 'confirmed';

  return {
    reachable: true,
    segmentIds,
    nodeIds,
    totalMinutes,
    safety,
    uncertainSegmentIds,
    blockedSegmentNames: [],
  };
}

function allocateSuppliesForShelter(
  shelter: Shelter,
  available: SupplyAllocation,
  maxItems: number
): SupplyAllocation {
  let remainingCap = maxItems;

  // Prioritize Medical Kits first, then Water, then Blankets
  const medicalKits = Math.min(shelter.needs.medicalKits, available.medicalKits, remainingCap);
  remainingCap -= medicalKits;

  const water = Math.min(shelter.needs.water, available.water, remainingCap);
  remainingCap -= water;

  const blankets = Math.min(shelter.needs.blankets, available.blankets, remainingCap);

  return { water, medicalKits, blankets };
}

function sumCargo(cargo: SupplyAllocation): number {
  return cargo.water + cargo.medicalKits + cargo.blankets;
}

export function buildTimelineSnapshot(targetIndex: number): {
  reports: FieldReport[];
  context: ScenarioContext;
  alert: PlanChangeAlert | null;
} {
  const clamped = Math.max(0, Math.min(TIMELINE_EVENTS.length - 1, targetIndex));
  const elapsedMinutes = clamped * 15;

  let reports: FieldReport[] = INITIAL_REPORTS_SEED.map((r) => ({
    ...r,
    ageMinutes: r.ageMinutes + elapsedMinutes,
  }));

  let vehicleStatuses: Record<string, VehicleRuntimeStatus> = {
    ...DEFAULT_SCENARIO_CONTEXT.vehicleStatuses,
  };

  let prevAlert: PlanChangeAlert | null = null;
  let runningPlan = computeSwarmPlan(reports, undefined, {
    ...DEFAULT_SCENARIO_CONTEXT,
    vehicleStatuses,
  });

  for (let i = 1; i <= clamped; i++) {
    const evt = TIMELINE_EVENTS[i];
    const remainingMinutesToTarget = (clamped - i) * 15;

    if (evt.vehicleOverrides) {
      vehicleStatuses = { ...vehicleStatuses, ...evt.vehicleOverrides };
    }

    if (evt.addedReport) {
      const repId = `tl-${evt.id}`;
      const newRep: FieldReport = {
        ...evt.addedReport,
        id: repId,
        ageMinutes: remainingMinutesToTarget,
      };
      reports = [
        newRep,
        ...reports.map((r) =>
          r.segmentId === newRep.segmentId && !r.superseded
            ? { ...r, superseded: true, conflictWithId: repId }
            : r
        ),
      ];
    }

    const stepCtx: ScenarioContext = {
      currentClock: evt.timeLabel,
      riverStage: evt.riverStage,
      weatherNote: evt.weatherNote,
      vehicleStatuses,
    };

    const nextPlan = computeSwarmPlan(reports, runningPlan, stepCtx);
    if (i === clamped) {
      if (evt.category === 'fleet' && evt.vehicleOverrides?.v2 && !evt.vehicleOverrides.v2.operational) {
        prevAlert = {
          title: `Timeline ${evt.timeLabel}: ${evt.title}`,
          affectedDelivery: 'Delivery #2 (V-2 Sprinter Van → Riverside Elementary)',
          revisedRecommendation:
            'V-2 is out of service. Concentrate remaining fleet capacity (V-1) on #1 Urgent St. Jude and request mutual-aid replacement van for Riverside.',
          explanation: evt.summary,
          requiresGroundCheck: nextPlan.hasUncertainActiveRoute,
          targetSegmentId: nextPlan.uncertainActiveSegmentIds[0],
        };
      } else if (evt.category === 'weather') {
        prevAlert = {
          title: `Timeline ${evt.timeLabel}: ${evt.title}`,
          affectedDelivery: 'Eastbank Causeway Rd detour margin reduced',
          revisedRecommendation:
            'Flash runoff raised standing water on Eastbank Causeway Rd to 11 in (standard vans prohibited; high-axle V-1 requires caution).',
          explanation: evt.summary,
          requiresGroundCheck: nextPlan.hasUncertainActiveRoute,
          targetSegmentId: nextPlan.uncertainActiveSegmentIds[0],
        };
      } else if (evt.addedReport) {
        prevAlert = describePlanTransition(runningPlan, nextPlan, reports[0]);
      }
    }
    runningPlan = nextPlan;
  }

  const finalEvt = TIMELINE_EVENTS[clamped];
  return {
    reports,
    context: {
      currentClock: finalEvt.timeLabel,
      riverStage: finalEvt.riverStage,
      weatherNote: finalEvt.weatherNote,
      vehicleStatuses,
    },
    alert: prevAlert,
  };
}

export function computeSwarmPlan(
  reports: FieldReport[],
  previousPlan?: ComputedPlan,
  scenarioContext: ScenarioContext = DEFAULT_SCENARIO_CONTEXT
): ComputedPlan {
  const evaluatedSegments = evaluateSegments(reports);
  const vehicleStatuses = scenarioContext.vehicleStatuses ?? DEFAULT_SCENARIO_CONTEXT.vehicleStatuses;

  // 1. Needs Triage Agent: deterministic urgency & acuity ranking
  const urgencyScore: Record<Shelter['urgency'], number> = {
    urgent: 300,
    high: 200,
    moderate: 100,
  };
  const rankedShelters = [...SHELTERS_SEED].sort((a, b) => {
    const scoreA = urgencyScore[a.urgency] + a.evacuees + a.hoursSinceLastDelivery * 5;
    const scoreB = urgencyScore[b.urgency] + b.evacuees + b.hoursSinceLastDelivery * 5;
    return scoreB - scoreA;
  });

  // 2. Supply Matcher & Route Checker working together for Wave 1 (2 vehicles)
  const stockRemaining: SupplyAllocation = { ...DEPOT_SEED.stock };
  const shelterCoverage: Record<string, SupplyAllocation> = {};
  for (const s of SHELTERS_SEED) {
    shelterCoverage[s.id] = { water: 0, medicalKits: 0, blankets: 0 };
  }

  const deliveries: DraftDelivery[] = [];
  const vehicle1 = VEHICLES_SEED[0]; // V-1 Heavy (85 cap, high-axle)
  const vehicle2 = VEHICLES_SEED[1]; // V-2 Sprinter (55 cap, standard)
  const v1Operational = vehicleStatuses[vehicle1.id]?.operational ?? true;
  const v2Operational = vehicleStatuses[vehicle2.id]?.operational ?? true;

  // Assign V-1 (largest, high-axle) to #1 Urgent Shelter (St. Jude)
  const topShelter = rankedShelters[0];
  const v1Path = findBestPath(DEPOT_SEED.nodeId, topShelter.nodeId, evaluatedSegments, vehicle1);
  const v1Cargo = allocateSuppliesForShelter(topShelter, stockRemaining, vehicle1.capacityItems);

  if (v1Operational && v1Path.reachable) {
    stockRemaining.water -= v1Cargo.water;
    stockRemaining.medicalKits -= v1Cargo.medicalKits;
    stockRemaining.blankets -= v1Cargo.blankets;
    shelterCoverage[topShelter.id] = { ...v1Cargo };
  }

  const v1RouteLabel = !v1Operational
    ? 'Vehicle out of service'
    : v1Path.reachable
      ? v1Path.segmentIds.map((id) => evaluatedSegments[id].segment.name).join(' → ')
      : 'No passable road route';

  const v1BaselineEta = 12; // Direct North Span Bridge route
  let v1ActionNote =
    'Route passes through North Span Bridge (report is 3h 40m old). Request ground check or monitor closely before release.';
  if (!v1Operational) {
    v1ActionNote =
      vehicleStatuses[vehicle1.id]?.reason ?? 'V-1 Utility Truck unavailable due to mechanical failure.';
  } else if (!v1Path.reachable) {
    v1ActionNote =
      'All road crossings to Eastbank North are blocked. Escalate to Swiftwater boat transfer or stage cargo at South Mill Landing.';
  } else if (v1Path.safety === 'uncertain') {
    const firstUncertain = evaluatedSegments[v1Path.uncertainSegmentIds[0]];
    if (firstUncertain.segment.id === 'bridge-north') {
      v1ActionNote = `Relies on ${formatAgeMinutes(firstUncertain.latestReport.ageMinutes)} "open" report on North Span Bridge. Request ground check before departure.`;
    } else {
      v1ActionNote = `Detour via ${v1Path.segmentIds.includes('bridge-south') ? 'South Mill Bridge & ' : ''}${firstUncertain.segment.name} adds +${v1Path.totalMinutes - v1BaselineEta} min. Hold at ${firstUncertain.segment.name} pending ground check.`;
    }
  } else {
    v1ActionNote = `Confirmed passable for ${vehicle1.callSign}. Ready for dispatcher approval.`;
  }

  deliveries.push({
    id: 'del-1',
    priorityRank: 1,
    vehicleId: vehicle1.id,
    shelterId: topShelter.id,
    cargo: v1Operational && v1Path.reachable ? v1Cargo : { water: 0, medicalKits: 0, blankets: 0 },
    totalItems: v1Operational && v1Path.reachable ? sumCargo(v1Cargo) : 0,
    whyPrioritized: `Highest acuity (${topShelter.evacuees} evacuees, ${topShelter.hoursSinceLastDelivery}h since resupply, insulin & water critical). Assigned high-axle V-1 (85 cap).`,
    routeSegmentIds: v1Operational ? v1Path.segmentIds : [],
    routeNodeIds: v1Operational ? v1Path.nodeIds : [],
    routeLabel: v1RouteLabel,
    etaMinutes: v1Operational ? v1Path.totalMinutes : 0,
    baselineEtaMinutes: v1BaselineEta,
    routeSafety: !v1Operational ? 'blocked' : v1Path.safety,
    uncertainSegmentIds: v1Operational ? v1Path.uncertainSegmentIds : [],
    blockedReason: !v1Path.reachable
      ? `Blocked on ${v1Path.blockedSegmentNames.join(' & ')}.`
      : undefined,
    vehicleUnavailableReason: !v1Operational
      ? vehicleStatuses[vehicle1.id]?.reason ?? 'Vehicle unavailable'
      : undefined,
    actionNote: v1ActionNote,
    requiresGroundCheck: v1Operational && v1Path.reachable && v1Path.safety === 'uncertain',
    recommendedCheckSegmentId: v1Operational ? v1Path.uncertainSegmentIds[0] : undefined,
  });

  // Assign V-2 (55 cap, standard) to #2 High Shelter (Riverside Elementary)
  const secondShelter = rankedShelters[1];
  const v2Path = findBestPath(DEPOT_SEED.nodeId, secondShelter.nodeId, evaluatedSegments, vehicle2);
  const v2Cargo = allocateSuppliesForShelter(secondShelter, stockRemaining, vehicle2.capacityItems);

  if (v2Operational && v2Path.reachable) {
    stockRemaining.water -= v2Cargo.water;
    stockRemaining.medicalKits -= v2Cargo.medicalKits;
    stockRemaining.blankets -= v2Cargo.blankets;
    shelterCoverage[secondShelter.id] = { ...v2Cargo };
  }

  const v2RouteLabel = !v2Operational
    ? 'Paused — V-2 Sprinter Van out of service'
    : v2Path.reachable
      ? v2Path.segmentIds.map((id) => evaluatedSegments[id].segment.name).join(' → ')
      : 'No passable road route';

  deliveries.push({
    id: 'del-2',
    priorityRank: 2,
    vehicleId: vehicle2.id,
    shelterId: secondShelter.id,
    cargo: v2Operational && v2Path.reachable ? v2Cargo : { water: 0, medicalKits: 0, blankets: 0 },
    totalItems: v2Operational && v2Path.reachable ? sumCargo(v2Cargo) : 0,
    whyPrioritized: !v2Operational
      ? `2nd priority (${secondShelter.evacuees} evacuees incl. 22 infants). Paused pending mutual-aid replacement vehicle after V-2 mechanical breakdown.`
      : `2nd priority (${secondShelter.evacuees} evacuees incl. 22 infants, generator power). Fits V-2 Sprinter (55 cap) via confirmed South Mill Bridge.`,
    routeSegmentIds: v2Operational ? v2Path.segmentIds : [],
    routeNodeIds: v2Operational ? v2Path.nodeIds : [],
    routeLabel: v2RouteLabel,
    etaMinutes: v2Operational ? v2Path.totalMinutes : 0,
    baselineEtaMinutes: 14,
    routeSafety: !v2Operational ? 'blocked' : v2Path.safety,
    uncertainSegmentIds: v2Operational ? v2Path.uncertainSegmentIds : [],
    blockedReason: !v2Path.reachable
      ? `Blocked on ${v2Path.blockedSegmentNames.join(' & ')}.`
      : undefined,
    vehicleUnavailableReason: !v2Operational
      ? vehicleStatuses[vehicle2.id]?.reason ?? 'V-2 mechanical breakdown'
      : undefined,
    actionNote: !v2Operational
      ? `${vehicleStatuses[vehicle2.id]?.reason ?? 'V-2 mechanical failure'}. South Mill Bridge is open, but cargo is held at depot until backup van arrives or V-1 completes Wave 1.`
      : v2Path.safety === 'confirmed'
        ? `Confirmed passable (${formatAgeMinutes(evaluatedSegments['bridge-south'].latestReport.ageMinutes)} by Swiftwater Unit 4). Safe for immediate draft approval.`
        : v2Path.reachable
          ? 'Verify uncertain road segment before releasing standard-clearance V-2.'
          : 'South Mill crossing blocked; hold V-2 at depot.',
    requiresGroundCheck: v2Operational && v2Path.reachable && v2Path.safety === 'uncertain',
    recommendedCheckSegmentId: v2Operational ? v2Path.uncertainSegmentIds[0] : undefined,
  });

  // Deferred shelter (Oakridge Senior Center — Wave 2)
  const thirdShelter = rankedShelters[2];
  const deferredShelters = [
    {
      shelter: thirdShelter,
      reason: !v2Operational
        ? `Queued behind Riverside Elementary for Wave 2 / mutual-aid van (only V-1 active; Oakridge retains 18h water buffer on dry ridge).`
        : `Queued for Wave 2 (both Wave 1 vehicles allocated to higher-acuity shelters; Oakridge has 18h water buffer on dry ridge).`,
      remainingAfterWave1: { ...stockRemaining },
    },
  ];

  const allocatedTotal: SupplyAllocation = {
    water: DEPOT_SEED.stock.water - stockRemaining.water,
    medicalKits: DEPOT_SEED.stock.medicalKits - stockRemaining.medicalKits,
    blankets: DEPOT_SEED.stock.blankets - stockRemaining.blankets,
  };

  const uncertainActiveSegmentIds = Array.from(
    new Set(deliveries.flatMap((d) => d.uncertainSegmentIds))
  );
  const hasUncertainActiveRoute = uncertainActiveSegmentIds.length > 0;

  // Build 4 Specialist Agent Briefs
  const d1 = deliveries[0];
  const d2 = deliveries[1];
  const northEval = evaluatedSegments['bridge-north'];
  const causewayEval = evaluatedSegments['road-causeway'];
  const southEval = evaluatedSegments['bridge-south'];
  const hasRainSquall = scenarioContext.weatherNote.toLowerCase().includes('squall') ||
    scenarioContext.riverStage.includes('15.6') ||
    scenarioContext.riverStage.includes('16.');

  const needsChanged = previousPlan
    ? hasRainSquall && !scenarioContext.weatherNote.toLowerCase().includes('light')
    : false;
  const supplyChanged = previousPlan
    ? previousPlan.allocatedTotal.water !== allocatedTotal.water ||
      previousPlan.allocatedTotal.medicalKits !== allocatedTotal.medicalKits ||
      (previousPlan.vehicleStatuses?.v2?.operational ?? true) !== v2Operational
    : false;
  const routeChanged = previousPlan
    ? previousPlan.deliveries[0]?.routeLabel !== d1.routeLabel ||
      previousPlan.deliveries[0]?.routeSafety !== d1.routeSafety ||
      previousPlan.evaluatedSegments['road-causeway']?.latestReport.id !== causewayEval.latestReport.id
    : false;
  const dispatchChanged = routeChanged || supplyChanged || !v2Operational;

  const specialistBriefs: SpecialistBrief[] = [
    {
      agentId: 'needs-triage',
      agentName: 'Needs Triage',
      roleSummary: 'Ranks shelter urgency by evacuee count, medical fragility, and supply gap',
      headline: hasRainSquall
        ? `Urgency tightened (${scenarioContext.riverStage.split(' ')[0]} river): St. Jude #1`
        : `Priority 1: St. Jude (${topShelter.evacuees}) · Priority 2: Riverside (${secondShelter.evacuees})`,
      recommendation: hasRainSquall
        ? `Rising floodwater (${scenarioContext.riverStage}) increases isolation risk for St. Jude (140 evacuees, insulin low). Riverside (#2, 22 infants) and Oakridge (#3, dry ridge) order unchanged.`
        : `St. Jude Community Hall remains #1 urgent (8h since resupply, insulin/water critical). Riverside ranks #2 (22 infants). Oakridge holds #3 on dry ridge with 18h reserve.`,
      evidenceUsed: `3 shelter logs · ${scenarioContext.riverStage.split('(')[0].trim()}`,
      changedInLastUpdate: needsChanged,
    },
    {
      agentId: 'supply-matcher',
      agentName: 'Supply Matcher',
      roleSummary: 'Packs limited depot stock into active fleet capacity by priority',
      headline: !v2Operational
        ? `Single-truck mode (V-1 only): ${sumCargo(allocatedTotal)} items packed for St. Jude`
        : d1.routeSafety === 'blocked'
          ? `V-1 cargo (${sumCargo(v1Cargo)} items) held at depot; V-2 packs 55 items`
          : `Wave 1 packs ${sumCargo(allocatedTotal)} / 193 depot items (100% Med Kits for Wave 1)`,
      recommendation: !v2Operational
        ? `V-2 Sprinter Van out of service. Dedicates full V-1 capacity (85 items: 40 Water, 14 Med Kits, 31 Blankets) to #1 St. Jude, keeping ${stockRemaining.water}W / ${stockRemaining.medicalKits}M / ${stockRemaining.blankets}B staged at depot for replacement van.`
        : d1.routeSafety === 'blocked'
          ? `St. Jude road access severed; hold V-1 load (40 Water, 14 Med Kits, 31 Blankets) for boat transfer or reassign to Oakridge if Swiftwater takes priority med kits.`
          : `Allocates 100% of requested Med Kits to St. Jude (14) and Riverside (8). Leaves ${stockRemaining.water} Water, ${stockRemaining.medicalKits} Med Kits, ${stockRemaining.blankets} Blankets at depot for Wave 2 (Oakridge).`,
      evidenceUsed: `Depot (80W / 28M / 85B) · ${v2Operational ? '2 active vehicles' : '1 active vehicle (V-2 down)'}`,
      changedInLastUpdate: supplyChanged,
    },
    {
      agentId: 'route-checker',
      agentName: 'Route Checker',
      roleSummary: 'Audits road/bridge report source, age, and vehicle clearance before clearing paths',
      headline:
        d1.routeSafety === 'blocked'
          ? 'Eastbank North severed — North Bridge & Causeway both blocked'
          : d1.routeSafety === 'uncertain' && northEval.safety === 'blocked'
            ? `North Bridge blocked · Detour via Causeway Rd is Uncertain (${d1.etaMinutes} min)`
            : d1.routeSafety === 'confirmed' && northEval.safety === 'blocked'
              ? `Causeway detour verified passable for high-axle V-1 (${d1.etaMinutes} min)`
              : causewayEval.latestReport.source.includes('Hydro Gauge')
                ? `Runoff alert on Causeway Rd (11 in) · North Span still stale`
                : `North Span Bridge Uncertain (${formatAgeMinutes(northEval.latestReport.ageMinutes)}) · South Mill Confirmed`,
      recommendation:
        d1.routeSafety === 'blocked'
          ? `North Span Bridge (${northEval.latestReport.source}) and Eastbank Causeway Rd (${causewayEval.latestReport.source}) are both blocked. South Mill Bridge remains open to Riverside & Oakridge.`
          : northEval.safety === 'blocked'
            ? d1.routeSafety === 'uncertain'
              ? `North Span Bridge closed per ${northEval.latestReport.source}. Reroute V-1 via South Mill Bridge and Causeway Rd (+${d1.etaMinutes - d1.baselineEtaMinutes} min), flagged uncertain due to ${causewayEval.latestReport.source} runoff report.`
              : `North Span Bridge closed; ${causewayEval.latestReport.source} verified Causeway Rd depth (9 in) safe for V-1's 14 in clearance (${d1.etaMinutes} min total).`
            : causewayEval.latestReport.source.includes('Hydro Gauge')
              ? `Heavy rain pushed Causeway Rd to 11 in standing water (standard vans blocked). North Span Bridge remains stale (${formatAgeMinutes(northEval.latestReport.ageMinutes)}).`
              : `South Mill Bridge verified ${formatAgeMinutes(southEval.latestReport.ageMinutes)}. North Span Bridge shows "Open" from ${formatAgeMinutes(northEval.latestReport.ageMinutes)}—too old to trust with rising river levels.`,
      evidenceUsed: `${Object.keys(evaluatedSegments).length} segments · ${scenarioContext.weatherNote.split('·')[0].trim()}`,
      changedInLastUpdate: routeChanged,
    },
    {
      agentId: 'dispatch-coordinator',
      agentName: 'Dispatch Coordinator',
      roleSummary: 'Assembles human-approval draft plan and flags where ground checks are required',
      headline: !v2Operational
        ? hasUncertainActiveRoute
          ? 'V-2 down — Hold Riverside draft & verify Causeway for V-1'
          : 'V-2 down — V-1 St. Jude cleared; request backup van for Riverside'
        : d1.routeSafety === 'blocked'
          ? 'Draft paused for Delivery #1 — recommend Swiftwater boat escalation'
          : hasUncertainActiveRoute
            ? 'Draft ready with Ground Check advisory on Delivery #1'
            : 'Wave 1 Draft Plan cleared — awaiting dispatcher approval',
      recommendation: !v2Operational
        ? hasUncertainActiveRoute
          ? `V-2 mechanical breakdown leaves only V-1. Request ground check on ${evaluatedSegments[uncertainActiveSegmentIds[0]]?.segment.name ?? 'Causeway Rd'} before releasing V-1 to St. Jude, and request mutual-aid van for Riverside.`
          : `Release V-1 (St. Jude, ${d1.etaMinutes} min verified) for immediate human approval. Escalate V-2 breakdown to mutual-aid pool so Riverside Elementary can be covered.`
        : d1.routeSafety === 'blocked'
          ? `Release Delivery #2 (V-2 to Riverside) immediately on confirmed South Mill Bridge. Hold Delivery #1 and draft Swiftwater Unit 4 boat handoff for St. Jude.`
          : hasUncertainActiveRoute
            ? `Release Delivery #2 (V-2 to Riverside, ${d2.etaMinutes} min confirmed). Flag Delivery #1 (V-1 to St. Jude, ${d1.etaMinutes} min) for a ground check on ${evaluatedSegments[uncertainActiveSegmentIds[0]].segment.name} before committing truck.`
            : `Both Wave 1 routes verified. Dispatcher can approve V-1 (St. Jude, ${d1.etaMinutes} min) and V-2 (Riverside, ${d2.etaMinutes} min) drafts locally.`,
      evidenceUsed: `Clock ${scenarioContext.currentClock} · Human draft approval only`,
      changedInLastUpdate: dispatchChanged,
    },
  ];

  return {
    evaluatedSegments,
    deliveries,
    deferredShelters,
    allocatedTotal,
    remainingDepotStock: stockRemaining,
    shelterCoverage,
    specialistBriefs,
    hasUncertainActiveRoute,
    uncertainActiveSegmentIds,
    vehicleStatuses,
  };
}

export function describePlanTransition(
  prevPlan: ComputedPlan,
  nextPlan: ComputedPlan,
  addedReport: FieldReport
): PlanChangeAlert | null {
  const segName =
    nextPlan.evaluatedSegments[addedReport.segmentId]?.segment.name ?? addedReport.segmentId;
  const prevD1 = prevPlan.deliveries[0];
  const nextD1 = nextPlan.deliveries[0];

  if (addedReport.segmentId === 'bridge-north' && addedReport.condition === 'blocked') {
    return {
      title: `Plan Updated: ${segName} Blocked`,
      affectedDelivery: `Delivery #1 (V-1 Utility Truck → St. Jude Community Hall)`,
      revisedRecommendation:
        nextD1.routeSafety === 'blocked'
          ? 'Road access to St. Jude is blocked on both crossings. Escalate to Swiftwater boat transfer; release Delivery #2 via South Mill Bridge.'
          : `Reroute V-1 via South Mill Bridge → Eastbank Causeway Rd (${nextD1.etaMinutes} min ETA, +${nextD1.etaMinutes - prevD1.etaMinutes} min). Request ground check on Causeway Rd before V-1 enters low dip.`,
      explanation: `${addedReport.source} (${formatAgeMinutes(addedReport.ageMinutes)}) reported ${segName} blocked, superseding the stale 3h 40m County DOT "open" report. Delivery #2 (Riverside Elementary) remains unaffected on confirmed South Mill Bridge.`,
      requiresGroundCheck: nextD1.requiresGroundCheck,
      targetSegmentId: nextD1.recommendedCheckSegmentId,
    };
  }

  if (prevD1.routeLabel !== nextD1.routeLabel || prevD1.routeSafety !== nextD1.routeSafety) {
    return {
      title: `Plan Updated After Report on ${segName}`,
      affectedDelivery: `Delivery #1 (V-1 Utility Truck → St. Jude Community Hall)`,
      revisedRecommendation:
        nextD1.routeSafety === 'blocked'
          ? 'No passable road path remains to St. Jude. Hold V-1 cargo at Central Depot and escalate to Swiftwater Unit 4 boat handoff.'
          : nextD1.routeSafety === 'confirmed'
            ? `Route confirmed passable for V-1 (${nextD1.etaMinutes} min via ${nextD1.routeLabel}). Ready for dispatcher draft approval.`
            : `Updated route: ${nextD1.routeLabel} (${nextD1.etaMinutes} min). Route safety remains uncertain — request ground check.`,
      explanation: `Latest report from ${addedReport.source} (${formatAgeMinutes(addedReport.ageMinutes)}): "${addedReport.summary}". Route Checker recalculated paths for vehicle clearance and report recency.`,
      requiresGroundCheck: nextD1.requiresGroundCheck,
      targetSegmentId: nextD1.recommendedCheckSegmentId,
    };
  }

  return {
    title: `Evidence Logged for ${segName}`,
    affectedDelivery: 'Active Wave 1 route paths unchanged',
    revisedRecommendation: `Current draft routes remain optimal. ${nextPlan.hasUncertainActiveRoute ? 'Uncertain segments still require ground check verification.' : 'All active segments confirmed.'}`,
    explanation: `${addedReport.source} reported ${addedReport.condition} on ${segName}.`,
    requiresGroundCheck: nextPlan.hasUncertainActiveRoute,
    targetSegmentId: nextPlan.uncertainActiveSegmentIds[0],
  };
}
