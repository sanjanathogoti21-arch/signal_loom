import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileWarning,
  OctagonX,
  SearchCheck,
  X,
} from 'lucide-react';
import { SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ApprovalState,
  ComputedPlan,
  FieldReport,
  GroundCheckTask,
} from '../types/logistics';
import { EmergencyAlertsPanel } from './EmergencyAlertsPanel';
import { EvidenceAndChecks } from './EvidenceAndChecks';
import { UrgentSheltersPanel } from './ResourcesAndShelters';

interface IncidentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  plan: ComputedPlan;
  reports: FieldReport[];
  groundChecks: GroundCheckTask[];
  approvals: Record<string, ApprovalState>;
  selectedShelterId: string | null;
  activeCheckSegmentIds: Set<string>;
  onSetApproval: (deliveryId: string, state: ApprovalState) => void;
  onSelectSegment: (segmentId: string) => void;
  onSelectShelter: (shelterId: string) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onResolveGroundCheck: (taskId: string, outcome: 'passable' | 'blocked') => void;
  onOpenReportModal: (segmentId?: string) => void;
  onHighlightLocation?: (locationId: string) => void;
}

type DrawerTab = 'alerts' | 'shelters' | 'evidence';

export const IncidentDrawer: React.FC<IncidentDrawerProps> = ({
  isOpen,
  onClose,
  plan,
  reports,
  groundChecks,
  approvals,
  selectedShelterId,
  activeCheckSegmentIds,
  onSetApproval,
  onSelectSegment,
  onSelectShelter,
  onRequestGroundCheck,
  onResolveGroundCheck,
  onOpenReportModal,
  onHighlightLocation,
}) => {
  const [tab, setTab] = useState<DrawerTab>('alerts');

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Collapsible incident and dispatch drawer"
      className="w-full lg:absolute lg:inset-y-0 lg:right-0 lg:w-[376px] xl:w-[400px] shrink-0 bg-[#0B1424]/95 backdrop-blur-md border-t lg:border-t-0 lg:border-l border-[#20304C] flex flex-col max-h-none lg:max-h-full overflow-hidden z-30 shadow-2xl"
    >
      {/* Drawer Header & Segmented Tabs */}
      <div className="px-3.5 py-2.5 border-b border-[#20304C] bg-[#0B1323]/95 flex items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center p-0.5 bg-[#070D19] rounded-lg border border-[#24324D] overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('alerts')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'alerts'
                ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Alerts & Drafts</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('shelters')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'shelters'
                ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Shelters</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('evidence')}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'evidence'
                ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                : 'text-[#94A3B8] hover:text-[#F8FAFC]'
            }`}
          >
            <FileWarning className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Evidence ({reports.filter((r) => !r.superseded).length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse incident drawer"
          className="inline-flex p-1.5 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#182640] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Drawer Content */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'alerts' && (
          <>
            {/* Quick Human Draft Approval Queue */}
            <section
              aria-label="Wave 1 draft delivery approvals"
              className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 border-b border-[#24324D] bg-[#0F172A] flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">
                  Wave 1 Draft Approvals
                </h2>
                <span className="text-[11px] font-medium text-sky-400">
                  Human gate required
                </span>
              </div>

              <div className="divide-y divide-[#1E2B45]">
                {plan.deliveries.map((delivery) => {
                  const vehicle = VEHICLES_SEED.find((v) => v.id === delivery.vehicleId)!;
                  const shelter = SHELTERS_SEED.find((s) => s.id === delivery.shelterId)!;
                  const approvalState = approvals[delivery.id] ?? 'draft';
                  const checkSegId = delivery.recommendedCheckSegmentId;
                  const checkQueued = checkSegId ? activeCheckSegmentIds.has(checkSegId) : false;

                  return (
                    <div key={delivery.id} className="p-3 text-xs space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#F8FAFC] truncate">
                            {shelter.name}
                          </div>
                          <div className="text-[#94A3B8] font-mono-tabular mt-0.5">
                            P{delivery.priorityRank} · {vehicle.callSign} · {delivery.totalItems}/{vehicle.capacityItems} items
                          </div>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-semibold shrink-0 ${
                            delivery.routeSafety === 'blocked'
                              ? 'text-red-300 bg-red-500/15 border-red-500/40'
                              : delivery.routeSafety === 'uncertain'
                                ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
                                : 'text-emerald-300 bg-emerald-500/15 border-emerald-500/40'
                          }`}
                        >
                          {delivery.routeSafety === 'blocked' ? (
                            <OctagonX className="w-3 h-3" aria-hidden="true" />
                          ) : delivery.routeSafety === 'uncertain' ? (
                            <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                          )}
                          {delivery.routeSafety === 'blocked'
                            ? 'Blocked'
                            : delivery.routeSafety === 'uncertain'
                              ? 'Uncertain'
                              : 'Confirmed'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[#CBD5E1] bg-[#0B1323] border border-[#20304C] rounded-lg px-2.5 py-1.5">
                        <span className="truncate">{delivery.routeLabel}</span>
                        {delivery.routeSafety !== 'blocked' && (
                          <span className="font-mono-tabular inline-flex items-center gap-1 shrink-0 text-[#F8FAFC]">
                            <Clock className="w-3 h-3 text-[#94A3B8]" aria-hidden="true" />
                            {delivery.etaMinutes}m
                          </span>
                        )}
                      </div>

                      {delivery.uncertainSegmentIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const segId = delivery.uncertainSegmentIds[0];
                            onSelectSegment(segId);
                            onHighlightLocation?.(segId);
                          }}
                          className="text-amber-300 hover:underline text-left block"
                        >
                          Flagged:{' '}
                          {plan.evaluatedSegments[delivery.uncertainSegmentIds[0]]?.segment.name} (
                          {formatAgeMinutes(
                            plan.evaluatedSegments[delivery.uncertainSegmentIds[0]]?.latestReport
                              .ageMinutes ?? 0
                          )}
                          )
                        </button>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {delivery.requiresGroundCheck && checkSegId ? (
                          <button
                            type="button"
                            onClick={() => onRequestGroundCheck(checkSegId)}
                            disabled={checkQueued}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-60 whitespace-nowrap"
                          >
                            <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            {checkQueued ? 'Check queued' : 'Ground check'}
                          </button>
                        ) : (
                          <span />
                        )}

                        <div className="flex items-center gap-1.5">
                          {approvalState === 'approved-local' ? (
                            <>
                              <span className="text-emerald-400 font-semibold">Approved</span>
                              <button
                                type="button"
                                onClick={() => onSetApproval(delivery.id, 'draft')}
                                className="px-2 py-1 rounded-md border border-[#33486B] bg-[#182640] text-[#CBD5E1] hover:text-[#F8FAFC]"
                              >
                                Revert
                              </button>
                            </>
                          ) : approvalState === 'held' ? (
                            <>
                              <span className="text-amber-400 font-semibold">Held</span>
                              <button
                                type="button"
                                onClick={() => onSetApproval(delivery.id, 'draft')}
                                className="px-2 py-1 rounded-md border border-[#33486B] bg-[#182640] text-[#F8FAFC]"
                              >
                                Resume
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onSetApproval(delivery.id, 'held')}
                                className="px-2.5 py-1 rounded-md border border-[#33486B] bg-[#182640] text-[#CBD5E1] hover:text-[#F8FAFC]"
                              >
                                Hold
                              </button>
                              <button
                                type="button"
                                onClick={() => onSetApproval(delivery.id, 'approved-local')}
                                disabled={delivery.routeSafety === 'blocked'}
                                className="px-2.5 py-1 rounded-md font-semibold text-[#0B1220] bg-sky-400 hover:bg-sky-300 disabled:opacity-45"
                              >
                                Approve
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Live Emergency Alerts Timeline */}
            <EmergencyAlertsPanel
              plan={plan}
              onSelectSegment={(segId) => {
                onSelectSegment(segId);
                onHighlightLocation?.(segId);
              }}
              onSelectShelter={(shelterId) => {
                onSelectShelter(shelterId);
                onHighlightLocation?.(shelterId);
              }}
              onRequestGroundCheck={onRequestGroundCheck}
              activeCheckSegmentIds={activeCheckSegmentIds}
            />
          </>
        )}

        {tab === 'shelters' && (
          <UrgentSheltersPanel
            plan={plan}
            selectedShelterId={selectedShelterId}
            onSelectShelter={(id) => {
              onSelectShelter(id);
              onHighlightLocation?.(id);
            }}
          />
        )}

        {tab === 'evidence' && (
          <EvidenceAndChecks
            reports={reports}
            plan={plan}
            groundChecks={groundChecks}
            onSelectSegment={(segId) => {
              onSelectSegment(segId);
              onHighlightLocation?.(segId);
            }}
            onRequestGroundCheck={onRequestGroundCheck}
            onResolveGroundCheck={onResolveGroundCheck}
            onOpenReportModal={onOpenReportModal}
          />
        )}
      </div>
    </aside>
  );
};
