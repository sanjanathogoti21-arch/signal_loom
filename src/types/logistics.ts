export type UrgencyLevel = 'urgent' | 'high' | 'moderate';

export type SegmentSafety = 'confirmed' | 'uncertain' | 'blocked';

export type ReportCondition = 'open' | 'caution' | 'blocked';

export type SourceTrust = 'verified' | 'sensor' | 'citizen';

export type SupplyAllocation = {
  water: number;
  medicalKits: number;
  blankets: number;
};

export interface Shelter {
  id: string;
  name: string;
  sector: string;
  evacuees: number;
  urgency: UrgencyLevel;
  urgencyNote: string;
  hoursSinceLastDelivery: number;
  needs: SupplyAllocation;
  nodeId: string;
  x: number;
  y: number;
}

export interface Depot {
  id: string;
  name: string;
  location: string;
  nodeId: string;
  x: number;
  y: number;
  stock: SupplyAllocation;
}

export interface Vehicle {
  id: string;
  callSign: string;
  typeLabel: string;
  capacityItems: number;
  clearance: 'high-axle' | 'standard';
  clearanceNote: string;
  speedLabel: string;
}

export interface MapNode {
  id: string;
  label: string;
  x: number;
  y: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  kind: 'bridge' | 'road';
  fromNodeId: string;
  toNodeId: string;
  travelMinutes: number;
  waypoints?: Array<{ x: number; y: number }>;
  labelOffset?: { dx: number; dy: number };
}

export interface FieldReport {
  id: string;
  segmentId: string;
  condition: ReportCondition;
  source: string;
  sourceTrust: SourceTrust;
  ageMinutes: number;
  timestampLabel: string;
  summary: string;
  superseded?: boolean;
  conflictWithId?: string;
}

export interface EvaluatedSegment {
  segment: RoadSegment;
  safety: SegmentSafety;
  latestReport: FieldReport;
  isStale: boolean;
  hasConflict: boolean;
  reason: string;
}

export interface GroundCheckTask {
  id: string;
  segmentId: string;
  segmentName: string;
  reason: string;
  requestedAtLabel: string;
  status: 'draft-queued' | 'resolved-passable' | 'resolved-blocked';
  assignedUnit: string;
  outcomeNote?: string;
}

export type ApprovalState = 'draft' | 'approved-local' | 'held';

export interface VehicleRuntimeStatus {
  operational: boolean;
  reason?: string;
}

export interface ScenarioContext {
  currentClock: string;
  riverStage: string;
  weatherNote: string;
  vehicleStatuses: Record<string, VehicleRuntimeStatus>;
}

export interface TimelineEvent {
  index: number;
  id: string;
  timeLabel: string;
  shortLabel: string;
  title: string;
  category: 'baseline' | 'weather' | 'infrastructure' | 'fleet' | 'recon';
  summary: string;
  riverStage: string;
  weatherNote: string;
  addedReport?: Omit<FieldReport, 'id'>;
  vehicleOverrides?: Record<string, VehicleRuntimeStatus>;
}

export interface DraftDelivery {
  id: string;
  priorityRank: number;
  vehicleId: string;
  shelterId: string;
  cargo: SupplyAllocation;
  totalItems: number;
  whyPrioritized: string;
  routeSegmentIds: string[];
  routeNodeIds: string[];
  routeLabel: string;
  etaMinutes: number;
  baselineEtaMinutes: number;
  routeSafety: SegmentSafety;
  uncertainSegmentIds: string[];
  blockedReason?: string;
  vehicleUnavailableReason?: string;
  actionNote: string;
  requiresGroundCheck: boolean;
  recommendedCheckSegmentId?: string;
}

export interface SpecialistBrief {
  agentId: 'needs-triage' | 'supply-matcher' | 'route-checker' | 'dispatch-coordinator';
  agentName: string;
  roleSummary: string;
  headline: string;
  recommendation: string;
  evidenceUsed: string;
  changedInLastUpdate: boolean;
}

export interface PlanChangeAlert {
  title: string;
  affectedDelivery: string;
  revisedRecommendation: string;
  explanation: string;
  requiresGroundCheck: boolean;
  targetSegmentId?: string;
}

export interface ComputedPlan {
  evaluatedSegments: Record<string, EvaluatedSegment>;
  deliveries: DraftDelivery[];
  deferredShelters: Array<{
    shelter: Shelter;
    reason: string;
    remainingAfterWave1: SupplyAllocation;
  }>;
  allocatedTotal: SupplyAllocation;
  remainingDepotStock: SupplyAllocation;
  shelterCoverage: Record<string, SupplyAllocation>;
  specialistBriefs: SpecialistBrief[];
  hasUncertainActiveRoute: boolean;
  uncertainActiveSegmentIds: string[];
  vehicleStatuses: Record<string, VehicleRuntimeStatus>;
}
