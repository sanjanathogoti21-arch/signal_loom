import React from 'react';
import {
  AlertTriangle,
  Building2,
  Package,
  SearchCheck,
  Truck,
} from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import { ApprovalState, ComputedPlan } from '../types/logistics';

interface OverviewMetricsProps {
  plan: ComputedPlan;
  approvals?: Record<string, ApprovalState>;
  onInspectSegment?: (segmentId: string) => void;
  onRequestGroundCheck?: (segmentId: string) => void;
  activeCheckSegmentIds?: Set<string>;
}

export const OverviewMetrics: React.FC<OverviewMetricsProps> = ({
  plan,
  approvals = {},
  onInspectSegment,
  onRequestGroundCheck,
  activeCheckSegmentIds,
}) => {
  const totalNeeds = SHELTERS_SEED.reduce(
    (acc, s) => ({
      water: acc.water + s.needs.water,
      medicalKits: acc.medicalKits + s.needs.medicalKits,
      blankets: acc.blankets + s.needs.blankets,
    }),
    { water: 0, medicalKits: 0, blankets: 0 }
  );

  const waterDeficit = Math.max(0, totalNeeds.water - DEPOT_SEED.stock.water);
  const medDeficit = Math.max(0, totalNeeds.medicalKits - DEPOT_SEED.stock.medicalKits);
  const blanketDeficit = Math.max(0, totalNeeds.blankets - DEPOT_SEED.stock.blankets);
  const totalShortageItems = waterDeficit + medDeficit + blanketDeficit;

  const operationalVehicles = VEHICLES_SEED.filter(
    (v) => plan.vehicleStatuses?.[v.id]?.operational !== false
  ).length;

  const totalDepotItems =
    DEPOT_SEED.stock.water + DEPOT_SEED.stock.medicalKits + DEPOT_SEED.stock.blankets;
  const remainingDepotItems =
    plan.remainingDepotStock.water +
    plan.remainingDepotStock.medicalKits +
    plan.remainingDepotStock.blankets;
  const depotRemainingPct = Math.round((remainingDepotItems / totalDepotItems) * 100);

  const totalEvacuees = SHELTERS_SEED.reduce((sum, s) => sum + s.evacuees, 0);
  const urgentCount = SHELTERS_SEED.filter((s) => s.urgency === 'urgent').length;

  const pendingApprovals = plan.deliveries.filter(
    (d) => (approvals[d.id] ?? 'draft') === 'draft' && d.routeSafety !== 'blocked'
  ).length;
  const approvedLocal = plan.deliveries.filter(
    (d) => approvals[d.id] === 'approved-local'
  ).length;

  const uncertainSegments = Object.values(plan.evaluatedSegments).filter(
    (ev) => ev.safety === 'uncertain'
  );
  const activeUncertainSeg = plan.uncertainActiveSegmentIds[0]
    ? plan.evaluatedSegments[plan.uncertainActiveSegmentIds[0]]
    : uncertainSegments[0];

  const isCheckQueued = activeUncertainSeg
    ? activeCheckSegmentIds?.has(activeUncertainSeg.segment.id) ?? false
    : false;

  return (
    <section
      id="overview-section"
      aria-label="Operational summary"
      className="bg-[#0C121F] border-b border-[#1E2A40]"
    >
      <div className="max-w-[1440px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1E2A40]">
        {/* 1. Urgent Needs */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span className="font-medium">Urgent Requests</span>
            <Building2 className="w-3.5 h-3.5 text-[#F87171] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {SHELTERS_SEED.length} shelters
            </span>
            <span className="text-xs font-semibold text-[#FCA5A5] whitespace-nowrap">
              {urgentCount} Urgent · St. Jude #1
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1 tabular-nums">
            {totalEvacuees} evacuees · {plan.deliveries.length} Wave 1 · {plan.deferredShelters.length} Wave 2
          </p>
        </div>

        {/* 2. Response Fleet & Approvals */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span className="font-medium">Available Vehicles</span>
            <Truck
              className={`w-3.5 h-3.5 shrink-0 ${
                operationalVehicles < VEHICLES_SEED.length ? 'text-[#F87171]' : 'text-[#34D399]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {operationalVehicles}/{VEHICLES_SEED.length} ready
            </span>
            <span
              className={`text-xs font-semibold whitespace-nowrap ${
                operationalVehicles < VEHICLES_SEED.length ? 'text-[#FCA5A5]' : 'text-[#34D399]'
              }`}
            >
              {operationalVehicles < VEHICLES_SEED.length
                ? 'V-2 breakdown'
                : `${approvedLocal} approved · ${pendingApprovals} pending`}
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] mt-1">
            {operationalVehicles < VEHICLES_SEED.length
              ? 'V-1 Utility Truck active (85 cap)'
              : 'V-1 Truck (85 cap) · V-2 Van (55 cap)'}
          </p>
        </div>

        {/* 3. Depot Supply Status */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span className="font-medium">Supply Status</span>
            <Package className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {remainingDepotItems}/{totalDepotItems} left
            </span>
            <span className="text-xs font-semibold text-[#FBBF24] whitespace-nowrap tabular-nums">
              {totalShortageItems} item deficit
            </span>
          </div>
          <div className="mt-1.5 space-y-1">
            <div className="h-1 w-full rounded-full bg-[#192338] overflow-hidden" aria-hidden="true">
              <div
                className="h-full bg-[#60A5FA] rounded-full transition-all duration-200"
                style={{ width: `${depotRemainingPct}%` }}
              />
            </div>
            <p className="text-xs text-[#94A3B8] font-mono-data">
              Reserve: {plan.remainingDepotStock.water}W · {plan.remainingDepotStock.medicalKits}M ·{' '}
              {plan.remainingDepotStock.blankets}B
            </p>
          </div>
        </div>

        {/* 4. Reports Needing Verification */}
        <div className="px-4 sm:px-6 py-3.5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span className="font-medium">Reports Needing Verification</span>
            {uncertainSegments.length > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
            ) : (
              <SearchCheck className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
            )}
          </div>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <span className="font-display text-xl font-semibold tracking-tight text-[#F8FAFC] tabular-nums">
              {uncertainSegments.length} flagged
            </span>
            {activeUncertainSeg ? (
              <button
                type="button"
                onClick={() => onInspectSegment?.(activeUncertainSeg.segment.id)}
                className="text-xs font-semibold text-[#FBBF24] hover:text-[#FDE68A] hover:underline truncate max-w-[170px]"
              >
                {activeUncertainSeg.segment.name}
              </button>
            ) : (
              <span className="text-xs font-semibold text-[#34D399] whitespace-nowrap">
                Active routes verified
              </span>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
            {activeUncertainSeg ? (
              <>
                <span className="truncate tabular-nums">
                  {activeUncertainSeg.latestReport.source} ·{' '}
                  {formatAgeMinutes(activeUncertainSeg.latestReport.ageMinutes)}
                </span>
                {onRequestGroundCheck && plan.hasUncertainActiveRoute && (
                  <button
                    type="button"
                    onClick={() => onRequestGroundCheck(activeUncertainSeg.segment.id)}
                    disabled={isCheckQueued}
                    className="text-xs font-semibold text-[#60A5FA] hover:text-[#93C5FD] hover:underline disabled:text-[#64748B] disabled:no-underline whitespace-nowrap shrink-0"
                  >
                    {isCheckQueued ? 'Queued' : 'Request check'}
                  </button>
                )}
              </>
            ) : (
              <span>No stale or unverified active crossings</span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
