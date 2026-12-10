import React from 'react';
import { AlertTriangle, Clock, MapPin, Truck, Wrench } from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { ComputedPlan, Shelter } from '../types/logistics';

interface UrgentSheltersPanelProps {
  plan: ComputedPlan;
  selectedShelterId: string | null;
  onSelectShelter: (shelterId: string) => void;
}

const URGENCY_BADGE: Record<
  Shelter['urgency'],
  { label: string; className: string; Icon: React.FC<{ className?: string }> }
> = {
  urgent: {
    label: 'Urgent',
    className: 'text-red-300 bg-red-500/15 border-red-500/40',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High',
    className: 'text-amber-300 bg-amber-500/15 border-amber-500/40',
    Icon: Clock,
  },
  moderate: {
    label: 'Moderate',
    className: 'text-sky-300 bg-sky-500/15 border-sky-500/40',
    Icon: MapPin,
  },
};

export const UrgentSheltersPanel: React.FC<UrgentSheltersPanelProps> = ({
  plan,
  selectedShelterId,
  onSelectShelter,
}) => {
  return (
    <section
      id="shelters-section"
      aria-label="Urgent shelter requests and supply needs"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#F8FAFC]">
          Urgent Shelter Requests
        </h2>
        <span className="text-xs text-[#94A3B8] font-mono-tabular">
          3 shelters · 283 evacuees
        </span>
      </div>

      <div className="divide-y divide-[#1E2B45]">
        {SHELTERS_SEED.map((shelter) => {
          const cov = plan.shelterCoverage[shelter.id] ?? {
            water: 0,
            medicalKits: 0,
            blankets: 0,
          };
          const badge = URGENCY_BADGE[shelter.urgency];
          const BadgeIcon = badge.Icon;
          const isSelected = selectedShelterId === shelter.id;

          return (
            <button
              key={shelter.id}
              type="button"
              onClick={() => onSelectShelter(shelter.id)}
              className={`w-full text-left px-4 py-3 transition-colors block ${
                isSelected ? 'bg-[#182A48]' : 'bg-[#111B2E] hover:bg-[#162238]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-[#F8FAFC]">
                    {shelter.name}
                  </span>
                  <span className="text-xs text-[#94A3B8] ml-2 font-mono-tabular">
                    {shelter.evacuees} evacuees
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold shrink-0 ${badge.className}`}
                >
                  <BadgeIcon className="w-3 h-3" aria-hidden="true" />
                  {badge.label}
                </span>
              </div>

              <p className="text-xs text-[#CBD5E1] mt-1">{shelter.urgencyNote}</p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular text-[#E2E8F0]">
                <span>
                  Water: <strong className="text-sky-300">{cov.water}</strong>/{shelter.needs.water}
                </span>
                <span>
                  Med Kits: <strong className="text-cyan-300">{cov.medicalKits}</strong>/{shelter.needs.medicalKits}
                </span>
                <span>
                  Blankets: <strong className="text-slate-100">{cov.blankets}</strong>/{shelter.needs.blankets}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};

interface DepotFleetPanelProps {
  plan: ComputedPlan;
}

export const DepotFleetPanel: React.FC<DepotFleetPanelProps> = ({ plan }) => {
  const { allocatedTotal, remainingDepotStock } = plan;

  const totalNeeds = SHELTERS_SEED.reduce(
    (acc, s) => ({
      water: acc.water + s.needs.water,
      medicalKits: acc.medicalKits + s.needs.medicalKits,
      blankets: acc.blankets + s.needs.blankets,
    }),
    { water: 0, medicalKits: 0, blankets: 0 }
  );

  const inventoryBars = [
    {
      key: 'water' as const,
      label: 'Water Cases',
      allocated: allocatedTotal.water,
      stock: DEPOT_SEED.stock.water,
      demand: totalNeeds.water,
      remaining: remainingDepotStock.water,
      deficit: Math.max(0, totalNeeds.water - DEPOT_SEED.stock.water),
      barColor: 'bg-sky-400',
      reserveColor: 'bg-sky-800',
    },
    {
      key: 'medicalKits' as const,
      label: 'Medical Kits',
      allocated: allocatedTotal.medicalKits,
      stock: DEPOT_SEED.stock.medicalKits,
      demand: totalNeeds.medicalKits,
      remaining: remainingDepotStock.medicalKits,
      deficit: Math.max(0, totalNeeds.medicalKits - DEPOT_SEED.stock.medicalKits),
      barColor: 'bg-cyan-400',
      reserveColor: 'bg-cyan-800',
    },
    {
      key: 'blankets' as const,
      label: 'Blanket Packs',
      allocated: allocatedTotal.blankets,
      stock: DEPOT_SEED.stock.blankets,
      demand: totalNeeds.blankets,
      remaining: remainingDepotStock.blankets,
      deficit: Math.max(0, totalNeeds.blankets - DEPOT_SEED.stock.blankets),
      barColor: 'bg-emerald-400',
      reserveColor: 'bg-emerald-800',
    },
  ];

  const heatCellTone = (pct: number) => {
    if (pct >= 90) return 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200';
    if (pct >= 50) return 'bg-sky-500/20 border-sky-500/40 text-sky-200';
    if (pct > 0) return 'bg-amber-500/20 border-amber-500/40 text-amber-200';
    return 'bg-red-500/15 border-red-500/35 text-red-200';
  };

  return (
    <section
      id="inventory-section"
      aria-label="Relief inventory stacked bars, shortage heatmap, and vehicle fleet"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#F8FAFC]">
          Relief Inventory & Fleet Status
        </h2>
        <span className="text-xs text-[#94A3B8]">{DEPOT_SEED.name}</span>
      </div>

      {/* Stacked Bar Chart per Depot */}
      <div className="p-4 space-y-3 border-b border-[#24324D]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>Stacked Depot Stock: Wave 1 Draft vs. Remaining Reserve vs. Deficit</span>
          <span className="font-mono-tabular">Units vs. 3-Shelter Need</span>
        </div>

        <div className="space-y-3">
          {inventoryBars.map((item) => {
            const pctAllocated = Math.round((item.allocated / item.demand) * 100);
            const pctReserve = Math.round((item.remaining / item.demand) * 100);
            const pctDeficit = Math.max(0, 100 - pctAllocated - pctReserve);
            return (
              <div key={item.label} className="space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#F8FAFC]">{item.label}</span>
                  <span className="font-mono-tabular text-[#CBD5E1]">
                    {item.allocated} Wave 1 · {item.remaining} reserve ·{' '}
                    <span className="text-orange-300">-{item.deficit} deficit</span> ({item.stock}/{item.demand} need)
                  </span>
                </div>
                <div className="h-3 w-full bg-[#0B1220] border border-[#1E2B45] rounded-full overflow-hidden flex">
                  <div
                    className={`h-full ${item.barColor}`}
                    style={{ width: `${Math.min(100, pctAllocated)}%` }}
                    title={`Wave 1 Draft: ${item.allocated}`}
                  />
                  <div
                    className={`h-full ${item.reserveColor}`}
                    style={{ width: `${Math.min(100 - pctAllocated, pctReserve)}%` }}
                    title={`Remaining Reserve: ${item.remaining}`}
                  />
                  {pctDeficit > 0 && (
                    <div
                      className="h-full bg-orange-500/35"
                      style={{ width: `${pctDeficit}%` }}
                      title={`Shortage Deficit: ${item.deficit}`}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Coverage & Shortage Heatmap */}
      <div className="p-4 border-b border-[#24324D] bg-[#0D1627]">
        <div className="flex items-center justify-between mb-2.5 text-xs">
          <span className="font-semibold text-[#F8FAFC]">
            Shelter Coverage & Shortage Heatmap
          </span>
          <span className="text-[#94A3B8]">Allocated / Shelter Demand</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[#94A3B8] border-b border-[#1E2B45]">
                <th className="py-1.5 pr-3 font-medium">Destination</th>
                <th className="py-1.5 px-2 font-medium text-center">Water</th>
                <th className="py-1.5 px-2 font-medium text-center">Med Kits</th>
                <th className="py-1.5 pl-2 font-medium text-center">Blankets</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2B45]">
              {SHELTERS_SEED.map((shelter) => {
                const cov = plan.shelterCoverage[shelter.id] ?? {
                  water: 0,
                  medicalKits: 0,
                  blankets: 0,
                };
                const cells = [
                  { got: cov.water, need: shelter.needs.water },
                  { got: cov.medicalKits, need: shelter.needs.medicalKits },
                  { got: cov.blankets, need: shelter.needs.blankets },
                ];
                return (
                  <tr key={shelter.id}>
                    <td className="py-2 pr-3 font-medium text-[#F8FAFC] whitespace-nowrap">
                      {shelter.name}
                    </td>
                    {cells.map((c, idx) => {
                      const pct = Math.round((c.got / Math.max(1, c.need)) * 100);
                      return (
                        <td key={idx} className="py-1.5 px-1.5">
                          <div
                            className={`rounded-md border px-2 py-1 text-center font-mono-tabular font-semibold ${heatCellTone(
                              pct
                            )}`}
                          >
                            {c.got}/{c.need} ({pct}%)
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fleet Status */}
      <div className="divide-y divide-[#1E2B45]">
        {VEHICLES_SEED.map((vehicle) => {
          const assigned = plan.deliveries.find((d) => d.vehicleId === vehicle.id);
          const runtime = plan.vehicleStatuses?.[vehicle.id];
          const isDown = runtime?.operational === false;
          const utilized = isDown ? 0 : assigned ? assigned.totalItems : 0;

          return (
            <div
              key={vehicle.id}
              className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                isDown ? 'bg-red-950/35' : 'bg-[#111B2E]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isDown ? (
                  <Wrench className="w-4 h-4 text-red-400 mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Truck className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[#F8FAFC]">{vehicle.callSign}</div>
                  <div className={isDown ? 'text-red-300' : 'text-[#94A3B8]'}>
                    {isDown
                      ? runtime?.reason ?? 'Out of service — mechanical failure'
                      : `${vehicle.clearanceNote} · ${vehicle.speedLabel}`}
                  </div>
                </div>
              </div>

              <div className="text-right font-mono-tabular shrink-0">
                <div className="font-semibold text-[#F8FAFC]">
                  {utilized}/{vehicle.capacityItems} cap
                </div>
                <div
                  className={`font-semibold ${
                    isDown
                      ? 'text-red-400'
                      : assigned?.routeSafety === 'blocked'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {isDown
                    ? 'Out of service'
                    : assigned
                      ? assigned.routeSafety === 'blocked'
                        ? 'Held'
                        : 'Staged Wave 1'
                      : 'Standby'}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
