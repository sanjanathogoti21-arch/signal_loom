import React from 'react';
import {
  AlertTriangle,
  Building2,
  Package,
  SearchCheck,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { motion } from 'motion/react';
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

  const allocationPct = Math.round(
    ((totalDepotItems - remainingDepotItems) / totalDepotItems) * 100
  );

  return (
    <section
      id="overview-section"
      aria-label="Operational summary"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5"
    >
      {/* 1. Urgent Requests */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="cmd-panel rounded-xl px-4 py-3.5 flex flex-col justify-between hover:border-[#2A497D] transition-colors relative overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-rose-500/80 via-rose-400/50 to-transparent" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">Urgent Requests</span>
          <span className="w-7 h-7 rounded-lg bg-rose-500/12 border border-rose-500/30 flex items-center justify-center shrink-0">
            <Building2 className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {SHELTERS_SEED.length} shelters
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-300 whitespace-nowrap">
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
            {urgentCount} Urgent · St. Jude #1
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-1.5 font-mono-tabular">
          {totalEvacuees} evacuees · {plan.deliveries.length} Wave 1 · {plan.deferredShelters.length} Wave 2
        </p>
      </motion.div>

      {/* 2. Available Vehicles & Dispatch Queue */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.04 }}
        className="cmd-panel rounded-xl px-4 py-3.5 flex flex-col justify-between hover:border-[#2A497D] transition-colors relative overflow-hidden"
      >
        <div
          className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${
            operationalVehicles < VEHICLES_SEED.length
              ? 'from-rose-500/80 via-amber-400/50 to-transparent'
              : 'from-[#22D3EE]/80 via-[#14B8A6]/50 to-transparent'
          }`}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">Available Vehicles</span>
          <span
            className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
              operationalVehicles < VEHICLES_SEED.length
                ? 'bg-rose-500/12 border-rose-500/30 text-rose-300'
                : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
            }`}
          >
            <Truck className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {operationalVehicles}/{VEHICLES_SEED.length} ready
          </span>
          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
              operationalVehicles < VEHICLES_SEED.length
                ? 'text-rose-300'
                : 'text-emerald-300'
            }`}
          >
            <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
            {operationalVehicles < VEHICLES_SEED.length
              ? 'V-2 breakdown'
              : `${approvedLocal} approved · ${pendingApprovals} pending`}
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-1.5">
          {operationalVehicles < VEHICLES_SEED.length
            ? 'V-1 Utility Truck active (85 cap)'
            : 'V-1 Truck (85 cap) · V-2 Van (55 cap)'}
        </p>
      </motion.div>

      {/* 3. Supply Status */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.08 }}
        className="cmd-panel rounded-xl px-4 py-3.5 flex flex-col justify-between hover:border-[#2A497D] transition-colors relative overflow-hidden"
      >
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#14B8A6]/80 via-[#22D3EE]/50 to-transparent" />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">Supply Status</span>
          <span className="w-7 h-7 rounded-lg bg-amber-500/12 border border-amber-500/30 flex items-center justify-center shrink-0">
            <Package className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
          </span>
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {remainingDepotItems}/{totalDepotItems} left
          </span>
          <span className="text-xs font-semibold text-amber-300 whitespace-nowrap font-mono-tabular">
            {totalShortageItems} item deficit ({allocationPct}% staged)
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-1.5 font-mono-tabular">
          Reserve: {plan.remainingDepotStock.water}W · {plan.remainingDepotStock.medicalKits}M ·{' '}
          {plan.remainingDepotStock.blankets}B
        </p>
      </motion.div>

      {/* 4. Reports Needing Verification */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.12 }}
        className="cmd-panel rounded-xl px-4 py-3.5 flex flex-col justify-between hover:border-[#2A497D] transition-colors relative overflow-hidden"
      >
        <div
          className={`absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r ${
            uncertainSegments.length > 0
              ? 'from-amber-400/80 via-amber-500/40 to-transparent'
              : 'from-emerald-400/80 via-teal-400/40 to-transparent'
          }`}
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">
            Reports Needing Verification
          </span>
          <span
            className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${
              uncertainSegments.length > 0
                ? 'bg-amber-500/12 border-amber-500/30 text-amber-300'
                : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
            }`}
          >
            {uncertainSegments.length > 0 ? (
              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </span>
        </div>

        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="font-display text-2xl font-bold text-[#F8FAFC] font-mono-tabular">
            {uncertainSegments.length} flagged
          </span>
          {activeUncertainSeg ? (
            <button
              type="button"
              onClick={() => onInspectSegment?.(activeUncertainSeg.segment.id)}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 hover:underline truncate max-w-[170px]"
            >
              {activeUncertainSeg.segment.name}
            </button>
          ) : (
            <span className="text-xs font-semibold text-emerald-300 whitespace-nowrap">
              Active routes verified
            </span>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
          {activeUncertainSeg ? (
            <>
              <span className="truncate font-mono-tabular">
                {activeUncertainSeg.latestReport.source} ·{' '}
                {formatAgeMinutes(activeUncertainSeg.latestReport.ageMinutes)}
              </span>
              {onRequestGroundCheck && plan.hasUncertainActiveRoute && (
                <button
                  type="button"
                  onClick={() => onRequestGroundCheck(activeUncertainSeg.segment.id)}
                  disabled={isCheckQueued}
                  className="text-xs font-semibold text-[#22D3EE] hover:text-[#67E8F9] hover:underline disabled:text-[#64748B] disabled:no-underline whitespace-nowrap shrink-0"
                >
                  {isCheckQueued ? 'Queued' : 'Request check'}
                </button>
              )}
            </>
          ) : (
            <span>No stale or unverified active crossings</span>
          )}
        </div>
      </motion.div>
    </section>
  );
};
