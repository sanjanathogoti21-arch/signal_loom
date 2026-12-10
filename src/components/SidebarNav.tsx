import React from 'react';
import {
  Boxes,
  ClipboardCheck,
  LayoutDashboard,
  Map,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
} from 'lucide-react';

export type WorkspaceView =
  | 'overview'
  | 'map'
  | 'orders'
  | 'supply'
  | 'evidence'
  | 'swarm';

interface SidebarNavProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  flaggedCount: number;
  pendingApprovalCount: number;
  queuedChecksCount: number;
}

interface NavItem {
  id: WorkspaceView;
  label: string;
  shortLabel: string;
  Icon: React.FC<{ className?: string }>;
  count?: number;
  countTone?: 'amber' | 'cyan';
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeView,
  onSelectView,
  collapsed,
  onToggleCollapse,
  flaggedCount,
  pendingApprovalCount,
  queuedChecksCount,
}) => {
  const navItems: NavItem[] = [
    {
      id: 'overview',
      label: 'Command Overview',
      shortLabel: 'Command',
      Icon: LayoutDashboard,
    },
    {
      id: 'map',
      label: 'Operations Map',
      shortLabel: 'Map',
      Icon: Map,
      count: flaggedCount > 0 ? flaggedCount : undefined,
      countTone: 'amber',
    },
    {
      id: 'orders',
      label: 'Delivery Orders',
      shortLabel: 'Orders',
      Icon: ClipboardCheck,
      count: pendingApprovalCount > 0 ? pendingApprovalCount : undefined,
      countTone: 'cyan',
    },
    {
      id: 'supply',
      label: 'Supply & Fleet',
      shortLabel: 'Supply',
      Icon: Boxes,
    },
    {
      id: 'evidence',
      label: 'Evidence & Recon',
      shortLabel: 'Recon',
      Icon: Radar,
      count: queuedChecksCount > 0 ? queuedChecksCount : undefined,
      countTone: 'amber',
    },
    {
      id: 'swarm',
      label: 'Planning Swarm',
      shortLabel: 'Swarm',
      Icon: Network,
    },
  ];

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        aria-label="Workspace navigation"
        className={`hidden lg:flex flex-col shrink-0 bg-[#081020] border-r border-[#1B2E52] transition-[width] duration-200 ease-out sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[68px]' : 'w-[228px]'
        }`}
      >
        {/* Brand Mark & Collapse Control */}
        <div
          className={`h-16 px-3 flex items-center border-b border-[#1B2E52] ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed && (
            <a
              href="#top"
              className="flex items-center gap-2.5 min-w-0 group"
            >
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#22D3EE]/25 to-[#14B8A6]/20 border border-[#22D3EE]/40 flex items-center justify-center shrink-0">
                <svg
                  viewBox="0 0 24 24"
                  className="w-4 h-4 text-[#22D3EE]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 17l5-5 4 4 9-9" />
                  <path d="M14 7h7v7" />
                </svg>
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap truncate">
                Signal Loom
              </span>
            </a>
          )}

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-2 rounded-lg text-[#94A3B8] hover:text-[#22D3EE] hover:bg-[#101C34] transition-colors shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-2.5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.Icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                title={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`group relative w-full flex items-center ${
                  collapsed ? 'justify-center px-2' : 'justify-between px-3'
                } py-2.5 rounded-lg text-xs font-medium transition-all duration-150 border ${
                  isActive
                    ? 'bg-gradient-to-r from-[#22D3EE]/16 to-[#14B8A6]/10 text-[#F8FAFC] border-[#22D3EE]/40 shadow-[0_0_20px_-8px_rgba(34,211,238,0.45)]'
                    : 'text-[#94A3B8] border-transparent hover:text-[#F8FAFC] hover:bg-[#0F1B33] hover:border-[#1E335A]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-[#22D3EE]'
                        : 'text-[#64748B] group-hover:text-[#38BDF8]'
                    }`}
                    aria-hidden="true"
                  />
                  {!collapsed && (
                    <span className="whitespace-nowrap truncate">{item.label}</span>
                  )}
                </span>

                {!collapsed && item.count !== undefined && (
                  <span
                    className={`font-mono-tabular text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                      item.countTone === 'amber'
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                        : 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                    }`}
                  >
                    {item.count}
                  </span>
                )}

                {collapsed && item.count !== undefined && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                      item.countTone === 'amber' ? 'bg-amber-400' : 'bg-cyan-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Incident Context Summary */}
        <div className="p-3 border-t border-[#1B2E52]">
          {collapsed ? (
            <div
              title="Eastbank Flood · Deterministic Local Mode"
              className="w-full flex justify-center text-[11px] font-mono-tabular font-semibold text-[#22D3EE]"
            >
              EF
            </div>
          ) : (
            <div className="rounded-lg bg-[#0B1426] border border-[#1B2E52] px-3 py-2.5 space-y-1">
              <div className="text-[11px] font-medium text-[#94A3B8]">
                Active Incident
              </div>
              <div className="text-xs font-semibold text-[#F8FAFC]">
                Eastbank Flood
              </div>
              <div className="text-[11px] text-[#64748B] leading-snug">
                Human approval required for all dispatches
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Bottom Navigation Bar (Compact <= 56px, under 15% mobile sticky cap) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-[#081020]/95 backdrop-blur-md border-t border-[#1B2E52] grid grid-cols-5"
      >
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.Icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#22D3EE]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[64px]">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
