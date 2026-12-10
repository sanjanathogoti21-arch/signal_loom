import React from 'react';
import {
  Building2,
  ClipboardCheck,
  CloudRain,
  Compass,
  FileSearch,
  Map as MapIcon,
  OctagonX,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RotateCcw,
  SearchCheck,
  Truck,
  X,
} from 'lucide-react';
import { VEHICLES_SEED } from '../data/eastbankSeed';
import { ComputedPlan, GroundCheckTask } from '../types/logistics';

export type WorkspaceSectionId =
  | 'map-section'
  | 'plan-section'
  | 'shelters-section'
  | 'evidence-section'
  | 'inventory-section'
  | 'agents-section';

interface SidebarProps {
  plan: ComputedPlan;
  groundChecks: GroundCheckTask[];
  activeSection: WorkspaceSectionId;
  collapsed: boolean;
  mobileOpen: boolean;
  isPlaying: boolean;
  northBridgeBlocked: boolean;
  firstUncertainSegId?: string;
  activeCheckSegmentIds: Set<string>;
  currentClock: string;
  riverStage: string;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onNavigateSection: (sectionId: WorkspaceSectionId) => void;
  onReportNorthBridgeBlocked: () => void;
  onRequestGroundCheck: (segmentId: string) => void;
  onOpenReportModal: () => void;
  onSimulateFlood: () => void;
  onReset: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  plan,
  groundChecks,
  activeSection,
  collapsed,
  mobileOpen,
  isPlaying,
  northBridgeBlocked,
  firstUncertainSegId,
  activeCheckSegmentIds,
  currentClock,
  riverStage,
  onToggleCollapse,
  onCloseMobile,
  onNavigateSection,
  onReportNorthBridgeBlocked,
  onRequestGroundCheck,
  onOpenReportModal,
  onSimulateFlood,
  onReset,
}) => {
  const uncertainCount = Object.values(plan.evaluatedSegments).filter(
    (ev) => ev.safety === 'uncertain'
  ).length;
  const queuedCheckCount = groundChecks.filter((g) => g.status === 'draft-queued').length;
  const operationalVehicles = VEHICLES_SEED.filter(
    (v) => plan.vehicleStatuses?.[v.id]?.operational !== false
  ).length;

  const navItems: Array<{
    id: WorkspaceSectionId;
    label: string;
    Icon: React.FC<{ className?: string }>;
    meta?: string;
    metaTone?: 'default' | 'warn' | 'urgent';
  }> = [
    {
      id: 'map-section',
      label: 'Operations Map',
      Icon: MapIcon,
      meta: `${Object.keys(plan.evaluatedSegments).length} routes`,
    },
    {
      id: 'plan-section',
      label: 'Delivery Plan',
      Icon: ClipboardCheck,
      meta: `${plan.deliveries.length} drafts`,
    },
    {
      id: 'shelters-section',
      label: 'Shelter Queue',
      Icon: Building2,
      meta: '3 active',
    },
    {
      id: 'evidence-section',
      label: 'Evidence & Checks',
      Icon: FileSearch,
      meta:
        queuedCheckCount > 0
          ? `${queuedCheckCount} queued`
          : uncertainCount > 0
            ? `${uncertainCount} flagged`
            : 'Verified',
      metaTone: uncertainCount > 0 ? 'warn' : 'default',
    },
    {
      id: 'inventory-section',
      label: 'Depot & Fleet',
      Icon: Truck,
      meta: `${operationalVehicles}/${VEHICLES_SEED.length} ready`,
      metaTone: operationalVehicles < VEHICLES_SEED.length ? 'urgent' : 'default',
    },
    {
      id: 'agents-section',
      label: 'Reasoning Log',
      Icon: Compass,
      meta: `${plan.specialistBriefs.length} briefs`,
    },
  ];

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const isCompact = !isMobileDrawer && collapsed;

    return (
      <div className="flex flex-col h-full bg-[#0C121F] text-[#F1F5F9]">
        {/* Brand Header */}
        <div
          className={`px-4 py-3.5 border-b border-[#1E2A40] flex items-center ${
            isCompact ? 'justify-center' : 'justify-between gap-2'
          }`}
        >
          {!isCompact && (
            <div className="min-w-0">
              <a
                href="#top"
                onClick={() => isMobileDrawer && onCloseMobile()}
                className="font-display text-[17px] font-bold tracking-tight text-[#F8FAFC] whitespace-nowrap block"
              >
                Signal Loom
              </a>
              <p className="text-xs text-[#94A3B8] truncate">Eastbank Flood Relief</p>
            </div>
          )}

          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation drawer"
              className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#172236] transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#172236] transition-colors shrink-0"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* Section Navigation */}
        <nav aria-label="Workspace sections" className="px-2.5 py-3 space-y-1 flex-1 overflow-y-auto">
          {!isCompact && (
            <div className="px-2 pb-1 text-[11px] font-medium text-[#64748B]">
              Workspace
            </div>
          )}

          {navItems.map(({ id, label, Icon, meta, metaTone = 'default' }) => {
            const isActive = activeSection === id;
            const metaColor =
              metaTone === 'urgent'
                ? 'text-[#F87171]'
                : metaTone === 'warn'
                  ? 'text-[#FBBF24]'
                  : 'text-[#64748B]';

            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onNavigateSection(id);
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isCompact ? label : undefined}
                aria-current={isActive ? 'location' : undefined}
                className={`w-full flex items-center ${
                  isCompact ? 'justify-center px-2' : 'justify-between px-2.5'
                } py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#162744] text-[#F8FAFC] border border-[#2B3C59]'
                    : 'text-[#CBD5E1] border border-transparent hover:bg-[#141D2F] hover:text-[#F8FAFC]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#60A5FA]' : 'text-[#94A3B8]'
                    }`}
                    aria-hidden="true"
                  />
                  {!isCompact && <span className="truncate">{label}</span>}
                </span>
                {!isCompact && meta && (
                  <span className={`font-mono-data text-[11px] shrink-0 ml-2 ${metaColor}`}>
                    {meta}
                  </span>
                )}
              </button>
            );
          })}

          {/* Quick Scenario Actions */}
          <div className="pt-4 mt-3 border-t border-[#1E2A40] space-y-1.5">
            {!isCompact && (
              <div className="px-2 pb-1 text-[11px] font-medium text-[#64748B]">
                Dispatch Actions
              </div>
            )}

            {!northBridgeBlocked ? (
              <button
                type="button"
                onClick={() => {
                  onReportNorthBridgeBlocked();
                  if (isMobileDrawer) onCloseMobile();
                }}
                title={isCompact ? 'Report North Bridge Blocked' : undefined}
                className={`w-full flex items-center ${
                  isCompact ? 'justify-center px-2' : 'gap-2 px-2.5'
                } py-2 rounded-md text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#EF4444] transition-colors whitespace-nowrap`}
              >
                <OctagonX className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {!isCompact && <span className="truncate">Report Bridge Blocked</span>}
              </button>
            ) : (
              firstUncertainSegId && (
                <button
                  type="button"
                  onClick={() => {
                    onRequestGroundCheck(firstUncertainSegId);
                    if (isMobileDrawer) onCloseMobile();
                  }}
                  disabled={activeCheckSegmentIds.has(firstUncertainSegId)}
                  title={isCompact ? 'Request Ground Check' : undefined}
                  className={`w-full flex items-center ${
                    isCompact ? 'justify-center px-2' : 'gap-2 px-2.5'
                  } py-2 rounded-md text-xs font-semibold text-[#FDE68A] bg-[#241B0A] border border-[#B45309]/70 hover:bg-[#2F230D] disabled:opacity-55 transition-colors whitespace-nowrap`}
                >
                  <SearchCheck className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" aria-hidden="true" />
                  {!isCompact && (
                    <span className="truncate">
                      {activeCheckSegmentIds.has(firstUncertainSegId)
                        ? 'Ground Check Queued'
                        : 'Request Ground Check'}
                    </span>
                  )}
                </button>
              )
            )}

            <button
              type="button"
              onClick={() => {
                onOpenReportModal();
                if (isMobileDrawer) onCloseMobile();
              }}
              title={isCompact ? 'Add Report' : undefined}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center px-2' : 'gap-2 px-2.5'
              } py-2 rounded-md text-xs font-medium text-[#E2E8F0] bg-[#141D2F] border border-[#2B3C59] hover:bg-[#1A263D] transition-colors whitespace-nowrap`}
            >
              <Plus className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
              {!isCompact && <span className="truncate">Add Field Report</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onSimulateFlood();
                if (isMobileDrawer) onCloseMobile();
              }}
              title={isCompact ? (isPlaying ? 'Pause Timeline' : 'Simulate Flood') : undefined}
              className={`w-full flex items-center ${
                isCompact ? 'justify-center px-2' : 'gap-2 px-2.5'
              } py-2 rounded-md text-xs font-medium text-[#E2E8F0] bg-[#141D2F] border border-[#2B3C59] hover:bg-[#1A263D] transition-colors whitespace-nowrap`}
            >
              <CloudRain className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
              {!isCompact && (
                <span className="truncate">
                  {isPlaying ? 'Pause Timeline' : 'Simulate Flood'}
                </span>
              )}
            </button>
          </div>
        </nav>

        {/* Bottom Scenario Readout & Reset */}
        <div className="px-3 py-3 border-t border-[#1E2A40] bg-[#090D16]/60 space-y-2">
          {!isCompact && (
            <div className="px-1 text-xs space-y-0.5">
              <div className="flex items-center justify-between text-[#94A3B8]">
                <span>Incident Clock</span>
                <span className="font-mono-data font-semibold text-[#F8FAFC]">
                  {currentClock}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#94A3B8] gap-2">
                <span className="shrink-0">River Stage</span>
                <span className="font-mono-data text-[#93C5FD] truncate">
                  {riverStage.split('(')[0].trim()}
                </span>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              onReset();
              if (isMobileDrawer) onCloseMobile();
            }}
            title={isCompact ? 'Reset Scenario' : undefined}
            className={`w-full flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-center gap-1.5 px-2.5'
            } py-1.5 rounded-md text-xs font-medium text-[#94A3B8] bg-[#0B111D] border border-[#1E2A40] hover:text-[#F8FAFC] hover:bg-[#141D2F] transition-colors whitespace-nowrap`}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!isCompact && <span>Reset Scenario</span>}
          </button>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        aria-label="Signal Loom navigation"
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-[#1E2A40] transition-[width] duration-150 ${
          collapsed ? 'lg:w-[68px]' : 'lg:w-[248px]'
        }`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Drawer Backdrop & Panel */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#020617]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile navigation drawer"
            className="relative z-10 w-[264px] max-w-[82vw] h-full border-r border-[#1E2A40] shadow-2xl"
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
