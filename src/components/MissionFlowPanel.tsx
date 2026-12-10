import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  GitBranch,
  MapPin,
  PackageSearch,
  Radar,
  Route,
  Truck,
  UserCheck,
} from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ApprovalState,
  ComputedPlan,
  FieldReport,
  GroundCheckTask,
  ScenarioContext,
} from '../types/logistics';

interface MissionFlowPanelProps {
  plan: ComputedPlan;
  reports: FieldReport[];
  approvals: Record<string, ApprovalState>;
  groundChecks: GroundCheckTask[];
  scenarioContext: ScenarioContext;
  onSelectSegment: (segmentId: string) => void;
}

interface FlowStep {
  id: string;
  title: string;
  subtitle: string;
  status: 'active' | 'warning' | 'critical' | 'confirmed';
  statusLabel: string;
  Icon: React.FC<{ className?: string }>;
  logs: Array<{ time: string; source: string; text: string; segmentId?: string }>;
}

export const MissionFlowPanel: React.FC<MissionFlowPanelProps> = ({
  plan,
  reports,
  approvals,
  groundChecks,
  scenarioContext,
  onSelectSegment,
}) => {
  const [selectedStepId, setSelectedStepId] = useState<string>('routing');

  const steps: FlowStep[] = useMemo(() => {
    const activeReports = reports.filter((r) => !r.superseded);
    const blockedCount = Object.values(plan.evaluatedSegments).filter(
      (s) => s.safety === 'blocked'
    ).length;
    const uncertainCount = Object.values(plan.evaluatedSegments).filter(
      (s) => s.safety === 'uncertain'
    ).length;

    const totalNeedW = SHELTERS_SEED.reduce((s, x) => s + x.needs.water, 0);
    const totalNeedM = SHELTERS_SEED.reduce((s, x) => s + x.needs.medicalKits, 0);
    const totalNeedB = SHELTERS_SEED.reduce((s, x) => s + x.needs.blankets, 0);

    const approvedCount = plan.deliveries.filter(
      (d) => approvals[d.id] === 'approved-local'
    ).length;
    const heldCount = plan.deliveries.filter(
      (d) => approvals[d.id] === 'held'
    ).length;

    const v2Down = plan.vehicleStatuses?.v2?.operational === false;
    const d1 = plan.deliveries[0];
    const d2 = plan.deliveries[1];

    return [
      {
        id: 'detection',
        title: '1. Detection',
        subtitle: `${activeReports.length} active reports`,
        status: blockedCount > 0 ? 'critical' : uncertainCount > 0 ? 'warning' : 'confirmed',
        statusLabel:
          blockedCount > 0
            ? `${blockedCount} blocked`
            : uncertainCount > 0
              ? `${uncertainCount} flagged`
              : 'All verified',
        Icon: Radar,
        logs: activeReports.slice(0, 5).map((r) => ({
          time: r.timestampLabel,
          source: r.source,
          text: `${plan.evaluatedSegments[r.segmentId]?.segment.name ?? r.segmentId}: ${r.summary} (age ${formatAgeMinutes(r.ageMinutes)})`,
          segmentId: r.segmentId,
        })),
      },
      {
        id: 'supply-check',
        title: '2. Supply Check',
        subtitle: `${DEPOT_SEED.stock.water + DEPOT_SEED.stock.medicalKits + DEPOT_SEED.stock.blankets} items stocked`,
        status: 'warning',
        statusLabel: 'Rationed Wave 1',
        Icon: PackageSearch,
        logs: [
          {
            time: scenarioContext.currentClock,
            source: 'Supply Matcher',
            text: `Depot stock: ${DEPOT_SEED.stock.water}W / ${DEPOT_SEED.stock.medicalKits}M / ${DEPOT_SEED.stock.blankets}B vs. 3-shelter demand (${totalNeedW}W / ${totalNeedM}M / ${totalNeedB}B).`,
          },
          {
            time: scenarioContext.currentClock,
            source: 'Supply Matcher',
            text: `Remaining reserve after Wave 1 draft: ${plan.remainingDepotStock.water}W / ${plan.remainingDepotStock.medicalKits}M / ${plan.remainingDepotStock.blankets}B.`,
          },
        ],
      },
      {
        id: 'order',
        title: '3. Order',
        subtitle: `${plan.deliveries.length} Wave 1 · ${plan.deferredShelters.length} Wave 2`,
        status: 'active',
        statusLabel: 'Prioritized',
        Icon: ClipboardCheck,
        logs: [
          ...plan.deliveries.map((d) => ({
            time: scenarioContext.currentClock,
            source: 'Needs Triage',
            text: `Priority ${d.priorityRank}: ${SHELTERS_SEED.find((s) => s.id === d.shelterId)?.name} — ${d.whyPrioritized}`,
          })),
          ...plan.deferredShelters.map((def) => ({
            time: scenarioContext.currentClock,
            source: 'Needs Triage',
            text: `Wave 2 Deferred: ${def.shelter.name} — ${def.reason}`,
          })),
        ],
      },
      {
        id: 'approval',
        title: '4. Approval',
        subtitle: `${approvedCount}/${plan.deliveries.length} local approved`,
        status:
          approvedCount === plan.deliveries.length
            ? 'confirmed'
            : heldCount > 0 || plan.hasUncertainActiveRoute
              ? 'warning'
              : 'active',
        statusLabel:
          approvedCount === plan.deliveries.length
            ? 'Drafts cleared'
            : 'Human gate',
        Icon: UserCheck,
        logs: plan.deliveries.map((d) => {
          const st = approvals[d.id] ?? 'draft';
          return {
            time: scenarioContext.currentClock,
            source: 'Dispatcher Gate',
            text: `${SHELTERS_SEED.find((s) => s.id === d.shelterId)?.name} (${d.id}): ${
              st === 'approved-local'
                ? 'Approved locally by dispatcher'
                : st === 'held'
                  ? 'Held by dispatcher'
                  : 'Awaiting human draft review'
            }`,
          };
        }),
      },
      {
        id: 'assignment',
        title: '5. Assignment',
        subtitle: v2Down ? '1/2 vehicles active' : '2/2 vehicles staged',
        status: v2Down ? 'critical' : 'confirmed',
        statusLabel: v2Down ? 'V-2 Breakdown' : 'Fleet staged',
        Icon: Truck,
        logs: VEHICLES_SEED.map((v) => {
          const runtime = plan.vehicleStatuses?.[v.id];
          const delivery = plan.deliveries.find((d) => d.vehicleId === v.id);
          return {
            time: scenarioContext.currentClock,
            source: v.callSign,
            text:
              runtime?.operational === false
                ? runtime.reason ?? 'Out of service — mechanical failure'
                : delivery
                  ? `Assigned ${delivery.totalItems}/${v.capacityItems} items (${delivery.cargo.water}W, ${delivery.cargo.medicalKits}M, ${delivery.cargo.blankets}B) — ${v.clearanceNote}`
                  : 'Standby at depot',
          };
        }),
      },
      {
        id: 'routing',
        title: '6. Routing',
        subtitle: plan.hasUncertainActiveRoute ? 'Check needed' : d1?.routeSafety === 'blocked' ? 'North severed' : 'Paths verified',
        status:
          d1?.routeSafety === 'blocked'
            ? 'critical'
            : plan.hasUncertainActiveRoute
              ? 'warning'
              : 'confirmed',
        statusLabel:
          d1?.routeSafety === 'blocked'
            ? 'Detour blocked'
            : plan.hasUncertainActiveRoute
              ? 'Uncertain'
              : 'Confirmed',
        Icon: Route,
        logs: [
          ...plan.deliveries.map((d) => ({
            time: scenarioContext.currentClock,
            source: 'Route Checker',
            text: `${VEHICLES_SEED.find((v) => v.id === d.vehicleId)?.callSign}: ${d.routeLabel} (${d.routeSafety.toUpperCase()}) — ${d.actionNote}`,
            segmentId: d.recommendedCheckSegmentId ?? d.routeSegmentIds[1],
          })),
          ...groundChecks.map((g) => ({
            time: g.requestedAtLabel,
            source: g.assignedUnit,
            text: `Ground Check [${g.status}]: ${g.segmentName} — ${g.outcomeNote ?? g.reason}`,
            segmentId: g.segmentId,
          })),
        ],
      },
      {
        id: 'delivery',
        title: '7. Delivery',
        subtitle:
          d1?.routeSafety === 'blocked'
            ? 'Boat escalation'
            : `${d1?.etaMinutes ?? 0}m / ${d2?.etaMinutes || 'Held'}m ETA`,
        status:
          d1?.routeSafety === 'blocked'
            ? 'critical'
            : v2Down || plan.hasUncertainActiveRoute
              ? 'warning'
              : 'confirmed',
        statusLabel:
          d1?.routeSafety === 'blocked'
            ? 'Boat needed'
            : v2Down
              ? 'Partial Wave 1'
              : 'Staged ETA',
        Icon: MapPin,
        logs: [
          {
            time: scenarioContext.currentClock,
            source: 'Dispatch Coordinator',
            text: `St. Jude ETA: ${d1?.routeSafety === 'blocked' ? 'Road blocked (boat transfer required)' : `${d1?.etaMinutes} min (baseline ${d1?.baselineEtaMinutes} min)`}.`,
          },
          {
            time: scenarioContext.currentClock,
            source: 'Dispatch Coordinator',
            text: `Riverside ETA: ${d2?.vehicleUnavailableReason ? `Paused (${d2.vehicleUnavailableReason})` : `${d2?.etaMinutes} min via ${d2?.routeLabel}`}.`,
          },
        ],
      },
    ];
  }, [plan, reports, approvals, groundChecks, scenarioContext]);

  const activeStep = steps.find((s) => s.id === selectedStepId) ?? steps[0];

  const toneClasses = (status: FlowStep['status'], selected: boolean) => {
    if (status === 'critical') {
      return selected
        ? 'bg-red-950/60 border-red-400 text-red-200'
        : 'bg-red-950/30 border-red-500/40 text-red-200 hover:border-red-400/70';
    }
    if (status === 'warning') {
      return selected
        ? 'bg-amber-950/60 border-amber-400 text-amber-200'
        : 'bg-amber-950/25 border-amber-500/40 text-amber-200 hover:border-amber-400/70';
    }
    if (status === 'confirmed') {
      return selected
        ? 'bg-emerald-950/60 border-emerald-400 text-emerald-200'
        : 'bg-emerald-950/25 border-emerald-500/40 text-emerald-200 hover:border-emerald-400/70';
    }
    return selected
      ? 'bg-sky-950/60 border-sky-400 text-sky-200'
      : 'bg-[#111B2E] border-[#2C4166] text-[#F8FAFC] hover:border-sky-400/60';
  };

  return (
    <section
      id="mission-flow-section"
      aria-label="Operational mission flow pipeline"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Mission Operations Flow
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Click any stage from Detection to Delivery to inspect live derived logs and bottlenecks.
            </p>
          </div>
        </div>
        <span className="text-xs font-mono-tabular text-sky-300">
          Clock {scenarioContext.currentClock} · 7 stages
        </span>
      </div>

      {/* 7-Step Horizontal Pipeline */}
      <div className="p-4 overflow-x-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
          {steps.map((step, index) => {
            const Icon = step.Icon;
            const isSelected = step.id === activeStep.id;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setSelectedStepId(step.id)}
                aria-pressed={isSelected}
                className={`relative text-left p-3 rounded-xl border transition-colors flex flex-col justify-between min-h-[100px] ${toneClasses(
                  step.status,
                  isSelected
                )}`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="text-[11px] font-mono-tabular font-semibold">
                    {step.statusLabel}
                  </span>
                </div>

                <div className="mt-2">
                  <div className="text-xs font-semibold text-[#F8FAFC]">
                    {step.title}
                  </div>
                  <div className="text-[11px] text-[#CBD5E1] mt-0.5 truncate">
                    {step.subtitle}
                  </div>
                </div>

                {index < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block absolute -right-2 top-1/2 -translate-y-1/2 text-[#475569] text-xs font-bold z-10"
                  >
                    →
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Log Inspector */}
      <div className="border-t border-[#24324D] bg-[#0B1323] px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 text-xs">
            {activeStep.status === 'confirmed' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <AlertTriangle
                className={`w-4 h-4 ${
                  activeStep.status === 'critical' ? 'text-red-400' : 'text-amber-400'
                }`}
                aria-hidden="true"
              />
            )}
            <span className="font-semibold text-sm text-[#F8FAFC]">
              {activeStep.title} — Derived Event Log
            </span>
          </div>
          <span className="text-xs text-[#94A3B8] font-mono-tabular">
            {activeStep.logs.length} active entries
          </span>
        </div>

        <div className="divide-y divide-[#1D2B44] border border-[#20304C] rounded-lg bg-[#0F172A]">
          {activeStep.logs.map((entry, idx) => (
            <div
              key={`${activeStep.id}-${idx}`}
              className="px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[#94A3B8]">
                  <span className="font-mono-tabular text-sky-300 font-semibold">
                    {entry.time}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#F8FAFC]">{entry.source}</span>
                </div>
                <p className="text-[#CBD5E1] mt-0.5 leading-relaxed">{entry.text}</p>
              </div>
              {entry.segmentId && (
                <button
                  type="button"
                  onClick={() => onSelectSegment(entry.segmentId!)}
                  className="text-xs font-medium text-sky-400 hover:underline whitespace-nowrap shrink-0 self-start sm:self-center"
                >
                  Focus on Map
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
