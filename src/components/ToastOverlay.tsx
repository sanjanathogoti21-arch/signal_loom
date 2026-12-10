import React from 'react';
import { AlertTriangle, MapPin, OctagonX, SearchCheck, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ComputedPlan, PlanChangeAlert } from '../types/logistics';

interface ToastOverlayProps {
  changeAlert: PlanChangeAlert | null;
  plan: ComputedPlan;
  activeCheckSegmentIds: Set<string>;
  onDismiss: () => void;
  onFocusLocation: (locationId: string) => void;
  onRequestGroundCheck: (segmentId: string) => void;
}

export const ToastOverlay: React.FC<ToastOverlayProps> = ({
  changeAlert,
  plan,
  activeCheckSegmentIds,
  onDismiss,
  onFocusLocation,
  onRequestGroundCheck,
}) => {
  const isCritical =
    changeAlert?.title.toLowerCase().includes('blocked') ||
    changeAlert?.title.toLowerCase().includes('breakdown') ||
    plan.deliveries[0]?.routeSafety === 'blocked';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-[64px] left-4 right-4 sm:left-auto sm:right-4 z-40 max-w-sm"
    >
      <AnimatePresence mode="wait">
        {changeAlert && (
          <motion.div
            key={changeAlert.title}
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            className={`pointer-events-auto rounded-xl border backdrop-blur-md shadow-2xl p-3.5 text-xs ${
              isCritical
                ? 'bg-[#281018]/92 border-red-500/60 text-red-100'
                : 'bg-[#261B0B]/92 border-amber-500/60 text-amber-100'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2 min-w-0">
                {isCritical ? (
                  <OctagonX className="w-4 h-4 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="min-w-0 space-y-1">
                  <div className="font-semibold text-sm text-[#F8FAFC]">
                    {changeAlert.title}
                  </div>
                  <p className="text-[#E2E8F0] leading-snug">
                    <strong className="text-[#F8FAFC]">Affected:</strong> {changeAlert.affectedDelivery}
                  </p>
                  <p className="text-[#E2E8F0] leading-snug">
                    <strong className="text-[#F8FAFC]">Revised plan:</strong> {changeAlert.revisedRecommendation}
                  </p>
                  <p className="text-[#CBD5E1] leading-snug">{changeAlert.explanation}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss alert notification"
                className="p-1 rounded-md text-[#CBD5E1] hover:text-white hover:bg-white/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {changeAlert.targetSegmentId && (
                <button
                  type="button"
                  onClick={() => onFocusLocation(changeAlert.targetSegmentId!)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0F172A]/80 border border-[#33486B] text-sky-300 hover:text-sky-200 font-medium"
                >
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  Locate on Map
                </button>
              )}

              {changeAlert.requiresGroundCheck && changeAlert.targetSegmentId && (
                <button
                  type="button"
                  onClick={() => onRequestGroundCheck(changeAlert.targetSegmentId!)}
                  disabled={activeCheckSegmentIds.has(changeAlert.targetSegmentId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-400/50 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 disabled:opacity-60 font-semibold"
                >
                  <SearchCheck className="w-3 h-3" aria-hidden="true" />
                  {activeCheckSegmentIds.has(changeAlert.targetSegmentId)
                    ? 'Ground check requested'
                    : `Request ground check (${
                        plan.evaluatedSegments[changeAlert.targetSegmentId]?.segment.name
                      })`}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
