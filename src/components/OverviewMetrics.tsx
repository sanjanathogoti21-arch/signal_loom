import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Clock,
  ClipboardList,
  Package,
  Truck,
} from 'lucide-react';
import { animate } from 'motion/react';
import { DEPOT_SEED, SHELTERS_SEED, VEHICLES_SEED } from '../data/eastbankSeed';
import { ComputedPlan } from '../types/logistics';

interface OverviewMetricsProps {
  plan: ComputedPlan;
  variant?: 'dock' | 'grid';
}

const AnimatedNumber: React.FC<{ value: number; suffix?: string }> = ({
  value,
  suffix = '',
}) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(display, value, {
      duration: 0.45,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className="font-mono-tabular">
      {display}
      {suffix}
    </span>
  );
};

export const OverviewMetrics: React.FC<OverviewMetricsProps> = ({
  plan,
  variant = 'dock',
}) => {
  const totalNeeds = SHELTERS_SEED.reduce(
    (acc, s) => ({
      water: acc.water + s.needs.water,
      medicalKits: acc.medicalKits + s.needs.medicalKits,
      blankets: acc.blankets + s.needs.blankets,
    }),
    { water: 0, medicalKits: 0, blankets: 0 }
  );

  const waterDeficit = Math.max(0, totalNeeds.water - DEPOT_SEED.stock.water);
  const medDeficit = Math.max(0, totalNeeds.medicalKits - DEPOT_SEED.stock.medicalKits);
  const blanketDeficit = Math.max(0, totalNeeds.blankets - DEPOT_SEED.stock.blankets);
  const totalShortageItems = waterDeficit + medDeficit + blanketDeficit;

  const operationalVehicles = VEHICLES_SEED.filter(
    (v) => plan.vehicleStatuses?.[v.id]?.operational !== false
  ).length;
  const activeDeliveries = plan.deliveries.filter(
    (d) => !d.vehicleUnavailableReason && d.routeSafety !== 'blocked'
  );
  const avgEta =
    activeDeliveries.length > 0
      ? Math.round(
          activeDeliveries.reduce((sum, d) => sum + d.etaMinutes, 0) /
            activeDeliveries.length
        )
      : 0;

  const totalDepotItems =
    DEPOT_SEED.stock.water + DEPOT_SEED.stock.medicalKits + DEPOT_SEED.stock.blankets;
  const remainingDepotItems =
    plan.remainingDepotStock.water +
    plan.remainingDepotStock.medicalKits +
    plan.remainingDepotStock.blankets;

  const urgentCount = SHELTERS_SEED.filter((s) => s.urgency === 'urgent').length;
  const totalEvacuees = SHELTERS_SEED.reduce((sum, s) => sum + s.evacuees, 0);
  const openOrdersCount = plan.deliveries.length + plan.deferredShelters.length;

  const cards = [
    {
      label: 'Open Relief Orders',
      numValue: openOrdersCount,
      suffix: '',
      totalSuffix: '',
      sub: `${plan.deliveries.length} Wave 1 · ${plan.deferredShelters.length} Wave 2`,
      status: plan.hasUncertainActiveRoute ? '1 route uncertain' : 'Drafts active',
      tone: plan.hasUncertainActiveRoute ? 'text-amber-400' : 'text-sky-400',
      Icon: ClipboardList,
    },
    {
      label: 'Vehicles Staged / Route',
      numValue: operationalVehicles,
      suffix: `/${VEHICLES_SEED.length}`,
      totalSuffix: '',
      sub:
        operationalVehicles < VEHICLES_SEED.length
          ? 'V-2 mechanical breakdown'
          : 'V-1 & V-2 operational',
      status:
        operationalVehicles < VEHICLES_SEED.length ? 'Capacity reduced' : 'Fleet ready',
      tone:
        operationalVehicles < VEHICLES_SEED.length ? 'text-red-400' : 'text-emerald-400',
      Icon: Truck,
    },
    {
      label: 'Average Delivery ETA',
      numValue: avgEta,
      suffix: avgEta > 0 ? ' min' : '',
      totalSuffix: avgEta === 0 ? 'Paused' : '',
      sub:
        plan.deliveries[0]?.etaMinutes > plan.deliveries[0]?.baselineEtaMinutes
          ? `Includes +${plan.deliveries[0].etaMinutes - plan.deliveries[0].baselineEtaMinutes}m detour`
          : 'Baseline river crossings',
      status:
        plan.deliveries[0]?.routeSafety === 'blocked'
          ? 'Blocked route'
          : plan.deliveries[0]?.etaMinutes > 12
            ? 'Detour delay'
            : 'Nominal transit',
      tone:
        plan.deliveries[0]?.routeSafety === 'blocked'
          ? 'text-red-400'
          : plan.deliveries[0]?.etaMinutes > 12
            ? 'text-amber-400'
            : 'text-sky-400',
      Icon: Clock,
    },
    {
      label: 'Supply Shortages',
      numValue: totalShortageItems,
      suffix: ' items',
      totalSuffix: '',
      sub: `${waterDeficit}W · ${medDeficit}M · ${blanketDeficit}B deficit`,
      status: 'Depot rationed to Wave 1',
      tone: 'text-orange-400',
      Icon: AlertTriangle,
    },
    {
      label: 'Active Shelters',
      numValue: SHELTERS_SEED.length,
      suffix: '',
      totalSuffix: '',
      sub: `${totalEvacuees} evacuees · ${urgentCount} urgent`,
      status: 'St. Jude #1 priority',
      tone: 'text-red-400',
      Icon: Building2,
    },
    {
      label: 'Depot Inventory',
      numValue: remainingDepotItems,
      suffix: `/${totalDepotItems}`,
      totalSuffix: '',
      sub: `${plan.remainingDepotStock.water}W · ${plan.remainingDepotStock.medicalKits}M · ${plan.remainingDepotStock.blankets}B left`,
      status: 'After Wave 1 draft',
      tone: 'text-cyan-400',
      Icon: Package,
    },
  ];

  if (variant === 'dock') {
    return (
      <section
        id="overview-section"
        aria-label="Floating emergency KPI dock"
        className="bg-[#0B1424]/85 backdrop-blur-md border border-[#243554]/90 rounded-xl shadow-2xl overflow-hidden"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 divide-x divide-y xl:divide-y-0 divide-[#1E2E4A]">
          {cards.map((card) => {
            const Icon = card.Icon;
            return (
              <div
                key={card.label}
                className="px-2.5 py-1.5 flex flex-col justify-between min-w-0 hover:bg-[#132038]/60 transition-colors"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-medium text-[#94A3B8] truncate">
                    {card.label}
                  </span>
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${card.tone}`} aria-hidden="true" />
                </div>
                <div className="mt-0.5 flex items-baseline justify-between gap-2">
                  <span className="font-display text-base sm:text-lg font-bold text-[#F8FAFC] leading-none">
                    {card.totalSuffix ? (
                      card.totalSuffix
                    ) : (
                      <AnimatedNumber value={card.numValue} suffix={card.suffix} />
                    )}
                  </span>
                  <span className={`text-[11px] font-semibold truncate ${card.tone}`}>
                    {card.status}
                  </span>
                </div>
                <div className="text-[10.5px] text-[#CBD5E1] mt-0.5 font-mono-tabular truncate">
                  {card.sub}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section id="overview-section" aria-label="Emergency overview metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {cards.map((card) => {
          const Icon = card.Icon;
          return (
            <div
              key={card.label}
              className="bg-[#111B2E] border border-[#24324D] rounded-xl p-4 shadow-sm hover:border-[#354B73] transition-colors flex flex-col justify-between"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-medium text-[#94A3B8]">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 shrink-0 ${card.tone}`} aria-hidden="true" />
              </div>

              <div className="mt-2.5">
                <div className="font-display text-2xl font-bold text-[#F8FAFC] font-mono-tabular tracking-tight">
                  {card.totalSuffix ? (
                    card.totalSuffix
                  ) : (
                    <AnimatedNumber value={card.numValue} suffix={card.suffix} />
                  )}
                </div>
                <div className="text-xs text-[#CBD5E1] mt-1 font-mono-tabular">
                  {card.sub}
                </div>
              </div>

              <div className={`mt-2.5 pt-2 border-t border-[#1E2B45] text-xs font-semibold ${card.tone}`}>
                {card.status}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
