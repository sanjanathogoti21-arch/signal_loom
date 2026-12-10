import React from 'react';
import {
  AlertTriangle,
  Clock,
  OctagonX,
  PackageX,
  SearchCheck,
  Wrench,
} from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED } from '../data/eastbankSeed';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import { ComputedPlan } from '../types/logistics';

interface EmergencyAlertsPanelProps {
  plan: ComputedPlan;
  onSelectSegment: (segmentId: string) => void;
  onSelectShelter?: (shelterId: string) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  activeCheckSegmentIds: Set<string>;
}

interface AlertRow {
  id: string;
  severity: 'critical' | 'warning';
  category: string;
  title: string;
  detail: string;
  segmentId?: string;
  shelterId?: string;
  actionLabel?: string;
}

export const EmergencyAlertsPanel: React.FC<EmergencyAlertsPanelProps> = ({
  plan,
  onSelectSegment,
  onSelectShelter,
  onRequestGroundCheck,
  activeCheckSegmentIds,
}) => {
  const alerts: AlertRow[] = [];

  // 1. Blocked crossings or severed access
  for (const ev of Object.values(plan.evaluatedSegments)) {
    if (ev.safety === 'blocked') {
      alerts.push({
        id: `blocked-${ev.segment.id}`,
        severity: 'critical',
        category: 'Route Hazard',
        title: `${ev.segment.name} Blocked`,
        detail: `${ev.latestReport.source} (${formatAgeMinutes(ev.latestReport.ageMinutes)}): ${ev.latestReport.summary}`,
        segmentId: ev.segment.id,
      });
    }
  }

  // 2. Vehicle Breakdown
  if (plan.vehicleStatuses?.v2?.operational === false) {
    alerts.push({
      id: 'v2-breakdown',
      severity: 'critical',
      category: 'Fleet Breakdown',
      title: 'V-2 Sprinter Van Out of Service',
      detail:
        plan.vehicleStatuses.v2.reason ??
        'Mechanical failure paused Delivery #2 to Riverside Elementary.',
    });
  }

  // 3. Delayed / Detour Delivery
  const d1 = plan.deliveries[0];
  if (d1 && d1.etaMinutes > d1.baselineEtaMinutes && d1.routeSafety !== 'blocked') {
    alerts.push({
      id: 'd1-delay',
      severity: 'warning',
      category: 'Delayed Delivery',
      title: `St. Jude Delivery Detoured (+${d1.etaMinutes - d1.baselineEtaMinutes} min)`,
      detail: `Rerouted via ${d1.routeLabel} (${d1.etaMinutes} min ETA instead of ${d1.baselineEtaMinutes} min baseline).`,
      segmentId: d1.uncertainSegmentIds[0],
    });
  }

  // 4. Uncertain / Stale reports on active routes
  for (const segId of plan.uncertainActiveSegmentIds) {
    const ev = plan.evaluatedSegments[segId];
    if (ev) {
      alerts.push({
        id: `uncertain-${segId}`,
        severity: 'warning',
        category: 'Uncertain Report',
        title: `${ev.segment.name} Safety Unverified`,
        detail: ev.reason,
        segmentId: segId,
        actionLabel: 'Request ground check',
      });
    }
  }

  // 5. Urgent shelter request
  const urgentShelter = SHELTERS_SEED.find((s) => s.urgency === 'urgent');
  if (urgentShelter) {
    alerts.push({
      id: 'urgent-shelter',
      severity: 'critical',
      category: 'Urgent Shelter',
      title: `${urgentShelter.name} (${urgentShelter.evacuees} evacuees)`,
      detail: urgentShelter.urgencyNote,
      shelterId: urgentShelter.id,
    });
  }

  // 6. Critical supply shortage
  const totalWaterNeed = SHELTERS_SEED.reduce((s, x) => s + x.needs.water, 0);
  const totalMedNeed = SHELTERS_SEED.reduce((s, x) => s + x.needs.medicalKits, 0);
  const waterGap = Math.max(0, totalWaterNeed - DEPOT_SEED.stock.water);
  const medGap = Math.max(0, totalMedNeed - DEPOT_SEED.stock.medicalKits);
  if (waterGap > 0 || medGap > 0) {
    alerts.push({
      id: 'supply-shortage',
      severity: 'warning',
      category: 'Supply Shortage',
      title: `Depot Deficit: ${waterGap} Water · ${medGap} Med Kits`,
      detail: `Total 3-shelter demand (${totalWaterNeed}W / ${totalMedNeed}M) exceeds depot stock (${DEPOT_SEED.stock.water}W / ${DEPOT_SEED.stock.medicalKits}M).`,
    });
  }

  return (
    <section
      aria-label="Emergency alerts and operational hazards"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-orange-400 shrink-0" aria-hidden="true" />
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            Emergency Alerts
          </h2>
        </div>
        <span className="text-xs font-mono-tabular text-[#94A3B8]">
          {alerts.filter((a) => a.severity === 'critical').length} critical ·{' '}
          {alerts.filter((a) => a.severity === 'warning').length} warnings
        </span>
      </div>

      <div className="divide-y divide-[#1E2B45]">
        {alerts.map((alert) => {
          const isCritical = alert.severity === 'critical';
          const Icon =
            alert.category === 'Fleet Breakdown'
              ? Wrench
              : alert.category === 'Supply Shortage'
                ? PackageX
                : alert.category === 'Delayed Delivery' || alert.category === 'Uncertain Report'
                  ? Clock
                  : isCritical
                    ? OctagonX
                    : AlertTriangle;

          return (
            <div
              key={alert.id}
              className="px-4 py-3 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2.5 text-xs hover:bg-[#162238] transition-colors"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    isCritical ? 'text-red-400' : 'text-amber-400'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`font-semibold ${
                        isCritical ? 'text-red-300' : 'text-amber-300'
                      }`}
                    >
                      {alert.category}
                    </span>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    {alert.segmentId ? (
                      <button
                        type="button"
                        onClick={() => onSelectSegment(alert.segmentId!)}
                        className="font-semibold text-[#F8FAFC] hover:text-sky-300 hover:underline text-left"
                      >
                        {alert.title}
                      </button>
                    ) : alert.shelterId && onSelectShelter ? (
                      <button
                        type="button"
                        onClick={() => onSelectShelter(alert.shelterId!)}
                        className="font-semibold text-[#F8FAFC] hover:text-sky-300 hover:underline text-left"
                      >
                        {alert.title}
                      </button>
                    ) : (
                      <span className="font-semibold text-[#F8FAFC]">
                        {alert.title}
                      </span>
                    )}
                  </div>
                  <p className="text-[#CBD5E1] mt-1 leading-relaxed">
                    {alert.detail}
                  </p>
                </div>
              </div>

              {alert.actionLabel && alert.segmentId && (
                <button
                  type="button"
                  onClick={() => onRequestGroundCheck(alert.segmentId!)}
                  disabled={activeCheckSegmentIds.has(alert.segmentId)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 disabled:opacity-55 transition-colors whitespace-nowrap shrink-0 self-start"
                >
                  <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {activeCheckSegmentIds.has(alert.segmentId)
                    ? 'Check Queued'
                    : alert.actionLabel}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
