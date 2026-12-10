import React from 'react';
import { ArrowRight, ClipboardList, Compass, PackageCheck, Route } from 'lucide-react';
import { SpecialistBrief } from '../types/logistics';

interface AgentSwarmSectionProps {
  briefs: SpecialistBrief[];
}

const AGENT_ICONS: Record<SpecialistBrief['agentId'], React.FC<{ className?: string }>> = {
  'needs-triage': ClipboardList,
  'supply-matcher': PackageCheck,
  'route-checker': Route,
  'dispatch-coordinator': Compass,
};

export const AgentSwarmSection: React.FC<AgentSwarmSectionProps> = ({ briefs }) => {
  return (
    <section
      id="agents-section"
      aria-label="Coordinated planning briefs"
      className="cmd-panel rounded-xl overflow-hidden"
    >
      <div className="cmd-panel-header px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Coordinated Planning Briefs
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Deterministic reasoning across shelter triage, depot packing, road evidence verification, and draft dispatch.
          </p>
        </div>
        <span className="text-xs font-medium text-[#22D3EE]">
          Updates on every report and timeline event
        </span>
      </div>

      {/* Deterministic Coordination Pipeline Strip */}
      <div className="px-4 py-2.5 bg-[#081020] border-b border-[#1B2E52] flex flex-wrap items-center gap-2 text-xs">
        {briefs.map((brief, idx) => (
          <React.Fragment key={brief.agentId}>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border font-medium ${
                brief.changedInLastUpdate
                  ? 'bg-amber-500/12 border-amber-500/35 text-amber-200'
                  : 'bg-[#0D1A33] border-[#1E355E] text-[#CBD5E1]'
              }`}
            >
              <span>0{idx + 1}. {brief.agentName}</span>
              <span aria-hidden="true" className="text-[#476494]">·</span>
              <span className={brief.changedInLastUpdate ? 'text-amber-300' : 'text-emerald-300'}>
                {brief.changedInLastUpdate ? 'Updated' : 'Active'}
              </span>
            </span>
            {idx < briefs.length - 1 && (
              <ArrowRight className="w-3.5 h-3.5 text-[#38BDF8]/60 hidden sm:inline shrink-0" aria-hidden="true" />
            )}
          </React.Fragment>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#1B2E52]">
        {briefs.map((brief) => {
          const Icon = AGENT_ICONS[brief.agentId];
          return (
            <div
              key={brief.agentId}
              className={`p-4 flex flex-col justify-between transition-colors ${
                brief.changedInLastUpdate ? 'bg-amber-500/8' : 'bg-[#0B1426]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#11203D] border border-[#1E355E] flex items-center justify-center shrink-0">
                      <Icon className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
                    </span>
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      {brief.agentName}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      brief.changedInLastUpdate ? 'text-amber-300' : 'text-emerald-300'
                    }`}
                  >
                    {brief.changedInLastUpdate ? 'Updated' : 'Active'}
                  </span>
                </div>

                <p className="text-xs text-[#94A3B8] mt-2">{brief.roleSummary}</p>

                <p className="text-xs font-semibold text-[#F8FAFC] mt-3">
                  {brief.headline}
                </p>
                <p className="text-xs text-[#CBD5E1] mt-1 leading-relaxed">
                  {brief.recommendation}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#18294A] text-xs text-[#94A3B8] font-mono-tabular">
                {brief.evidenceUsed}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
