import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  OctagonX,
  SearchCheck,
  ShieldAlert,
  Truck,
  Wrench,
} from 'lucide-react';
import { SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ApprovalState,
  ComputedPlan,
  DraftDelivery,
  SegmentSafety,
} from '../types/logistics';

interface DraftPlanPanelProps {
  plan: ComputedPlan;
  approvals: Record<string, ApprovalState>;
  onSetApproval: (deliveryId: string, state: ApprovalState) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onSelectSegment: (segmentId: string) => void;
  activeCheckSegmentIds: Set<string>;
}

const SAFETY_META: Record<
  SegmentSafety,
  { label: string; colorClass: string; bgClass: string; Icon: React.FC<{ className?: string }> }
> = {
  confirmed: {
    label: 'Confirmed Passable',
    colorClass: 'text-emerald-300',
    bgClass: 'bg-emerald-500/12 border-emerald-500/35',
    Icon: CheckCircle2,
  },
  uncertain: {
    label: 'Safety Uncertain',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-500/12 border-amber-500/35',
    Icon: AlertTriangle,
  },
  blocked: {
    label: 'Route Blocked',
    colorClass: 'text-rose-300',
    bgClass: 'bg-rose-500/12 border-rose-500/35',
    Icon: OctagonX,
  },
};

export const DraftPlanPanel: React.FC<DraftPlanPanelProps> = ({
  plan,
  approvals,
  onSetApproval,
  onRequestGroundCheck,
  onSelectSegment,
  activeCheckSegmentIds,
}) => {
  const renderDelivery = (delivery: DraftDelivery) => {
    const vehicle = VEHICLES_SEED.find((v) => v.id === delivery.vehicleId)!;
    const shelter = SHELTERS_SEED.find((s) => s.id === delivery.shelterId)!;
    const isVehicleDown = Boolean(delivery.vehicleUnavailableReason);
    const safety = isVehicleDown
      ? {
          label: 'Vehicle Out of Service',
          colorClass: 'text-rose-300',
          bgClass: 'bg-rose-500/12 border-rose-500/35',
          Icon: Wrench,
        }
      : SAFETY_META[delivery.routeSafety];
    const SafetyIcon = safety.Icon;
    const approvalState = approvals[delivery.id] ?? 'draft';
    const etaDelta = delivery.etaMinutes - delivery.baselineEtaMinutes;
    const checkSegId = delivery.recommendedCheckSegmentId;
    const checkAlreadyQueued = checkSegId ? activeCheckSegmentIds.has(checkSegId) : false;
    const loadPct = Math.min(100, Math.round((delivery.totalItems / vehicle.capacityItems) * 100));

    const approvalText =
      approvalState === 'approved-local'
        ? 'Approved (Local Draft)'
        : approvalState === 'held'
          ? 'Held by Dispatcher'
          : 'Awaiting Approval';

    return (
      <article
        key={delivery.id}
        className="p-4 bg-[#0B1426] hover:bg-[#0E1A31] transition-colors space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
              <span className="font-semibold text-[#22D3EE]">
                Priority {delivery.priorityRank}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#E2E8F0]">{vehicle.callSign}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {delivery.totalItems}/{vehicle.capacityItems} items
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
              {shelter.name}
            </h3>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-xs font-semibold shrink-0 ${safety.bgClass} ${safety.colorClass}`}
          >
            <SafetyIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{safety.label}</span>
          </span>
        </div>

        {/* Cargo Allocation & Load Capacity Meter */}
        <div className="bg-[#081020] border border-[#1B2E52] rounded-lg px-3 py-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-tabular text-[#E2E8F0]">
            <span className="text-[#94A3B8] font-sans font-medium">Cargo:</span>
            <span className="font-semibold text-[#67E8F9]">{delivery.cargo.water} Water</span>
            <span aria-hidden="true" className="text-[#27406E]">·</span>
            <span className="font-semibold text-[#5EEAD4]">{delivery.cargo.medicalKits} Med Kits</span>
            <span aria-hidden="true" className="text-[#27406E]">·</span>
            <span className="font-semibold">{delivery.cargo.blankets} Blankets</span>
          </div>
          <div className="h-1.5 w-full bg-[#132240] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#14B8A6] to-[#22D3EE] rounded-full transition-all duration-300"
              style={{ width: `${loadPct}%` }}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Route & ETA */}
        <div className="text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#E2E8F0] min-w-0">
              <Truck className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" aria-hidden="true" />
              <span className="font-medium">{delivery.routeLabel}</span>
            </div>
            {delivery.routeSafety !== 'blocked' && (
              <div className="inline-flex items-center gap-1 font-mono-tabular text-[#F8FAFC] font-semibold shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                <span>{delivery.etaMinutes} min</span>
                {etaDelta > 0 && (
                  <span className="text-amber-300">(+{etaDelta}m detour)</span>
                )}
              </div>
            )}
          </div>

          <p className="text-[#94A3B8] leading-relaxed">
            <span className="font-semibold text-[#E2E8F0]">Rationale: </span>
            {delivery.whyPrioritized}
          </p>

          <p
            className={`leading-relaxed font-medium ${
              delivery.routeSafety === 'blocked'
                ? 'text-rose-300'
                : delivery.routeSafety === 'uncertain'
                  ? 'text-amber-300'
                  : 'text-[#CBD5E1]'
            }`}
          >
            {delivery.actionNote}
          </p>

          {delivery.uncertainSegmentIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {delivery.uncertainSegmentIds.map((segId) => {
                const ev = plan.evaluatedSegments[segId];
                return (
                  <button
                    key={segId}
                    type="button"
                    onClick={() => onSelectSegment(segId)}
                    className="text-xs font-medium text-amber-300 underline decoration-amber-400/50 underline-offset-2 hover:text-amber-200 text-left"
                  >
                    Flagged segment: {ev.segment.name} ({ev.latestReport.source} ·{' '}
                    <span className="font-mono-tabular">
                      {formatAgeMinutes(ev.latestReport.ageMinutes)}
                    </span>
                    )
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Dispatcher Actions */}
        <div className="pt-2.5 border-t border-[#18294A] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {delivery.requiresGroundCheck && checkSegId ? (
              <button
                type="button"
                onClick={() => onRequestGroundCheck(checkSegId)}
                disabled={checkAlreadyQueued}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border border-amber-500/45 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-55 transition-colors whitespace-nowrap"
              >
                <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {checkAlreadyQueued ? 'Ground check queued' : 'Request ground check'}
              </button>
            ) : (
              <span className="text-xs text-[#94A3B8]">{approvalText}</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {approvalState === 'approved-local' ? (
              <>
                <span className="text-xs font-semibold text-emerald-300">
                  Approved locally
                </span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] border border-[#243D6B] bg-[#0E1A33] rounded-md hover:border-[#22D3EE]/50 hover:text-white whitespace-nowrap"
                >
                  Revert
                </button>
              </>
            ) : approvalState === 'held' ? (
              <>
                <span className="text-xs font-semibold text-amber-300">Held</span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] border border-[#243D6B] bg-[#0E1A33] rounded-md hover:border-[#22D3EE]/50 hover:text-white whitespace-nowrap"
                >
                  Resume draft
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'held')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] border border-[#243D6B] bg-[#0E1A33] rounded-md hover:border-[#22D3EE]/50 hover:text-white transition-colors whitespace-nowrap"
                >
                  Hold
                </button>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'approved-local')}
                  disabled={delivery.routeSafety === 'blocked'}
                  className="px-3 py-1.5 text-xs font-semibold text-[#04121E] bg-[#14B8A6] rounded-md hover:bg-[#2DD4BF] disabled:opacity-40 transition-colors whitespace-nowrap"
                >
                  Approve draft
                </button>
              </>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      id="plan-section"
      aria-label="Proposed delivery plan"
      className="cmd-panel rounded-xl overflow-hidden flex flex-col"
    >
      <div className="cmd-panel-header px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Proposed Delivery Plan
          </h2>
          <span className="text-xs font-medium text-[#22D3EE] whitespace-nowrap">
            Human approval required
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-0.5 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
          <span>Draft proposals only — no vehicles dispatched automatically.</span>
        </p>
      </div>

      <div className="divide-y divide-[#1B2E52]">
        {plan.deliveries.map(renderDelivery)}
      </div>

      {/* Wave 2 Deferred Shelter */}
      {plan.deferredShelters.map((item) => (
        <div
          key={item.shelter.id}
          className="px-4 py-3 bg-[#081020] border-t border-[#1B2E52] text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#F8FAFC]">
              Wave 2 Queue · {item.shelter.name}
            </span>
            <span className="text-[#94A3B8] font-mono-tabular">
              {item.shelter.evacuees} residents
            </span>
          </div>
          <p className="text-[#94A3B8] mt-1 leading-relaxed">{item.reason}</p>
        </div>
      ))}
    </section>
  );
};
