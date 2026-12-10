import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ROAD_SEGMENTS_SEED } from '../data/eastbankSeed';
import { ReportCondition, SourceTrust } from '../types/logistics';

interface ReportModalProps {
  isOpen: boolean;
  initialSegmentId?: string;
  onClose: () => void;
  onSubmitReport: (payload: {
    segmentId: string;
    condition: ReportCondition;
    source: string;
    sourceTrust: SourceTrust;
    summary: string;
  }) => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  initialSegmentId,
  onClose,
  onSubmitReport,
}) => {
  const [segmentId, setSegmentId] = useState(initialSegmentId ?? 'bridge-north');
  const [condition, setCondition] = useState<ReportCondition>('blocked');
  const [source, setSource] = useState('Fire Engine 7');
  const [sourceTrust, setSourceTrust] = useState<SourceTrust>('verified');
  const [summary, setSummary] = useState(
    'North Span Bridge blocked — flood debris & 3 ft water over west approach.'
  );

  useEffect(() => {
    if (isOpen) {
      const nextSeg = initialSegmentId ?? 'bridge-north';
      setSegmentId(nextSeg);
      if (nextSeg === 'bridge-north') {
        setCondition('blocked');
        setSource('Fire Engine 7');
        setSourceTrust('verified');
        setSummary(
          'North Span Bridge blocked — flood debris & 3 ft water over west approach.'
        );
      } else {
        const seg = ROAD_SEGMENTS_SEED.find((s) => s.id === nextSeg);
        setCondition('caution');
        setSource('Patrol Unit 3');
        setSourceTrust('verified');
        setSummary(`${seg?.name ?? 'Road segment'} observation updated by field patrol.`);
      }
    }
  }, [isOpen, initialSegmentId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitReport({
      segmentId,
      condition,
      source: source.trim() || 'Field Dispatcher Log',
      sourceTrust,
      summary: summary.trim() || 'Field status updated.',
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#020617]/75 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="cmd-panel rounded-xl w-full max-w-md overflow-hidden">
        <div className="cmd-panel-header px-4 py-3 flex items-center justify-between">
          <h2 id="report-modal-title" className="font-display text-base font-semibold text-[#F8FAFC]">
            Log Road or Bridge Report
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report dialog"
            className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#132240]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
          <div>
            <label htmlFor="report-segment" className="block font-medium text-[#CBD5E1] mb-1">
              Bridge or Road Segment
            </label>
            <select
              id="report-segment"
              value={segmentId}
              onChange={(e) => setSegmentId(e.target.value)}
              className="w-full px-3 py-2 border border-[#243D6B] rounded-md bg-[#081020] text-[#F8FAFC]"
            >
              {ROAD_SEGMENTS_SEED.map((seg) => (
                <option key={seg.id} value={seg.id}>
                  {seg.name} ({seg.kind === 'bridge' ? 'Bridge' : 'Road'})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="report-condition" className="block font-medium text-[#CBD5E1] mb-1">
                Reported Condition
              </label>
              <select
                id="report-condition"
                value={condition}
                onChange={(e) => setCondition(e.target.value as ReportCondition)}
                className="w-full px-3 py-2 border border-[#243D6B] rounded-md bg-[#081020] text-[#F8FAFC]"
              >
                <option value="blocked">Blocked</option>
                <option value="caution">Caution / Standing Water</option>
                <option value="open">Open / Passable</option>
              </select>
            </div>

            <div>
              <label htmlFor="report-trust" className="block font-medium text-[#CBD5E1] mb-1">
                Source Type
              </label>
              <select
                id="report-trust"
                value={sourceTrust}
                onChange={(e) => setSourceTrust(e.target.value as SourceTrust)}
                className="w-full px-3 py-2 border border-[#243D6B] rounded-md bg-[#081020] text-[#F8FAFC]"
              >
                <option value="verified">Verified Responder / DOT</option>
                <option value="sensor">Roadway Sensor</option>
                <option value="citizen">Unverified Citizen Call</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="report-source" className="block font-medium text-[#CBD5E1] mb-1">
              Reporting Source
            </label>
            <input
              id="report-source"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              className="w-full px-3 py-2 border border-[#243D6B] rounded-md bg-[#081020] text-[#F8FAFC]"
              placeholder="e.g., Fire Engine 7, Swiftwater Unit 4"
            />
          </div>

          <div>
            <label htmlFor="report-summary" className="block font-medium text-[#CBD5E1] mb-1">
              Observation Summary
            </label>
            <textarea
              id="report-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full px-3 py-2 border border-[#243D6B] rounded-md bg-[#081020] text-[#F8FAFC]"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#CBD5E1] border border-[#243D6B] bg-[#0D1A33] rounded-md hover:border-[#22D3EE]/50 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-[#04121E] bg-[#22D3EE] rounded-md hover:bg-[#67E8F9]"
            >
              Submit Report & Re-Plan
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
