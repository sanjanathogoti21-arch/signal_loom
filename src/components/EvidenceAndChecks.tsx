import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  OctagonX,
  Plus,
  SearchCheck,
} from 'lucide-react';
import { formatAgeMinutes } from '../engine/swarmPlanner';
import {
  ComputedPlan,
  FieldReport,
  GroundCheckTask,
} from '../types/logistics';

interface EvidenceAndChecksProps {
  reports: FieldReport[];
  plan: ComputedPlan;
  groundChecks: GroundCheckTask[];
  onSelectSegment: (segmentId: string) => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onResolveGroundCheck: (taskId: string, outcome: 'passable' | 'blocked') => void;
  onOpenReportModal: (segmentId?: string) => void;
}

export const EvidenceAndChecks: React.FC<EvidenceAndChecksProps> = ({
  reports,
  plan,
  groundChecks,
  onSelectSegment,
  onRequestGroundCheck,
  onResolveGroundCheck,
  onOpenReportModal,
}) => {
  const [filter, setFilter] = useState<'all' | 'flagged'>('all');

  const sortedReports = [...reports].sort((a, b) => a.ageMinutes - b.ageMinutes);

  const visibleReports =
    filter === 'all'
      ? sortedReports
      : sortedReports.filter((r) => {
          const ev = plan.evaluatedSegments[r.segmentId];
          return (
            r.condition !== 'open' ||
            r.superseded ||
            (ev && ev.safety !== 'confirmed')
          );
        });

  const activeCheckIds = new Set(
    groundChecks.filter((g) => g.status === 'draft-queued').map((g) => g.segmentId)
  );

  return (
    <section
      id="evidence-section"
      aria-label="Road evidence timeline and ground checks"
      className="divide-y divide-[#1E2A40] bg-[#0F1624]"
    >
      {/* Evidence Timeline */}
      <div>
        <div className="px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
              Evidence Timeline & Source Freshness
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Reports older than 90 minutes or from unverified callers are flagged stale.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-[#0B111D] rounded-md border border-[#1E2A40]">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                  filter === 'all'
                    ? 'bg-[#1D2D49] text-[#F8FAFC] shadow-xs'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                All ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('flagged')}
                className={`px-2.5 py-1 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                  filter === 'flagged'
                    ? 'bg-[#1D2D49] text-[#F8FAFC] shadow-xs'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                Flagged / Stale
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenReportModal()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#E2E8F0] bg-[#141D2F] border border-[#2B3C59] rounded-md hover:bg-[#1A263D] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#94A3B8]" aria-hidden="true" />
              Add report
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#182235] max-h-96 overflow-y-auto">
          {visibleReports.map((report) => {
            const evalSeg = plan.evaluatedSegments[report.segmentId];
            const isStale = report.ageMinutes > 90;
            const isBlocked = report.condition === 'blocked';
            const isCaution = report.condition === 'caution';

            let StatusIcon = CheckCircle2;
            let statusColor = 'text-[#34D399]';
            let statusWord = 'Open';

            if (report.superseded) {
              StatusIcon = AlertTriangle;
              statusColor = 'text-[#64748B]';
              statusWord = 'Superseded';
            } else if (isBlocked) {
              StatusIcon = OctagonX;
              statusColor = 'text-[#F87171]';
              statusWord = 'Blocked';
            } else if (isCaution) {
              StatusIcon = AlertTriangle;
              statusColor = 'text-[#FBBF24]';
              statusWord = 'Caution';
            } else if (isStale || report.sourceTrust === 'citizen') {
              StatusIcon = Clock;
              statusColor = 'text-[#FBBF24]';
              statusWord = 'Stale / Uncertain';
            }

            return (
              <div
                key={report.id}
                className={`px-4 py-3 text-xs transition-colors ${
                  report.superseded
                    ? 'bg-[#0B111D] opacity-65'
                    : 'bg-[#0F1624] hover:bg-[#141D2F]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${statusColor}`} aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onSelectSegment(report.segmentId)}
                      className="font-semibold text-[#F8FAFC] hover:text-[#60A5FA] hover:underline"
                    >
                      {evalSeg?.segment.name ?? report.segmentId}
                    </button>
                    <span aria-hidden="true" className="text-[#334155]">·</span>
                    <span className={`font-semibold ${statusColor}`}>{statusWord}</span>
                  </div>

                  <div className="text-[#94A3B8] font-mono-data">
                    {report.source} · {formatAgeMinutes(report.ageMinutes)}
                  </div>
                </div>

                <p
                  className={`mt-1 leading-relaxed ${
                    report.superseded ? 'line-through text-[#64748B]' : 'text-[#CBD5E1]'
                  }`}
                >
                  {report.summary}
                </p>

                {!report.superseded &&
                  evalSeg?.safety === 'uncertain' &&
                  evalSeg.latestReport.id === report.id && (
                    <div className="mt-1.5">
                      <button
                        type="button"
                        onClick={() => onRequestGroundCheck(report.segmentId)}
                        disabled={activeCheckIds.has(report.segmentId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#FBBF24] hover:text-[#FDE68A] hover:underline disabled:opacity-55"
                      >
                        <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {activeCheckIds.has(report.segmentId)
                          ? 'Ground check queued'
                          : 'Request ground check for this segment'}
                      </button>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ground Check Queue */}
      <div>
        <div className="px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E] flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
              Ground Check Queue
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Scout verification requests for stale or conflicting route reports.
            </p>
          </div>
          <span className="text-xs font-mono-data text-[#94A3B8]">
            {groundChecks.length} logged
          </span>
        </div>

        {groundChecks.length === 0 ? (
          <div className="px-4 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#0F1624]">
            <div className="text-xs">
              <p className="font-semibold text-[#F8FAFC]">
                No ground checks queued yet
              </p>
              <p className="text-[#94A3B8] mt-0.5">
                Queue verification on North Span Bridge (3h 40m old report) or any uncertain detour segment.
              </p>
            </div>
            {plan.hasUncertainActiveRoute && plan.uncertainActiveSegmentIds[0] && (
              <button
                type="button"
                onClick={() => onRequestGroundCheck(plan.uncertainActiveSegmentIds[0])}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border border-[#B45309]/70 bg-[#241B0A] text-[#FDE68A] hover:bg-[#2F230D] transition-colors whitespace-nowrap shrink-0"
              >
                <SearchCheck className="w-3.5 h-3.5 text-[#FBBF24]" aria-hidden="true" />
                Request check on{' '}
                {plan.evaluatedSegments[plan.uncertainActiveSegmentIds[0]].segment.name}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#182235]">
            {groundChecks.map((task) => (
              <div key={task.id} className="px-4 py-3 text-xs bg-[#0F1624]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F8FAFC] text-sm">
                    {task.segmentName}
                  </span>
                  <span
                    className={`font-semibold ${
                      task.status === 'resolved-passable'
                        ? 'text-[#34D399]'
                        : task.status === 'resolved-blocked'
                          ? 'text-[#F87171]'
                          : 'text-[#FBBF24]'
                    }`}
                  >
                    {task.status === 'draft-queued'
                      ? 'Draft Queued'
                      : task.status === 'resolved-passable'
                        ? 'Confirmed Passable'
                        : 'Confirmed Blocked'}
                  </span>
                </div>

                <div className="text-[#94A3B8] mt-0.5 font-mono-data">
                  {task.assignedUnit} · Requested {task.requestedAtLabel}
                </div>
                <p className="text-[#CBD5E1] mt-1 leading-relaxed">{task.reason}</p>

                {task.status === 'draft-queued' ? (
                  <div className="mt-2.5 pt-2 border-t border-[#182235] flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#94A3B8]">
                      Simulate scout outcome:
                    </span>
                    <button
                      type="button"
                      onClick={() => onResolveGroundCheck(task.id, 'passable')}
                      className="px-2.5 py-1 text-xs font-semibold rounded-md border border-[#059669]/60 bg-[#0B231D] text-[#34D399] hover:bg-[#103028] transition-colors"
                    >
                      Scout: Passable (V-1)
                    </button>
                    <button
                      type="button"
                      onClick={() => onResolveGroundCheck(task.id, 'blocked')}
                      className="px-2.5 py-1 text-xs font-semibold rounded-md border border-[#B91C1C]/70 bg-[#221015] text-[#FCA5A5] hover:bg-[#31171E] transition-colors"
                    >
                      Scout: Flooded / Blocked
                    </button>
                  </div>
                ) : (
                  task.outcomeNote && (
                    <p className="mt-1.5 text-[#F8FAFC] font-medium">{task.outcomeNote}</p>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
