import React from 'react';
import { AlertTriangle, Clock, MapPin, Truck, Wrench } from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { ComputedPlan, Shelter } from '../types/logistics';

interface UrgentSheltersPanelProps {
  plan: ComputedPlan;
  selectedShelterId: string | null;
  onSelectShelter: (shelterId: string) => void;
}

const URGENCY_META: Record<
  Shelter['urgency'],
  { label: string; className: string; Icon: React.FC<{ className?: string }> }
> = {
  urgent: {
    label: 'Urgent',
    className: 'text-[#F87171]',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High',
    className: 'text-[#FBBF24]',
    Icon: Clock,
  },
  moderate: {
    label: 'Moderate',
    className: 'text-[#60A5FA]',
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
      aria-label="Shelter request queue"
      className="bg-[#0F1624]"
    >
      <div className="px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E] flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
          Shelter Request Queue
        </h2>
        <span className="text-xs text-[#94A3B8] font-mono-data">
          3 shelters · 283 evacuees
        </span>
      </div>

      <div className="divide-y divide-[#182235]">
        {SHELTERS_SEED.map((shelter) => {
          const cov = plan.shelterCoverage[shelter.id] ?? {
            water: 0,
            medicalKits: 0,
            blankets: 0,
          };
          const meta = URGENCY_META[shelter.urgency];
          const UrgencyIcon = meta.Icon;
          const isSelected = selectedShelterId === shelter.id;

          return (
            <button
              key={shelter.id}
              type="button"
              onClick={() => onSelectShelter(shelter.id)}
              className={`w-full text-left px-4 py-3 transition-colors block ${
                isSelected ? 'bg-[#162744]' : 'bg-[#0F1624] hover:bg-[#141D2F]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-[#F8FAFC]">
                    {shelter.name}
                  </span>
                  <span className="text-xs text-[#94A3B8] ml-2 font-mono-data">
                    {shelter.evacuees} evacuees
                  </span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${meta.className}`}
                >
                  <UrgencyIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  {meta.label}
                </span>
              </div>

              <p className="text-xs text-[#CBD5E1] mt-1">{shelter.urgencyNote}</p>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono-data text-[#E2E8F0]">
                <span>
                  Water: <strong className="text-[#60A5FA]">{cov.water}</strong>/{shelter.needs.water}
                </span>
                <span>
                  Med Kits: <strong className="text-[#60A5FA]">{cov.medicalKits}</strong>/{shelter.needs.medicalKits}
                </span>
                <span>
                  Blankets: <strong>{cov.blankets}</strong>/{shelter.needs.blankets}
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

  const stockRows = [
    {
      label: 'Water Cases',
      allocated: allocatedTotal.water,
      stock: DEPOT_SEED.stock.water,
      demand: totalNeeds.water,
      remaining: remainingDepotStock.water,
      deficit: Math.max(0, totalNeeds.water - DEPOT_SEED.stock.water),
    },
    {
      label: 'Medical Kits',
      allocated: allocatedTotal.medicalKits,
      stock: DEPOT_SEED.stock.medicalKits,
      demand: totalNeeds.medicalKits,
      remaining: remainingDepotStock.medicalKits,
      deficit: Math.max(0, totalNeeds.medicalKits - DEPOT_SEED.stock.medicalKits),
    },
    {
      label: 'Blanket Packs',
      allocated: allocatedTotal.blankets,
      stock: DEPOT_SEED.stock.blankets,
      demand: totalNeeds.blankets,
      remaining: remainingDepotStock.blankets,
      deficit: Math.max(0, totalNeeds.blankets - DEPOT_SEED.stock.blankets),
    },
  ];

  return (
    <section
      id="inventory-section"
      aria-label="Depot supplies and vehicle fleet"
      className="bg-[#0F1624]"
    >
      <div className="px-4 py-3 border-b border-[#1E2A40] bg-[#131C2E] flex items-center justify-between gap-2">
        <h2 className="font-display text-sm font-semibold text-[#F8FAFC] tracking-tight">
          Depot Stock & Fleet
        </h2>
        <span className="text-xs text-[#94A3B8]">{DEPOT_SEED.name}</span>
      </div>

      {/* Supply Allocation Table */}
      <div className="px-4 py-2.5 border-b border-[#1E2A40] overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#182235] text-[#94A3B8]">
              <th className="py-1.5 pr-2 font-semibold">Supply</th>
              <th className="py-1.5 px-2 font-semibold text-right">Wave 1</th>
              <th className="py-1.5 px-2 font-semibold text-right">Reserve</th>
              <th className="py-1.5 pl-2 font-semibold text-right">Stock / Need</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#182235] font-mono-data">
            {stockRows.map((row) => (
              <tr key={row.label}>
                <td className="py-2 pr-2 font-sans font-medium text-[#F1F5F9]">{row.label}</td>
                <td className="py-2 px-2 text-right font-semibold text-[#60A5FA]">{row.allocated}</td>
                <td className="py-2 px-2 text-right text-[#CBD5E1]">{row.remaining}</td>
                <td className="py-2 pl-2 text-right text-[#CBD5E1]">
                  {row.stock}/{row.demand}{' '}
                  {row.deficit > 0 && (
                    <span className="text-[#FBBF24] font-medium">(-{row.deficit})</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Vehicle Fleet Readiness */}
      <div className="divide-y divide-[#182235]">
        {VEHICLES_SEED.map((vehicle) => {
          const assigned = plan.deliveries.find((d) => d.vehicleId === vehicle.id);
          const runtime = plan.vehicleStatuses?.[vehicle.id];
          const isDown = runtime?.operational === false;
          const utilized = isDown ? 0 : assigned ? assigned.totalItems : 0;

          return (
            <div
              key={vehicle.id}
              className={`px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                isDown ? 'bg-[#221015]' : 'bg-[#0F1624]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {isDown ? (
                  <Wrench className="w-4 h-4 text-[#F87171] mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Truck className="w-4 h-4 text-[#60A5FA] mt-0.5 shrink-0" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold text-[#F8FAFC]">{vehicle.callSign}</div>
                  <div className={isDown ? 'text-[#FCA5A5]' : 'text-[#94A3B8]'}>
                    {isDown
                      ? runtime?.reason ?? 'Out of service — mechanical failure'
                      : `${vehicle.clearanceNote} · ${vehicle.speedLabel}`}
                  </div>
                </div>
              </div>

              <div className="text-right font-mono-data shrink-0">
                <div className="font-semibold text-[#F8FAFC]">
                  {utilized}/{vehicle.capacityItems} cap
                </div>
                <div
                  className={`font-sans font-semibold ${
                    isDown
                      ? 'text-[#FCA5A5]'
                      : assigned?.routeSafety === 'blocked'
                        ? 'text-[#FBBF24]'
                        : 'text-[#34D399]'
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
