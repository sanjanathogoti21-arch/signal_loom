import React from 'react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { ComputedPlan } from '../types/logistics';

interface SupplyFlowChartProps {
  plan: ComputedPlan;
}

export const SupplyFlowChart: React.FC<SupplyFlowChartProps> = ({ plan }) => {
  const totalStock =
    DEPOT_SEED.stock.water + DEPOT_SEED.stock.medicalKits + DEPOT_SEED.stock.blankets;
  const allocatedSum =
    plan.allocatedTotal.water +
    plan.allocatedTotal.medicalKits +
    plan.allocatedTotal.blankets;
  const reserveSum =
    plan.remainingDepotStock.water +
    plan.remainingDepotStock.medicalKits +
    plan.remainingDepotStock.blankets;

  const d1 = plan.deliveries[0];
  const d2 = plan.deliveries[1];

  const categories = [
    {
      label: 'Water Cases',
      stock: DEPOT_SEED.stock.water,
      allocated: plan.allocatedTotal.water,
      demand: SHELTERS_SEED.reduce((s, x) => s + x.needs.water, 0),
      color: '#22D3EE',
    },
    {
      label: 'Medical Kits',
      stock: DEPOT_SEED.stock.medicalKits,
      allocated: plan.allocatedTotal.medicalKits,
      demand: SHELTERS_SEED.reduce((s, x) => s + x.needs.medicalKits, 0),
      color: '#14B8A6',
    },
    {
      label: 'Blanket Packs',
      stock: DEPOT_SEED.stock.blankets,
      allocated: plan.allocatedTotal.blankets,
      demand: SHELTERS_SEED.reduce((s, x) => s + x.needs.blankets, 0),
      color: '#38BDF8',
    },
  ];

  return (
    <section
      aria-label="Supply distribution and shelter coverage chart"
      className="cmd-panel rounded-xl overflow-hidden"
    >
      <div className="cmd-panel-header px-4 py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#F8FAFC]">
            Supply Flow & Coverage Matrix
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Real-time distribution from Central Relief Depot ({totalStock} units) to Wave 1 fleet and shelter demand.
          </p>
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-[#22D3EE] whitespace-nowrap">
          {allocatedSum}/{totalStock} Wave 1 · {reserveSum} Reserve
        </span>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* SVG Flow Diagram: Depot -> Vehicles -> Shelters */}
        <div className="md:col-span-7 bg-[#081020] border border-[#1B2E52] rounded-lg p-3">
          <svg
            viewBox="0 0 540 190"
            role="img"
            aria-label="Proportional supply flow from Central Relief Depot through vehicles to shelters"
            className="w-full h-auto block"
          >
            {/* Column Titles */}
            <text x="12" y="16" fontSize="10" fontWeight="600" fill="#94A3B8">
              DEPOT STOCK
            </text>
            <text x="208" y="16" fontSize="10" fontWeight="600" fill="#94A3B8">
              WAVE 1 FLEET
            </text>
            <text x="394" y="16" fontSize="10" fontWeight="600" fill="#94A3B8">
              SHELTERS
            </text>

            {/* Depot Node */}
            <rect
              x="12"
              y="32"
              width="124"
              height="140"
              rx="8"
              fill="#0D1A33"
              stroke="#22D3EE"
              strokeOpacity="0.45"
            />
            <text x="24" y="54" fontSize="11.5" fontWeight="700" fill="#F8FAFC">
              Central Depot
            </text>
            <text x="24" y="72" fontSize="11" fill="#67E8F9" fontWeight="600">
              {totalStock} total units
            </text>
            <text x="24" y="102" fontSize="10" fill="#94A3B8">
              Staged: {allocatedSum} units
            </text>
            <text x="24" y="120" fontSize="10" fill="#94A3B8">
              Wave 2: {reserveSum} units
            </text>
            <text x="24" y="152" fontSize="9.5" fill="#FCD34D">
              Shortage: 29 vs demand
            </text>

            {/* Connecting Flow Paths: Depot -> Vehicles */}
            <path
              d="M 136 68 C 170 68, 174 56, 206 56"
              fill="none"
              stroke={d1?.routeSafety === 'blocked' ? '#F43F5E' : '#22D3EE'}
              strokeWidth={Math.max(2, ((d1?.totalItems ?? 0) / 85) * 9)}
              strokeOpacity={d1?.totalItems ? 0.65 : 0.2}
            />
            <path
              d="M 136 112 C 170 112, 174 114, 206 114"
              fill="none"
              stroke={d2?.vehicleUnavailableReason ? '#F43F5E' : '#14B8A6'}
              strokeWidth={Math.max(2, ((d2?.totalItems ?? 0) / 85) * 9)}
              strokeOpacity={d2?.totalItems ? 0.65 : 0.25}
              strokeDasharray={d2?.totalItems ? undefined : '4 4'}
            />
            <path
              d="M 136 154 C 240 154, 300 156, 392 156"
              fill="none"
              stroke="#64748B"
              strokeWidth="2.5"
              strokeDasharray="4 4"
              strokeOpacity="0.6"
            />

            {/* Vehicle 1 Node */}
            <rect
              x="206"
              y="32"
              width="126"
              height="48"
              rx="7"
              fill="#0E1E3A"
              stroke={d1?.routeSafety === 'blocked' ? '#F43F5E' : '#22D3EE'}
              strokeOpacity="0.65"
            />
            <text x="216" y="51" fontSize="11" fontWeight="700" fill="#F8FAFC">
              {VEHICLES_SEED[0].callSign.split(' ')[0]} · Heavy Truck
            </text>
            <text x="216" y="68" fontSize="10" fill={d1?.totalItems ? '#67E8F9' : '#FDA4AF'}>
              {d1?.totalItems ?? 0}/85 items
            </text>

            {/* Vehicle 2 Node */}
            <rect
              x="206"
              y="90"
              width="126"
              height="48"
              rx="7"
              fill={d2?.vehicleUnavailableReason ? '#260E18' : '#0E1E3A'}
              stroke={d2?.vehicleUnavailableReason ? '#F43F5E' : '#14B8A6'}
              strokeOpacity="0.65"
            />
            <text x="216" y="109" fontSize="11" fontWeight="700" fill="#F8FAFC">
              {VEHICLES_SEED[1].callSign.split(' ')[0]} · Sprinter Van
            </text>
            <text
              x="216"
              y="126"
              fontSize="10"
              fill={d2?.vehicleUnavailableReason ? '#FDA4AF' : '#5EEAD4'}
            >
              {d2?.vehicleUnavailableReason ? 'Out of service' : `${d2?.totalItems ?? 0}/55 items`}
            </text>

            {/* Connecting Flow Paths: Vehicles -> Shelters */}
            <path
              d="M 332 56 C 362 56, 366 54, 392 54"
              fill="none"
              stroke={d1?.routeSafety === 'blocked' ? '#F43F5E' : '#22D3EE'}
              strokeWidth={Math.max(2, ((d1?.totalItems ?? 0) / 85) * 9)}
              strokeOpacity={d1?.totalItems ? 0.65 : 0.2}
            />
            <path
              d="M 332 114 C 362 114, 366 106, 392 106"
              fill="none"
              stroke={d2?.vehicleUnavailableReason ? '#F43F5E' : '#14B8A6'}
              strokeWidth={Math.max(2, ((d2?.totalItems ?? 0) / 85) * 9)}
              strokeOpacity={d2?.totalItems ? 0.65 : 0.25}
              strokeDasharray={d2?.totalItems ? undefined : '4 4'}
            />

            {/* Shelter 1: St. Jude */}
            <rect x="392" y="32" width="136" height="42" rx="7" fill="#1D1120" stroke="#F43F5E" strokeOpacity="0.55" />
            <text x="402" y="50" fontSize="10.5" fontWeight="700" fill="#F8FAFC">
              St. Jude (#1 Urgent)
            </text>
            <text x="402" y="65" fontSize="9.5" fill="#FDA4AF">
              {plan.shelterCoverage['shelter-stjude']?.water ?? 0}W · {plan.shelterCoverage['shelter-stjude']?.medicalKits ?? 0}M · {plan.shelterCoverage['shelter-stjude']?.blankets ?? 0}B
            </text>

            {/* Shelter 2: Riverside */}
            <rect x="392" y="84" width="136" height="42" rx="7" fill="#1D180C" stroke="#F59E0B" strokeOpacity="0.55" />
            <text x="402" y="102" fontSize="10.5" fontWeight="700" fill="#F8FAFC">
              Riverside (#2 High)
            </text>
            <text x="402" y="117" fontSize="9.5" fill="#FCD34D">
              {plan.shelterCoverage['shelter-riverside']?.water ?? 0}W · {plan.shelterCoverage['shelter-riverside']?.medicalKits ?? 0}M · {plan.shelterCoverage['shelter-riverside']?.blankets ?? 0}B
            </text>

            {/* Shelter 3: Oakridge */}
            <rect x="392" y="136" width="136" height="42" rx="7" fill="#0B1E36" stroke="#38BDF8" strokeOpacity="0.45" />
            <text x="402" y="154" fontSize="10.5" fontWeight="700" fill="#F8FAFC">
              Oakridge (Wave 2)
            </text>
            <text x="402" y="169" fontSize="9.5" fill="#94A3B8">
              Queued · 18h reserve
            </text>
          </svg>
        </div>

        {/* Category Stock vs Demand Breakdown */}
        <div className="md:col-span-5 space-y-3">
          {categories.map((cat) => {
            const stockPct = Math.min(100, Math.round((cat.stock / cat.demand) * 100));
            const allocPct = Math.min(100, Math.round((cat.allocated / cat.demand) * 100));
            const deficit = Math.max(0, cat.demand - cat.stock);
            return (
              <div
                key={cat.label}
                className="rounded-lg bg-[#081020] border border-[#1B2E52] p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#F8FAFC]">{cat.label}</span>
                  <span className="font-mono-tabular text-[#94A3B8]">
                    {cat.allocated} staged / {cat.stock} depot / {cat.demand} need
                  </span>
                </div>
                <div className="h-2.5 w-full bg-[#11203D] rounded-full overflow-hidden relative">
                  <div
                    className="h-full bg-[#243E6E] absolute inset-y-0 left-0 rounded-full"
                    style={{ width: `${stockPct}%` }}
                    aria-hidden="true"
                  />
                  <div
                    className="h-full relative rounded-full transition-all duration-300"
                    style={{ width: `${allocPct}%`, backgroundColor: cat.color }}
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                  <span className="text-[#94A3B8]">
                    Depot covers {stockPct}% of total demand
                  </span>
                  <span className="text-amber-300 font-semibold">
                    {deficit > 0 ? `${deficit} deficit` : 'Fully stocked'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
