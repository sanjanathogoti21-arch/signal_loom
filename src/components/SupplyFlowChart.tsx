import React, { useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { DEPOT_SEED, SHELTERS_SEED } from '../data/eastbankSeed';
import { ComputedPlan } from '../types/logistics';

interface SupplyFlowChartProps {
  plan: ComputedPlan;
}

export const SupplyFlowChart: React.FC<SupplyFlowChartProps> = ({ plan }) => {
  const [hoveredFlow, setHoveredFlow] = useState<string | null>(null);

  const stJudeCov = plan.shelterCoverage['shelter-stjude'] ?? {
    water: 0,
    medicalKits: 0,
    blankets: 0,
  };
  const riversideCov = plan.shelterCoverage['shelter-riverside'] ?? {
    water: 0,
    medicalKits: 0,
    blankets: 0,
  };
  const reserve = plan.remainingDepotStock;

  const totalDepot =
    DEPOT_SEED.stock.water + DEPOT_SEED.stock.medicalKits + DEPOT_SEED.stock.blankets;

  const supplyNodes = [
    {
      id: 'water',
      label: 'Water Cases',
      total: DEPOT_SEED.stock.water,
      y: 72,
      color: '#38BDF8',
    },
    {
      id: 'medicalKits',
      label: 'Medical Kits',
      total: DEPOT_SEED.stock.medicalKits,
      y: 162,
      color: '#22D3EE',
    },
    {
      id: 'blankets',
      label: 'Blanket Packs',
      total: DEPOT_SEED.stock.blankets,
      y: 252,
      color: '#34D399',
    },
  ] as const;

  const destNodes = [
    {
      id: 'shelter-stjude',
      label: SHELTERS_SEED[0].name,
      sub: 'Wave 1 · V-1 Truck',
      y: 72,
      cov: stJudeCov,
    },
    {
      id: 'shelter-riverside',
      label: SHELTERS_SEED[1].name,
      sub:
        plan.vehicleStatuses?.v2?.operational === false
          ? 'Paused · V-2 Breakdown'
          : 'Wave 1 · V-2 Van',
      y: 162,
      cov: riversideCov,
    },
    {
      id: 'wave2-reserve',
      label: 'Depot Reserve / Wave 2',
      sub: 'Staged for Oakridge',
      y: 252,
      cov: reserve,
    },
  ];

  const scaleStroke = (qty: number, maxQty = 85) =>
    Math.max(2, Math.min(18, (qty / maxQty) * 18));

  const links: Array<{
    id: string;
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    qty: number;
    color: string;
    label: string;
  }> = [];

  // Depot -> Supply Categories
  for (const s of supplyNodes) {
    links.push({
      id: `depot-${s.id}`,
      fromX: 168,
      fromY: 162,
      toX: 318,
      toY: s.y,
      qty: s.total,
      color: s.color,
      label: `Central Depot → ${s.label}: ${s.total} units stocked`,
    });
  }

  // Supply Categories -> Shelters / Reserve
  for (const s of supplyNodes) {
    for (const d of destNodes) {
      const qty = d.cov[s.id];
      if (qty <= 0) continue;
      links.push({
        id: `${s.id}-${d.id}`,
        fromX: 462,
        fromY: s.y,
        toX: 608,
        toY: d.y,
        qty,
        color: s.color,
        label: `${s.label} → ${d.label}: ${qty} units`,
      });
    }
  }

  return (
    <section
      aria-label="Supply distribution flow from depot to shelters"
      className="bg-[#111B2E] border border-[#24324D] rounded-xl overflow-hidden shadow-sm"
    >
      <div className="px-4 py-3 border-b border-[#24324D] bg-[#0F172A] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ArrowRightLeft className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="text-base font-semibold text-[#F8FAFC]">
              Supply Flow — Depot to Shelter Allocation
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Line thickness scales proportionally to actual draft quantities ({totalDepot} total depot units).
            </p>
          </div>
        </div>
        <span className="text-xs font-mono-tabular text-sky-300">
          {hoveredFlow ?? 'Hover any stream to inspect unit count'}
        </span>
      </div>

      <div className="p-4 bg-[#0B1323] overflow-x-auto">
        <svg
          viewBox="0 0 800 320"
          role="img"
          aria-label="Proportional supply flow diagram from Central Relief Depot through Water, Medical Kits, and Blankets to shelters"
          className="w-full min-w-[580px] max-h-[290px] mx-auto block select-none"
        >
          {/* Curved Flow Paths */}
          {links.map((link) => {
            const c1x = link.fromX + (link.toX - link.fromX) * 0.45;
            const c2x = link.fromX + (link.toX - link.fromX) * 0.55;
            const d = `M ${link.fromX} ${link.fromY} C ${c1x} ${link.fromY}, ${c2x} ${link.toY}, ${link.toX} ${link.toY}`;
            const active = hoveredFlow === link.label;
            return (
              <path
                key={link.id}
                d={d}
                fill="none"
                stroke={link.color}
                strokeWidth={scaleStroke(link.qty)}
                strokeOpacity={active ? 0.9 : 0.38}
                strokeLinecap="round"
                onMouseEnter={() => setHoveredFlow(link.label)}
                onMouseLeave={() => setHoveredFlow(null)}
                className="cursor-pointer transition-opacity duration-150"
              />
            );
          })}

          {/* Left Column: Central Relief Depot */}
          <g transform="translate(20, 126)">
            <rect
              width="148"
              height="72"
              rx="10"
              fill="#111B2E"
              stroke="#0EA5E9"
              strokeWidth="1.6"
            />
            <text x="74" y="25" textAnchor="middle" fontSize="12" fontWeight="700" fill="#F8FAFC">
              {DEPOT_SEED.name}
            </text>
            <text x="74" y="43" textAnchor="middle" fontSize="11" fill="#7DD3FC" fontWeight="600">
              {totalDepot} total units
            </text>
            <text x="74" y="59" textAnchor="middle" fontSize="10" fill="#94A3B8">
              80W · 28M · 85B
            </text>
          </g>

          {/* Middle Column: Supply Categories */}
          {supplyNodes.map((s) => (
            <g key={s.id} transform={`translate(318, ${s.y - 28})`}>
              <rect
                width="144"
                height="56"
                rx="8"
                fill="#111B2E"
                stroke={s.color}
                strokeWidth="1.3"
              />
              <text x="72" y="23" textAnchor="middle" fontSize="12" fontWeight="600" fill="#F8FAFC">
                {s.label}
              </text>
              <text x="72" y="41" textAnchor="middle" fontSize="11" fontWeight="600" fill={s.color}>
                {s.total} stocked
              </text>
            </g>
          ))}

          {/* Right Column: Destinations */}
          {destNodes.map((d) => {
            const total = d.cov.water + d.cov.medicalKits + d.cov.blankets;
            return (
              <g key={d.id} transform={`translate(608, ${d.y - 30})`}>
                <rect
                  width="172"
                  height="60"
                  rx="8"
                  fill="#111B2E"
                  stroke={total > 0 ? '#33486B' : '#EF4444'}
                  strokeWidth="1.4"
                />
                <text x="86" y="20" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#F8FAFC">
                  {d.label}
                </text>
                <text x="86" y="36" textAnchor="middle" fontSize="10" fill="#94A3B8">
                  {d.sub}
                </text>
                <text x="86" y="50" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#7DD3FC">
                  {total > 0
                    ? `${d.cov.water}W · ${d.cov.medicalKits}M · ${d.cov.blankets}B`
                    : '0 allocated (V-2 paused)'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};
