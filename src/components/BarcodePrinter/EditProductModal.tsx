'use client';
import React, { useEffect, useState } from 'react';
import { X, Save, Wand2, Package } from 'lucide-react';
import {
  BARCODE_FORMATS,
  BarcodeConfigData,
  BarcodeFormat,
  BarcodeProductData,
} from './types';
import { generateBarcodeCode } from './utils';

interface EditProductModalProps {
  isOpen: boolean;
  product: BarcodeProductData | null;
  config: BarcodeConfigData;
  onClose: () => void;
  onSave: (updated: BarcodeProductData, nextSequence?: number) => Promise<void> | void;
}

export const EditProductModal: React.FC<EditProductModalProps> = ({
  isOpen,
  product,
  config,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<BarcodeProductData | null>(null);
  const [nextSeq, setNextSeq] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen && product) {
      setDraft({
        ...product,
        customFields: { ...(product.customFields || {}) },
      });
      setNextSeq(undefined);
    }
  }, [isOpen, product]);

  if (!isOpen || !draft) return null;

  const handleAutoCode = () => {
    const gen = generateBarcodeCode(config.codeGen, nextSeq);
    setDraft((prev) => (prev ? { ...prev, productCode: gen.code } : prev));
    setNextSeq(gen.nextSequence);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.productName.trim() || !draft.productCode.trim()) return;
    setSaving(true);
    try {
      await onSave(
        {
          ...draft,
          productName: draft.productName.trim(),
          productCode: draft.productCode.trim(),
          price: Number(draft.price) || 0,
          copies: Math.max(1, Number(draft.copies) || 1),
        },
        nextSeq
      );
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-[#0B2830] text-white px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00BCD4] text-white flex items-center justify-center">
              <Package size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold leading-tight">Edit Product Details</h3>
              <p className="text-[11px] text-cyan-100/80">
                Update name, barcode code, price, copies, or any custom column
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                autoFocus
                value={draft.productName}
                onChange={(e) => setDraft({ ...draft, productName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Product Code / Barcode <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={draft.productCode}
                  onChange={(e) => setDraft({ ...draft, productCode: e.target.value })}
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-[#0B2830] focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
                />
                <button
                  type="button"
                  onClick={handleAutoCode}
                  className="px-3.5 py-2.5 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[#0B2830] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Wand2 size={14} className="text-[#00BCD4]" />
                  Auto Generate
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Sale Price ({draft.currency || config.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) || 0 })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                MRP (Original Price)
              </label>
              <input
                type="number"
                step="0.01"
                value={draft.mrp ?? ''}
                placeholder="Optional"
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    mrp: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Label Copies
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={draft.copies}
                onChange={(e) =>
                  setDraft({ ...draft, copies: Math.max(1, Number(e.target.value) || 1) })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Barcode Format
              </label>
              <select
                value={draft.barcodeFormat || config.codeGen.format || 'CODE128'}
                onChange={(e) =>
                  setDraft({ ...draft, barcodeFormat: e.target.value as BarcodeFormat })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              >
                {BARCODE_FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label} — {f.hint}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom Columns */}
          {config.customColumns.length > 0 && (
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Custom Columns
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {config.customColumns.map((col) => (
                  <div key={col.key}>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      {col.label}
                    </label>
                    <input
                      type={
                        col.type === 'number' || col.type === 'currency'
                          ? 'number'
                          : col.type === 'date'
                          ? 'date'
                          : 'text'
                      }
                      value={draft.customFields?.[col.key] ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          customFields: {
                            ...draft.customFields,
                            [col.key]: e.target.value,
                          },
                        })
                      }
                      placeholder={`Enter ${col.label.toLowerCase()}`}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer inside form for Enter submit */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-sm font-bold inline-flex items-center gap-2 shadow-md disabled:opacity-60 cursor-pointer"
            >
              <Save size={15} />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
