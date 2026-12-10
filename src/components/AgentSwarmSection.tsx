import React from 'react';
import { ClipboardList, Compass, PackageCheck, Route } from 'lucide-react';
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
      className="bg-[#0F1624]"
    >
      <div className="px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
            Planning Reasoning Log
          </h2>
          <p className="text-xs text-[#94A3B8]">
            How shelter triage, stock matching, route verification, and dispatch notes react to updates.
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#182235]">
        {briefs.map((brief) => {
          const Icon = AGENT_ICONS[brief.agentId];
          return (
            <div
              key={brief.agentId}
              className={`px-4 py-3 text-xs transition-colors ${
                brief.changedInLastUpdate ? 'bg-[#1D160B]' : 'bg-[#0F1624]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Icon className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                  <h3 className="text-xs font-semibold text-[#F8FAFC]">
                    {brief.agentName}
                  </h3>
                  <span aria-hidden="true" className="text-[#334155]">·</span>
                  <span className="text-[#94A3B8] font-mono-data truncate">{brief.evidenceUsed}</span>
                </div>
                <span
                  className={`font-semibold shrink-0 ${
                    brief.changedInLastUpdate ? 'text-[#FBBF24]' : 'text-[#34D399]'
                  }`}
                >
                  {brief.changedInLastUpdate ? 'Updated' : 'Current'}
                </span>
              </div>

              <p className="font-semibold text-[#F1F5F9] mt-1">
                {brief.headline}
              </p>
              <p className="text-[#CBD5E1] mt-0.5 leading-relaxed">
                {brief.recommendation}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
};
