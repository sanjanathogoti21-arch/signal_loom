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
      aria-label="Road evidence feed and ground checks"
      className="space-y-5"
    >
      {/* Evidence Feed (Source & Age Tracking) */}
      <div className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm">
        <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Road & Bridge Evidence Feed
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Tracks source credibility and age. Reports older than 90m are flagged stale.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center p-0.5 bg-[#0B1220] rounded-lg border border-[#24324D]">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === 'all'
                    ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                All ({reports.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('flagged')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === 'flagged'
                    ? 'bg-[#1E2E4A] text-[#F8FAFC]'
                    : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                }`}
              >
                Flagged / Stale
              </button>
            </div>

            <button
              type="button"
              onClick={() => onOpenReportModal()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] bg-[#182640] border border-[#33486B] rounded-lg hover:bg-[#1E2E4A] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add report
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#1E2B45] max-h-80 overflow-y-auto">
          {visibleReports.map((report) => {
            const evalSeg = plan.evaluatedSegments[report.segmentId];
            const isStale = report.ageMinutes > 90;
            const isBlocked = report.condition === 'blocked';
            const isCaution = report.condition === 'caution';

            let StatusIcon = CheckCircle2;
            let statusColor = 'text-emerald-400';
            let statusWord = 'Open';

            if (report.superseded) {
              StatusIcon = AlertTriangle;
              statusColor = 'text-[#94A3B8]';
              statusWord = 'Superseded';
            } else if (isBlocked) {
              StatusIcon = OctagonX;
              statusColor = 'text-red-400';
              statusWord = 'Blocked';
            } else if (isCaution) {
              StatusIcon = AlertTriangle;
              statusColor = 'text-amber-400';
              statusWord = 'Caution';
            } else if (isStale || report.sourceTrust === 'citizen') {
              StatusIcon = Clock;
              statusColor = 'text-amber-400';
              statusWord = 'Stale / Uncertain';
            }

            return (
              <div
                key={report.id}
                className={`px-4 py-3 text-xs transition-colors ${
                  report.superseded
                    ? 'bg-[#0F172A] opacity-70'
                    : 'bg-[#111B2E] hover:bg-[#162238]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusIcon className={`w-3.5 h-3.5 shrink-0 ${statusColor}`} aria-hidden="true" />
                    <button
                      type="button"
                      onClick={() => onSelectSegment(report.segmentId)}
                      className="font-semibold text-[#F8FAFC] hover:text-sky-300 hover:underline"
                    >
                      {evalSeg?.segment.name ?? report.segmentId}
                    </button>
                    <span aria-hidden="true" className="text-[#475569]">·</span>
                    <span className={`font-semibold ${statusColor}`}>{statusWord}</span>
                  </div>

                  <div className="text-[#94A3B8] font-mono-tabular">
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
                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => onRequestGroundCheck(report.segmentId)}
                        disabled={activeCheckIds.has(report.segmentId)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:underline disabled:opacity-55"
                      >
                        <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        {activeCheckIds.has(report.segmentId)
                          ? 'Ground check drafted'
                          : 'Request ground check for this segment'}
                      </button>
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Ground Check Draft Queue */}
      <div className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden flex flex-col shadow-sm">
        <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Ground Check Requests
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Drafted verification tasks when route evidence is stale or conflicting.
            </p>
          </div>
        </div>

        {groundChecks.length === 0 ? (
          <div className="p-6 flex-1 flex flex-col items-center justify-center text-center">
            <SearchCheck className="w-6 h-6 text-[#94A3B8] mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-[#F8FAFC]">
              No ground checks queued yet
            </p>
            <p className="text-xs text-[#94A3B8] mt-1 max-w-sm">
              North Span Bridge (3h 40m old report) and any uncertain detour routes can be queued for verification.
            </p>
            {plan.hasUncertainActiveRoute && plan.uncertainActiveSegmentIds[0] && (
              <button
                type="button"
                onClick={() => onRequestGroundCheck(plan.uncertainActiveSegmentIds[0])}
                className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 transition-colors"
              >
                <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Request ground check on{' '}
                {plan.evaluatedSegments[plan.uncertainActiveSegmentIds[0]].segment.name}
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#1E2B45] flex-1">
            {groundChecks.map((task) => (
              <div key={task.id} className="p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F8FAFC] text-sm">
                    {task.segmentName}
                  </span>
                  <span
                    className={`font-semibold ${
                      task.status === 'resolved-passable'
                        ? 'text-emerald-400'
                        : task.status === 'resolved-blocked'
                          ? 'text-red-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {task.status === 'draft-queued'
                      ? 'Draft Queued'
                      : task.status === 'resolved-passable'
                        ? 'Confirmed Passable'
                        : 'Confirmed Blocked'}
                  </span>
                </div>

                <div className="text-[#94A3B8] mt-1 font-mono-tabular">
                  {task.assignedUnit} · Requested {task.requestedAtLabel}
                </div>
                <p className="text-[#CBD5E1] mt-1.5 leading-relaxed">{task.reason}</p>

                {task.status === 'draft-queued' ? (
                  <div className="mt-3 pt-2.5 border-t border-[#1E2B45]">
                    <div className="text-xs font-medium text-[#94A3B8] mb-1.5">
                      Demo outcome simulator (simulate scout reply):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onResolveGroundCheck(task.id, 'passable')}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25 transition-colors"
                      >
                        Scout: Passable (V-1)
                      </button>
                      <button
                        type="button"
                        onClick={() => onResolveGroundCheck(task.id, 'blocked')}
                        className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-red-500/50 bg-red-500/15 text-red-200 hover:bg-red-500/25 transition-colors"
                      >
                        Scout: Flooded / Blocked
                      </button>
                    </div>
                  </div>
                ) : (
                  task.outcomeNote && (
                    <p className="mt-2 text-[#F8FAFC] font-medium">{task.outcomeNote}</p>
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
