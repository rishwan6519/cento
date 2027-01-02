'use client';
import React from 'react';
import { X, Printer, CheckCircle2, Sparkles } from 'lucide-react';
import { BarcodeConfigData } from './types';
import { PaperSetupPanel } from './PaperSetupPanel';

interface PaperSetupModalProps {
  isOpen: boolean;
  isFirstTime: boolean;
  config: BarcodeConfigData;
  onChange: (next: BarcodeConfigData) => void;
  onConfirm: () => void;
  onClose?: () => void;
  saving?: boolean;
}

export const PaperSetupModal: React.FC<PaperSetupModalProps> = ({
  isOpen,
  isFirstTime,
  config,
  onChange,
  onConfirm,
  onClose,
  saving = false,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#F8FAFC] w-full max-w-5xl max-h-[92vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0B2830] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#00BCD4] text-white flex items-center justify-center shadow-lg">
              {isFirstTime ? <Sparkles size={20} /> : <Printer size={20} />}
            </div>
            <div>
              <h2 className="text-lg font-bold leading-tight">
                {isFirstTime ? 'Welcome! Configure Your Printable Paper' : 'Edit Paper Size, Margins & Label Layout'}
              </h2>
              <p className="text-xs text-cyan-100/80">
                {isFirstTime
                  ? 'Set your paper size (A3, A4, Thermal, Custom mm), margins & label grid. You can edit this anytime!'
                  : 'Changes automatically apply to your label preview and print sheets.'}
              </p>
            </div>
          </div>
          {!isFirstTime && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          <PaperSetupPanel config={config} onChange={onChange} compact />
        </div>

        {/* Footer */}
        <div className="bg-white border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            Tip: Click the <strong>Paper Badge</strong> in the header anytime to modify these settings later.
          </p>
          <div className="flex items-center gap-2.5">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
              >
                {isFirstTime ? 'Use Default A4' : 'Cancel'}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={onConfirm}
              className="px-6 py-2.5 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-orange-500/25 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 size={16} />
              {saving ? 'Saving...' : isFirstTime ? 'Save & Start Designing' : 'Apply Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
