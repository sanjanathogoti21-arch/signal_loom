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
  { label: string; colorClass: string; Icon: React.FC<{ className?: string }> }
> = {
  confirmed: {
    label: 'Confirmed Passable',
    colorClass: 'text-[#6EE7B7]',
    Icon: CheckCircle2,
  },
  uncertain: {
    label: 'Safety Uncertain',
    colorClass: 'text-[#FCD34D]',
    Icon: AlertTriangle,
  },
  blocked: {
    label: 'Route Blocked',
    colorClass: 'text-[#FCA5A5]',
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
          colorClass: 'text-[#FCA5A5]',
          Icon: Wrench,
        }
      : SAFETY_META[delivery.routeSafety];
    const SafetyIcon = safety.Icon;
    const approvalState = approvals[delivery.id] ?? 'draft';
    const etaDelta = delivery.etaMinutes - delivery.baselineEtaMinutes;
    const checkSegId = delivery.recommendedCheckSegmentId;
    const checkAlreadyQueued = checkSegId ? activeCheckSegmentIds.has(checkSegId) : false;

    const approvalText =
      approvalState === 'approved-local'
        ? 'Approved (Local Draft)'
        : approvalState === 'held'
          ? 'Held by Dispatcher'
          : 'Awaiting Approval';

    return (
      <article
        key={delivery.id}
        className="p-4 bg-[#101726] space-y-2.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
              <span className="font-semibold text-[#60A5FA]">
                Priority {delivery.priorityRank}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#F1F5F9]">{vehicle.callSign}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {delivery.totalItems}/{vehicle.capacityItems} items
              </span>
            </div>
            <h3 className="text-sm font-semibold text-[#F1F5F9] mt-0.5">
              {shelter.name}
            </h3>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${safety.colorClass}`}
          >
            <SafetyIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{safety.label}</span>
          </span>
        </div>

        {/* Cargo Line */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs bg-[#0D1320] border border-[#223049] rounded-sm px-2.5 py-1.5 tabular-nums text-[#F1F5F9]">
          <span className="text-[#94A3B8] font-medium">Cargo:</span>
          <span className="font-semibold">{delivery.cargo.water} Water</span>
          <span aria-hidden="true" className="text-[#334666]">·</span>
          <span className="font-semibold">{delivery.cargo.medicalKits} Med Kits</span>
          <span aria-hidden="true" className="text-[#334666]">·</span>
          <span className="font-semibold">{delivery.cargo.blankets} Blankets</span>
        </div>

        {/* Route & Rationale */}
        <div className="text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#F1F5F9] min-w-0">
              <Truck className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
              <span className="font-medium">{delivery.routeLabel}</span>
            </div>
            {delivery.routeSafety !== 'blocked' && (
              <div className="inline-flex items-center gap-1 tabular-nums text-[#F1F5F9] font-semibold shrink-0">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                <span>{delivery.etaMinutes} min</span>
                {etaDelta > 0 && (
                  <span className="text-[#FCD34D]">(+{etaDelta}m detour)</span>
                )}
              </div>
            )}
          </div>

          <p className="text-[#94A3B8] leading-relaxed">
            <span className="font-semibold text-[#F1F5F9]">Assignment rationale: </span>
            {delivery.whyPrioritized}
          </p>

          <p
            className={`leading-relaxed font-medium ${
              delivery.routeSafety === 'blocked'
                ? 'text-[#FCA5A5]'
                : delivery.routeSafety === 'uncertain'
                  ? 'text-[#FCD34D]'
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
                    className="text-xs font-medium text-[#FCD34D] underline decoration-[#F59E0B]/60 underline-offset-2 hover:text-[#FDE68A] text-left"
                  >
                    Inspect flagged segment: {ev.segment.name} ({ev.latestReport.source} ·{' '}
                    <span className="tabular-nums">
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
        <div className="pt-2.5 border-t border-[#1A2538] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {delivery.requiresGroundCheck && checkSegId ? (
              <button
                type="button"
                onClick={() => onRequestGroundCheck(checkSegId)}
                disabled={checkAlreadyQueued}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-sm border border-[#B45309] bg-[#21190B] text-[#FCD34D] hover:bg-[#2E220D] disabled:opacity-55 transition-colors whitespace-nowrap"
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
                <span className="text-xs font-semibold text-[#6EE7B7]">
                  Approved locally
                </span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] border border-[#2E4061] bg-[#141D30] rounded-sm hover:bg-[#19253B] whitespace-nowrap"
                >
                  Revert
                </button>
              </>
            ) : approvalState === 'held' ? (
              <>
                <span className="text-xs font-semibold text-[#FCD34D]">Held</span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#F1F5F9] border border-[#2E4061] bg-[#141D30] rounded-sm hover:bg-[#19253B] whitespace-nowrap"
                >
                  Resume draft
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'held')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] border border-[#2E4061] bg-[#141D30] rounded-sm hover:bg-[#19253B] transition-colors whitespace-nowrap"
                >
                  Hold
                </button>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'approved-local')}
                  disabled={delivery.routeSafety === 'blocked'}
                  className="px-3 py-1.5 text-xs font-semibold text-[#0B101B] bg-[#E2E8F0] rounded-sm hover:bg-white disabled:opacity-40 transition-colors whitespace-nowrap"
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
      aria-label="Delivery-plan inspector"
      className="bg-[#101726]"
    >
      <div className="px-4 py-2.5 border-b border-[#223049] bg-[#141D30]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#F1F5F9] tracking-tight">
            Delivery-Plan Inspector
          </h2>
          <span className="text-xs font-medium text-[#60A5FA] whitespace-nowrap">
            Human approval required
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-0.5 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
          <span>Draft proposals only — no vehicles dispatched automatically.</span>
        </p>
      </div>

      <div className="divide-y divide-[#223049]">
        {plan.deliveries.map(renderDelivery)}
      </div>

      {/* Wave 2 Deferred Shelter */}
      {plan.deferredShelters.map((item) => (
        <div
          key={item.shelter.id}
          className="px-4 py-3 bg-[#0D1320] border-t border-[#223049] text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#F1F5F9]">
              Wave 2 Queue · {item.shelter.name}
            </span>
            <span className="text-[#94A3B8] tabular-nums">
              {item.shelter.evacuees} residents
            </span>
          </div>
          <p className="text-[#94A3B8] mt-1 leading-relaxed">{item.reason}</p>
        </div>
      ))}
    </section>
  );
};
