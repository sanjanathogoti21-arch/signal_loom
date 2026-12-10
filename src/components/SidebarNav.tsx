import React, { useState } from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  GitBranch,
  Map as MapIcon,
  Network,
  Package,
} from 'lucide-react';

export type WorkspaceView =
  | 'situation-room'
  | 'mission-flow'
  | 'orders'
  | 'inventory'
  | 'agents';

interface SidebarNavProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  alertCount: number;
  uncertainCount: number;
  swarmUpdatedCount: number;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
}> = [
  { id: 'situation-room', label: 'Tactical Map', shortLabel: 'Map', Icon: MapIcon },
  { id: 'mission-flow', label: 'Mission Flow', shortLabel: 'Flow', Icon: GitBranch },
  { id: 'orders', label: 'Relief Orders', shortLabel: 'Orders', Icon: ClipboardList },
  { id: 'inventory', label: 'Inventory & Flow', shortLabel: 'Stock', Icon: Package },
  { id: 'agents', label: 'Agent Swarm', shortLabel: 'Swarm', Icon: Network },
];

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeView,
  onSelectView,
  alertCount,
  uncertainCount,
  swarmUpdatedCount,
}) => {
  const [expanded, setExpanded] = useState(false);

  const getBadgeText = (id: WorkspaceView): string | null => {
    if (id === 'situation-room' && alertCount > 0) return String(alertCount);
    if (id === 'orders' && uncertainCount > 0) return String(uncertainCount);
    if (id === 'agents' && swarmUpdatedCount > 0) return String(swarmUpdatedCount);
    return null;
  };

  return (
    <>
      {/* Desktop Slim Collapsible Icon Sidebar */}
      <aside
        aria-label="Situation room workspace navigation"
        className={`hidden lg:flex flex-col justify-between bg-[#0B1323]/95 border-r border-[#20304C] shrink-0 transition-[width] duration-200 z-30 ${
          expanded ? 'w-52' : 'w-16'
        }`}
      >
        <div className="p-2.5 space-y-1.5">
          <div className="flex items-center justify-between px-1.5 py-2 mb-2 border-b border-[#1D2B44]">
            {expanded ? (
              <span className="text-xs font-semibold text-[#94A3B8] whitespace-nowrap truncate">
                Command Views
              </span>
            ) : (
              <Activity className="w-4 h-4 text-sky-400 mx-auto" aria-hidden="true" />
            )}
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-label={expanded ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
              title={expanded ? 'Collapse sidebar' : 'Expand sidebar'}
              className={`p-1 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#16233A] transition-colors ${
                expanded ? '' : 'hidden'
              }`}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <nav className="space-y-1">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const isActive = activeView === id;
              const badge = getBadgeText(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectView(id)}
                  aria-current={isActive ? 'page' : undefined}
                  title={!expanded ? label : undefined}
                  className={`group relative w-full flex items-center gap-3 px-2.5 py-2.5 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-sky-500/15 text-sky-300 border border-sky-400/40'
                      : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#152136] border border-transparent'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-sky-400' : 'text-[#94A3B8] group-hover:text-[#F8FAFC]'
                    } ${!expanded ? 'mx-auto' : ''}`}
                    aria-hidden="true"
                  />

                  {expanded && (
                    <span className="truncate flex-1 text-left whitespace-nowrap">{label}</span>
                  )}

                  {expanded && badge && (
                    <span className="font-mono-tabular text-[11px] font-semibold text-amber-300">
                      {badge}
                    </span>
                  )}

                  {/* Hover Tooltip when collapsed */}
                  {!expanded && (
                    <span
                      role="tooltip"
                      className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 absolute left-full ml-2.5 px-2.5 py-1.5 rounded-md bg-[#0F172A] border border-[#33486B] text-[#F8FAFC] text-xs font-medium whitespace-nowrap shadow-xl z-50"
                    >
                      {label}
                      {badge ? ` (${badge})` : ''}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-2.5 border-t border-[#1D2B44]">
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Collapse navigation sidebar' : 'Expand navigation sidebar'}
            className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#152136] transition-colors"
          >
            {expanded ? (
              <>
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="whitespace-nowrap">Collapse Rail</span>
              </>
            ) : (
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile workspace navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B1323]/95 backdrop-blur-md border-t border-[#24324D] grid grid-cols-5"
      >
        {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
          const isActive = activeView === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectView(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 py-2 px-1 min-h-[52px] text-[11px] font-medium transition-colors ${
                isActive ? 'text-sky-300 bg-sky-500/10' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-full">{shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
