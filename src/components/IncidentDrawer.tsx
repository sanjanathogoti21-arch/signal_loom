import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  MapPin,
  OctagonX,
  SearchCheck,
  ShieldAlert,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import { SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ApprovalState,
  ComputedPlan,
  PlanChangeAlert,
} from '../types/logistics';

interface IncidentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  plan: ComputedPlan;
  changeAlert: PlanChangeAlert | null;
  approvals: Record<string, ApprovalState>;
  activeCheckSegmentIds: Set<string>;
  onSelectSegment: (segmentId: string) => void;
  onSelectShelter: (shelterId: string) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onSetApproval: (deliveryId: string, state: ApprovalState) => void;
}

export const IncidentDrawer: React.FC<IncidentDrawerProps> = ({
  isOpen,
  onClose,
  plan,
  changeAlert,
  approvals,
  activeCheckSegmentIds,
  onSelectSegment,
  onSelectShelter,
  onRequestGroundCheck,
  onSetApproval,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const flaggedSegments = Object.values(plan.evaluatedSegments).filter(
    (ev) => ev.safety !== 'confirmed'
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incident-drawer-title"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close incident drawer"
        onClick={onClose}
        className="fixed inset-0 bg-[#020617]/70 backdrop-blur-xs transition-opacity"
      />

      {/* Slide-over Panel */}
      <aside className="relative z-10 w-full max-w-md bg-[#081021] border-l border-[#1E355E] shadow-2xl flex flex-col h-full text-[#E2E8F0]">
        <div className="px-5 py-4 border-b border-[#1B2E52] bg-[#0B152A] flex items-center justify-between gap-3">
          <div>
            <h2
              id="incident-drawer-title"
              className="font-display text-base font-bold text-[#F8FAFC]"
            >
              Incident Brief & Alerts
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Urgent hazards, verification flags, and pending draft orders
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close incident drawer"
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#132240] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          {/* Active Re-plan Alert */}
          {changeAlert && (
            <section className="rounded-lg bg-amber-500/10 border border-amber-500/35 p-3.5 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{changeAlert.title}</span>
              </div>
              <p className="text-[#E2E8F0] leading-relaxed">
                {changeAlert.revisedRecommendation}
              </p>
              {changeAlert.requiresGroundCheck && changeAlert.targetSegmentId && (
                <button
                  type="button"
                  onClick={() => onRequestGroundCheck(changeAlert.targetSegmentId!)}
                  disabled={activeCheckSegmentIds.has(changeAlert.targetSegmentId)}
                  className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 font-semibold hover:bg-amber-500/30 disabled:opacity-55 transition-colors"
                >
                  <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeCheckSegmentIds.has(changeAlert.targetSegmentId)
                    ? 'Ground check queued'
                    : 'Request ground check'}
                </button>
              )}
            </section>
          )}

          {/* Flagged & Blocked Road Segments */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Flagged & Blocked Crossings
              </h3>
              <span className="font-mono-tabular text-[#94A3B8]">
                {flaggedSegments.length} active
              </span>
            </div>

            {flaggedSegments.length === 0 ? (
              <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 p-3 flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>All Eastbank bridges and roads verified open.</span>
              </div>
            ) : (
              <div className="space-y-2">
                {flaggedSegments.map((ev) => {
                  const isBlocked = ev.safety === 'blocked';
                  const isQueued = activeCheckSegmentIds.has(ev.segment.id);
                  return (
                    <div
                      key={ev.segment.id}
                      className={`rounded-lg p-3 border ${
                        isBlocked
                          ? 'bg-rose-500/10 border-rose-500/30'
                          : 'bg-amber-500/10 border-amber-500/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#F8FAFC]">
                          {ev.segment.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isBlocked ? 'text-rose-300' : 'text-amber-300'
                          }`}
                        >
                          {isBlocked ? (
                            <OctagonX className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {isBlocked ? 'Blocked' : 'Uncertain'}
                        </span>
                      </div>
                      <p className="text-[#CBD5E1] mt-1 leading-relaxed">
                        {ev.reason}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectSegment(ev.segment.id);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded bg-[#101C34] border border-[#1E355E] text-[#38BDF8] hover:border-[#22D3EE] transition-colors font-medium"
                        >
                          Focus on map
                        </button>
                        {!isBlocked && (
                          <button
                            type="button"
                            onClick={() => onRequestGroundCheck(ev.segment.id)}
                            disabled={isQueued}
                            className="px-2.5 py-1 rounded bg-amber-500/15 border border-amber-500/35 text-amber-200 hover:bg-amber-500/25 disabled:opacity-55 transition-colors font-medium"
                          >
                            {isQueued ? 'Check queued' : 'Request ground check'}
                          </button>
                        )}
                        <span className="font-mono-tabular text-[#94A3B8] ml-auto">
                          {formatAgeMinutes(ev.latestReport.ageMinutes)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pending Delivery Approvals */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
                Wave 1 Dispatch Queue
              </h3>
              <span className="text-[#22D3EE] font-medium inline-flex items-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                Drafts
              </span>
            </div>

            <div className="space-y-2">
              {plan.deliveries.map((d) => {
                const vehicle = VEHICLES_SEED.find((v) => v.id === d.vehicleId)!;
                const shelter = SHELTERS_SEED.find((s) => s.id === d.shelterId)!;
                const state = approvals[d.id] ?? 'draft';
                const isDown = Boolean(d.vehicleUnavailableReason);

                return (
                  <div
                    key={d.id}
                    className="rounded-lg bg-[#0D182E] border border-[#1B2E52] p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-[#F8FAFC] flex items-center gap-1.5">
                        {isDown ? (
                          <Wrench className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
                        ) : (
                          <Truck className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                        )}
                        <span>
                          {vehicle.callSign} → {shelter.name}
                        </span>
                      </div>
                      <span
                        className={`font-semibold ${
                          state === 'approved-local'
                            ? 'text-emerald-300'
                            : state === 'held'
                              ? 'text-amber-300'
                              : 'text-[#94A3B8]'
                        }`}
                      >
                        {state === 'approved-local'
                          ? 'Approved'
                          : state === 'held'
                            ? 'Held'
                            : 'Pending'}
                      </span>
                    </div>

                    <div className="text-[#94A3B8] font-mono-tabular">
                      {d.routeLabel}
                      {d.routeSafety !== 'blocked' && ` · ${d.etaMinutes} min`}
                    </div>

                    {state === 'draft' && d.routeSafety !== 'blocked' && (
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onSetApproval(d.id, 'approved-local')}
                          className="px-2.5 py-1 rounded bg-[#14B8A6] text-[#04121E] font-semibold hover:bg-[#2DD4BF] transition-colors"
                        >
                          Approve draft
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetApproval(d.id, 'held')}
                          className="px-2.5 py-1 rounded bg-[#101C34] border border-[#1E355E] text-[#CBD5E1] hover:text-white transition-colors"
                        >
                          Hold
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Shelter Priority List */}
          <section className="space-y-2.5">
            <h3 className="font-display text-sm font-semibold text-[#F8FAFC]">
              Shelter Triage
            </h3>
            <div className="space-y-2">
              {SHELTERS_SEED.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onSelectShelter(s.id);
                    onClose();
                  }}
                  className="w-full text-left rounded-lg bg-[#0D182E] border border-[#1B2E52] hover:border-[#22D3EE]/50 p-3 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#F8FAFC] inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                      {s.name}
                    </span>
                    <span
                      className={`font-semibold capitalize ${
                        s.urgency === 'urgent'
                          ? 'text-rose-300'
                          : s.urgency === 'high'
                            ? 'text-amber-300'
                            : 'text-sky-300'
                      }`}
                    >
                      {s.urgency}
                    </span>
                  </div>
                  <p className="text-[#94A3B8] mt-1">{s.urgencyNote}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </aside>
    </div>
  );
};
