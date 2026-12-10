import React, { useState } from 'react';
import { ClipboardList, Compass, PackageCheck, Route } from 'lucide-react';
import { motion } from 'motion/react';
import { SpecialistBrief } from '../types/logistics';

interface AgentSwarmSectionProps {
  briefs: SpecialistBrief[];
  pulseKey?: number;
}

const AGENT_ICONS: Record<SpecialistBrief['agentId'], React.FC<{ className?: string }>> = {
  'needs-triage': ClipboardList,
  'supply-matcher': PackageCheck,
  'route-checker': Route,
  'dispatch-coordinator': Compass,
};

const SPOKE_POSITIONS: Record<
  SpecialistBrief['agentId'],
  { x: number; y: number; color: string }
> = {
  'dispatch-coordinator': { x: 400, y: 145, color: '#38BDF8' },
  'needs-triage': { x: 140, y: 65, color: '#F59E0B' },
  'supply-matcher': { x: 140, y: 225, color: '#22D3EE' },
  'route-checker': { x: 660, y: 145, color: '#34D399' },
};

export const AgentSwarmSection: React.FC<AgentSwarmSectionProps> = ({
  briefs,
  pulseKey = 0,
}) => {
  const [selectedAgentId, setSelectedAgentId] = useState<SpecialistBrief['agentId']>(
    'dispatch-coordinator'
  );

  const hubBrief = briefs.find((b) => b.agentId === 'dispatch-coordinator') ?? briefs[0];
  const spokes = briefs.filter((b) => b.agentId !== 'dispatch-coordinator');

  return (
    <section
      id="agents-section"
      aria-label="AI Agent Swarm operational recommendations"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#F8FAFC]">
            AI Agent Swarm (4 Deterministic Specialist Agents)
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Coordinated local logic across shelter triage, depot packing, road evidence verification, and draft dispatch.
          </p>
        </div>
        <span className="text-xs font-medium text-sky-400">
          Updates on every report & timeline event
        </span>
      </div>

      {/* Hub-and-Spoke Network Visualization */}
      <div className="p-4 border-b border-[#24324D] bg-[#0B1323]">
        <div className="w-full overflow-x-auto">
          <svg
            viewBox="0 0 800 290"
            role="img"
            aria-label="Hub and spoke swarm coordination diagram centered on Dispatch Coordinator"
            className="w-full min-w-[540px] max-h-[250px] mx-auto block select-none"
          >
            <defs>
              <pattern id="swarm-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path
                  d="M 32 0 L 0 0 0 32"
                  fill="none"
                  stroke="#162238"
                  strokeWidth="0.8"
                />
              </pattern>
            </defs>

            <rect width="800" height="290" rx="10" fill="#08101E" />
            <rect width="800" height="290" rx="10" fill="url(#swarm-grid)" />

            {/* Connecting Spokes + Real-Update-Only Signal Pulses */}
            {spokes.map((sp) => {
              const from = SPOKE_POSITIONS[sp.agentId];
              const to = SPOKE_POSITIONS['dispatch-coordinator'];
              const isChanged = sp.changedInLastUpdate;

              return (
                <g key={`link-${sp.agentId}`}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={isChanged ? '#F59E0B' : '#293D61'}
                    strokeWidth={isChanged ? 2.5 : 1.6}
                    strokeDasharray={isChanged ? undefined : '5 5'}
                  />
                  {/* Animate pulse ONLY when this specialist actually changed in the latest state transition */}
                  {isChanged && (
                    <motion.circle
                      key={`pulse-${sp.agentId}-${pulseKey}`}
                      r={5}
                      fill="#FCD34D"
                      initial={{ cx: from.x, cy: from.y, opacity: 1 }}
                      animate={{ cx: to.x, cy: to.y, opacity: [1, 1, 0.2] }}
                      transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                    />
                  )}
                </g>
              );
            })}

            {/* Specialist Nodes */}
            {[hubBrief, ...spokes].map((brief) => {
              const pos = SPOKE_POSITIONS[brief.agentId];
              const isHub = brief.agentId === 'dispatch-coordinator';
              const isSelected = selectedAgentId === brief.agentId;
              const isChanged = brief.changedInLastUpdate;

              return (
                <g
                  key={brief.agentId}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedAgentId(brief.agentId)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedAgentId(brief.agentId);
                    }
                  }}
                  className="cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"
                >
                  {isHub && (
                    <circle
                      r={48}
                      fill="none"
                      stroke={hubBrief.changedInLastUpdate ? '#F59E0B' : '#38BDF8'}
                      strokeOpacity={0.28}
                      strokeWidth={1.5}
                    />
                  )}
                  <rect
                    x={-105}
                    y={-32}
                    width={210}
                    height={64}
                    rx={10}
                    fill={isSelected ? '#172846' : '#111B2E'}
                    stroke={
                      isSelected
                        ? '#38BDF8'
                        : isChanged
                          ? '#F59E0B'
                          : isHub
                            ? '#0EA5E9'
                            : '#33486B'
                    }
                    strokeWidth={isSelected || isChanged ? 2 : 1.2}
                  />
                  <text
                    x="0"
                    y="-8"
                    textAnchor="middle"
                    fontSize="12.5"
                    fontWeight="700"
                    fill="#F8FAFC"
                  >
                    {brief.agentName}
                  </text>
                  <text
                    x="0"
                    y="9"
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill={isChanged ? '#FCD34D' : '#7DD3FC'}
                  >
                    {isChanged ? 'Updated on last event' : isHub ? 'Central Coordinator' : 'Active'}
                  </text>
                  <text
                    x="0"
                    y="23"
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#94A3B8"
                  >
                    {brief.evidenceUsed.slice(0, 34)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Deterministic Specialist Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#24324D]">
        {briefs.map((brief) => {
          const Icon = AGENT_ICONS[brief.agentId];
          const isSelected = selectedAgentId === brief.agentId;
          return (
            <div
              key={brief.agentId}
              onClick={() => setSelectedAgentId(brief.agentId)}
              className={`p-4 flex flex-col justify-between transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[#172642]'
                  : brief.changedInLastUpdate
                    ? 'bg-[#15223B]'
                    : 'bg-[#111B2E] hover:bg-[#142036]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[#F8FAFC]">
                      {brief.agentName}
                    </h3>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      brief.changedInLastUpdate ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    {brief.changedInLastUpdate ? 'Updated' : 'Active'}
                  </span>
                </div>

                <p className="text-xs text-[#94A3B8] mt-1">{brief.roleSummary}</p>

                <p className="text-xs font-semibold text-sky-300 mt-3">
                  {brief.headline}
                </p>
                <p className="text-xs text-[#CBD5E1] mt-1.5 leading-relaxed">
                  {brief.recommendation}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[#1E2B45] text-xs text-[#94A3B8] font-mono-tabular">
                {brief.evidenceUsed}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
