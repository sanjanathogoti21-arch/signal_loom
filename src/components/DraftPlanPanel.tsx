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
    bgClass: 'bg-emerald-500/15 border-emerald-500/40',
    Icon: CheckCircle2,
  },
  uncertain: {
    label: 'Route Safety Uncertain',
    colorClass: 'text-amber-300',
    bgClass: 'bg-amber-500/15 border-amber-500/40',
    Icon: AlertTriangle,
  },
  blocked: {
    label: 'Route Blocked',
    colorClass: 'text-red-300',
    bgClass: 'bg-red-500/15 border-red-500/40',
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
  const renderDeliveryCard = (delivery: DraftDelivery) => {
    const vehicle = VEHICLES_SEED.find((v) => v.id === delivery.vehicleId)!;
    const shelter = SHELTERS_SEED.find((s) => s.id === delivery.shelterId)!;
    const isVehicleDown = Boolean(delivery.vehicleUnavailableReason);
    const safety = isVehicleDown
      ? {
          label: 'Vehicle Out of Service',
          colorClass: 'text-red-300',
          bgClass: 'bg-red-500/15 border-red-500/40',
          Icon: Wrench,
        }
      : SAFETY_META[delivery.routeSafety];
    const SafetyIcon = safety.Icon;
    const approvalState = approvals[delivery.id] ?? 'draft';
    const etaDelta = delivery.etaMinutes - delivery.baselineEtaMinutes;
    const checkSegId = delivery.recommendedCheckSegmentId;
    const checkAlreadyQueued = checkSegId ? activeCheckSegmentIds.has(checkSegId) : false;
    const loadPct = Math.round((delivery.totalItems / vehicle.capacityItems) * 100);

    return (
      <article
        key={delivery.id}
        className="p-3.5 rounded-xl bg-[#111B2E] border border-[#24324D] hover:border-[#364B73] transition-colors space-y-2.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#94A3B8]">
              <span className="font-semibold text-sky-400">
                Priority {delivery.priorityRank}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#F8FAFC]">{vehicle.callSign}</span>
            </div>
            <h3 className="text-sm font-semibold text-[#F8FAFC] mt-0.5">
              {shelter.name}
            </h3>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${safety.bgClass} ${safety.colorClass}`}
          >
            <SafetyIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>{safety.label}</span>
          </span>
        </div>

        {/* Capacity Progress Bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#CBD5E1]">
            <span>Vehicle Load</span>
            <span>
              {delivery.totalItems}/{vehicle.capacityItems} items ({loadPct}%)
            </span>
          </div>
          <div className="h-1.5 w-full bg-[#0B1220] rounded-full overflow-hidden">
            <div
              className={`h-full ${
                isVehicleDown ? 'bg-red-500' : 'bg-sky-400'
              }`}
              style={{ width: `${loadPct}%` }}
            />
          </div>
        </div>

        <p className="text-xs text-[#CBD5E1] leading-relaxed">
          <span className="font-semibold text-[#F8FAFC]">Why prioritized: </span>
          {delivery.whyPrioritized}
        </p>

        {/* Cargo Allocation */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs bg-[#0B1323] border border-[#20304C] rounded-lg px-2.5 py-1.5 font-mono-tabular">
          <span className="text-[#94A3B8]">Cargo:</span>
          <span className="font-semibold text-sky-300">{delivery.cargo.water}W</span>
          <span className="font-semibold text-cyan-300">{delivery.cargo.medicalKits}M</span>
          <span className="font-semibold text-slate-200">{delivery.cargo.blankets}B</span>
        </div>

        {/* Route & ETA */}
        <div className="text-xs space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#F8FAFC]">
              <Truck className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="font-medium">{delivery.routeLabel}</span>
            </div>
            {delivery.routeSafety !== 'blocked' && (
              <div className="inline-flex items-center gap-1 font-mono-tabular text-[#F8FAFC] font-medium">
                <Clock className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
                <span>{delivery.etaMinutes}m</span>
                {etaDelta > 0 && (
                  <span className="text-amber-400">(+{etaDelta}m)</span>
                )}
              </div>
            )}
          </div>

          <p
            className={`leading-relaxed ${
              delivery.routeSafety === 'blocked'
                ? 'text-red-300'
                : delivery.routeSafety === 'uncertain'
                  ? 'text-amber-300'
                  : 'text-[#CBD5E1]'
            }`}
          >
            {delivery.actionNote}
          </p>

          {delivery.uncertainSegmentIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 pt-0.5">
              {delivery.uncertainSegmentIds.map((segId) => {
                const ev = plan.evaluatedSegments[segId];
                return (
                  <button
                    key={segId}
                    type="button"
                    onClick={() => onSelectSegment(segId)}
                    className="underline decoration-amber-400/70 underline-offset-2 hover:text-amber-200 text-left"
                  >
                    Flagged: {ev.segment.name} ({ev.latestReport.source} ·{' '}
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

        {/* Dispatcher Draft Controls */}
        <div className="pt-2 border-t border-[#1E2B45] flex flex-wrap items-center justify-between gap-2">
          <div>
            {delivery.requiresGroundCheck && checkSegId && (
              <button
                type="button"
                onClick={() => onRequestGroundCheck(checkSegId)}
                disabled={checkAlreadyQueued}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {checkAlreadyQueued ? 'Check queued' : 'Request ground check'}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {approvalState === 'approved-local' ? (
              <>
                <span className="text-xs font-semibold text-emerald-400">
                  Approved locally
                </span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-[#F8FAFC] border border-[#33486B] bg-[#182640] rounded-lg whitespace-nowrap"
                >
                  Revert to draft
                </button>
              </>
            ) : approvalState === 'held' ? (
              <>
                <span className="text-xs font-semibold text-amber-400">Held</span>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'draft')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] border border-[#33486B] bg-[#182640] rounded-lg hover:bg-[#1E2E4A] whitespace-nowrap"
                >
                  Resume draft
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'held')}
                  className="px-2.5 py-1.5 text-xs font-medium text-[#CBD5E1] border border-[#33486B] bg-[#182640] rounded-lg hover:bg-[#1E2E4A] hover:text-[#F8FAFC] transition-colors whitespace-nowrap"
                >
                  Hold
                </button>
                <button
                  type="button"
                  onClick={() => onSetApproval(delivery.id, 'approved-local')}
                  disabled={delivery.routeSafety === 'blocked'}
                  className="px-2.5 py-1.5 text-xs font-semibold text-[#0B1220] bg-sky-400 rounded-lg hover:bg-sky-300 disabled:opacity-45 transition-colors whitespace-nowrap"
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

  // Partition deliveries into Kanban lanes
  const needsVerificationOrHeld = plan.deliveries.filter((d) => {
    const st = approvals[d.id] ?? 'draft';
    if (st === 'approved-local') return false;
    return st === 'held' || d.routeSafety !== 'confirmed' || Boolean(d.vehicleUnavailableReason);
  });
  const readyForApproval = plan.deliveries.filter((d) => {
    const st = approvals[d.id] ?? 'draft';
    return st === 'draft' && d.routeSafety === 'confirmed' && !d.vehicleUnavailableReason;
  });
  const approvedLocal = plan.deliveries.filter(
    (d) => (approvals[d.id] ?? 'draft') === 'approved-local'
  );

  const lanes = [
    {
      id: 'verification',
      title: 'Needs Verification / Held',
      count: needsVerificationOrHeld.length,
      tone: 'text-amber-300',
      empty: 'No blocked, uncertain, or held deliveries.',
      items: needsVerificationOrHeld,
    },
    {
      id: 'ready',
      title: 'Ready for Approval',
      count: readyForApproval.length,
      tone: 'text-sky-300',
      empty: 'No confirmed Wave 1 orders awaiting approval.',
      items: readyForApproval,
    },
    {
      id: 'approved',
      title: 'Approved (Local Draft)',
      count: approvedLocal.length,
      tone: 'text-emerald-300',
      empty: 'Approve a verified Wave 1 draft to stage dispatch locally.',
      items: approvedLocal,
    },
  ];

  return (
    <section
      id="plan-section"
      aria-label="Relief operations Kanban delivery board"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden flex flex-col shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Relief Operations — Draft Delivery Plan
          </h2>
          <span className="text-xs font-medium text-sky-400">
            Human approval required
          </span>
        </div>
        <p className="text-xs text-[#94A3B8] mt-0.5 flex items-center gap-1.5">
          <ShieldAlert className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
          <span>Draft proposals only — no drivers contacted or supplies dispatched.</span>
        </p>
      </div>

      {/* Kanban Lanes */}
      <div className="p-4 grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-3.5 bg-[#0B1323]">
        {lanes.map((lane) => (
          <div
            key={lane.id}
            className="rounded-xl border border-[#20304C] bg-[#0E1729] p-3 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E2B45]">
              <h3 className={`text-xs font-semibold ${lane.tone}`}>{lane.title}</h3>
              <span className="font-mono-tabular text-xs font-semibold text-[#94A3B8]">
                {lane.count}
              </span>
            </div>

            {lane.items.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-[#64748B] border border-dashed border-[#24324D] rounded-lg">
                {lane.empty}
              </div>
            ) : (
              <div className="space-y-3">{lane.items.map(renderDeliveryCard)}</div>
            )}
          </div>
        ))}

        {/* Wave 2 Deferred Lane */}
        <div className="rounded-xl border border-[#20304C] bg-[#0E1729] p-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1E2B45]">
            <h3 className="text-xs font-semibold text-[#CBD5E1]">Wave 2 Queue</h3>
            <span className="font-mono-tabular text-xs font-semibold text-[#94A3B8]">
              {plan.deferredShelters.length}
            </span>
          </div>

          {plan.deferredShelters.map((item) => (
            <div
              key={item.shelter.id}
              className="p-3.5 rounded-xl bg-[#111B2E] border border-[#24324D] text-xs space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[#F8FAFC]">
                  {item.shelter.name}
                </span>
                <span className="text-[#94A3B8] font-mono-tabular shrink-0">
                  {item.shelter.evacuees} residents
                </span>
              </div>
              <p className="text-[#CBD5E1] leading-relaxed">{item.reason}</p>
              <div className="pt-2 border-t border-[#1E2B45] font-mono-tabular text-[#94A3B8]">
                Needs: {item.shelter.needs.water}W · {item.shelter.needs.medicalKits}M ·{' '}
                {item.shelter.needs.blankets}B
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
