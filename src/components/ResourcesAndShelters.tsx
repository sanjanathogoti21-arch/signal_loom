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
    className: 'text-rose-300 bg-rose-500/12 border-rose-500/35',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High',
    className: 'text-amber-300 bg-amber-500/12 border-amber-500/35',
    Icon: Clock,
  },
  moderate: {
    label: 'Moderate',
    className: 'text-sky-300 bg-sky-500/12 border-sky-500/35',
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
      aria-label="Shelter requests and supply needs"
      className="cmd-panel rounded-xl overflow-hidden"
    >
      <div className="cmd-panel-header px-4 py-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Shelter Requests
        </h2>
        <span className="text-xs text-[#94A3B8] font-mono-tabular">
          3 shelters · 283 evacuees
        </span>
      </div>

      <div className="divide-y divide-[#1B2E52]">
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
              className={`w-full text-left px-4 py-3.5 transition-colors block ${
                isSelected
                  ? 'bg-[#22D3EE]/10'
                  : 'bg-[#0B1426] hover:bg-[#101C34]'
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
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-semibold shrink-0 ${badge.className}`}
                >
                  <BadgeIcon className="w-3 h-3" aria-hidden="true" />
                  {badge.label}
                </span>
              </div>

              <p className="text-xs text-[#CBD5E1] mt-1.5">{shelter.urgencyNote}</p>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-tabular text-[#E2E8F0]">
                <span>
                  Water: <strong className="text-[#22D3EE]">{cov.water}</strong>/{shelter.needs.water}
                </span>
                <span>
                  Med Kits: <strong className="text-[#14B8A6]">{cov.medicalKits}</strong>/{shelter.needs.medicalKits}
                </span>
                <span>
                  Blankets: <strong className="text-[#F8FAFC]">{cov.blankets}</strong>/{shelter.needs.blankets}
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
      label: 'Water Cases',
      allocated: allocatedTotal.water,
      stock: DEPOT_SEED.stock.water,
      demand: totalNeeds.water,
      remaining: remainingDepotStock.water,
      barColor: 'bg-[#22D3EE]',
    },
    {
      label: 'Medical Kits',
      allocated: allocatedTotal.medicalKits,
      stock: DEPOT_SEED.stock.medicalKits,
      demand: totalNeeds.medicalKits,
      remaining: remainingDepotStock.medicalKits,
      barColor: 'bg-[#14B8A6]',
    },
    {
      label: 'Blanket Packs',
      allocated: allocatedTotal.blankets,
      stock: DEPOT_SEED.stock.blankets,
      demand: totalNeeds.blankets,
      remaining: remainingDepotStock.blankets,
      barColor: 'bg-[#38BDF8]',
    },
  ];

  return (
    <section
      id="inventory-section"
      aria-label="Depot supplies and vehicle fleet"
      className="cmd-panel rounded-xl overflow-hidden"
    >
      <div className="cmd-panel-header px-4 py-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
          Depot Supplies & Fleet
        </h2>
        <span className="text-xs text-[#94A3B8]">{DEPOT_SEED.name}</span>
      </div>

      {/* Supply Allocation Bars */}
      <div className="p-4 space-y-3 border-b border-[#1B2E52]">
        <div className="flex items-center justify-between text-xs text-[#94A3B8]">
          <span>Wave 1 Draft vs. Depot Stock (vs. 3-Shelter Demand)</span>
          <span className="font-mono-tabular">Units</span>
        </div>

        <div className="space-y-2.5">
          {inventoryBars.map((item) => {
            const pctAllocated = Math.round((item.allocated / item.demand) * 100);
            const pctStock = Math.round((item.stock / item.demand) * 100);
            return (
              <div key={item.label} className="space-y-1 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-[#F8FAFC]">{item.label}</span>
                  <span className="font-mono-tabular text-[#CBD5E1]">
                    {item.allocated} draft · {item.remaining} left ({item.stock}/{item.demand} need)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#081020] border border-[#1B2E52] rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-[#243E6E] absolute left-0 top-0"
                    style={{ width: `${Math.min(100, pctStock)}%` }}
                    aria-hidden="true"
                  />
                  <div
                    className={`h-full ${item.barColor} relative transition-all duration-300`}
                    style={{ width: `${Math.min(100, pctAllocated)}%` }}
                    aria-hidden="true"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Vehicle Fleet Status */}
      <div className="divide-y divide-[#1B2E52]">
        {VEHICLES_SEED.map((vehicle) => {
          const assigned = plan.deliveries.find((d) => d.vehicleId === vehicle.id);
          const runtime = plan.vehicleStatuses?.[vehicle.id];
          const isDown = runtime?.operational === false;
          const utilized = isDown ? 0 : assigned ? assigned.totalItems : 0;

          return (
            <div
              key={vehicle.id}
              className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                isDown ? 'bg-rose-500/10' : 'bg-[#0B1426]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isDown ? (
                  <Wrench className="w-4 h-4 text-rose-300 mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Truck className="w-4 h-4 text-[#22D3EE] mt-0.5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[#F8FAFC]">{vehicle.callSign}</div>
                  <div className={isDown ? 'text-rose-300' : 'text-[#94A3B8]'}>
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
                      ? 'text-rose-300'
                      : assigned?.routeSafety === 'blocked'
                        ? 'text-amber-300'
                        : 'text-emerald-300'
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
