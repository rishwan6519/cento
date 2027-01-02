'use client';
import React, { useState } from 'react';
import {
  History,
  Package,
  Printer,
  Trash2,
  Search,
  RotateCcw,
  FileDown,
  Clock,
  Layers,
  Download,
  CheckCircle2,
  Edit3,
} from 'lucide-react';
import {
  BarcodeConfigData,
  BarcodePrintHistoryData,
  BarcodeProductData,
} from './types';
import { exportProductsFile } from './utils';
import { EditProductModal } from './EditProductModal';

interface HistoryPanelProps {
  config: BarcodeConfigData;
  history: BarcodePrintHistoryData[];
  savedProducts: BarcodeProductData[];
  onLoadHistoryBatch: (batch: BarcodePrintHistoryData) => void;
  onReprintHistoryBatch: (batch: BarcodePrintHistoryData) => void;
  onDeleteHistory: (id: string) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onUpdateProduct?: (item: BarcodeProductData) => Promise<void>;
  onSelectAllSavedForPrint: (items: BarcodeProductData[]) => void;
}

export const HistoryPanel: React.FC<HistoryPanelProps> = ({
  config,
  history,
  savedProducts,
  onLoadHistoryBatch,
  onReprintHistoryBatch,
  onDeleteHistory,
  onDeleteProduct,
  onUpdateProduct,
  onSelectAllSavedForPrint,
}) => {
  const [subTab, setSubTab] = useState<'jobs' | 'catalog'>('jobs');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<BarcodeProductData | null>(null);

  const filteredHistory = history.filter((h) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      h.jobName.toLowerCase().includes(q) ||
      h.templateName.toLowerCase().includes(q) ||
      h.products?.some(
        (p) =>
          p.productName.toLowerCase().includes(q) ||
          p.productCode.toLowerCase().includes(q)
      )
    );
  });

  const filteredProducts = savedProducts.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      p.productName.toLowerCase().includes(q) ||
      p.productCode.toLowerCase().includes(q) ||
      Object.values(p.customFields || {}).some((v) => String(v).toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      {/* Sub-tabs & Search */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setSubTab('jobs')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              subTab === 'jobs' ? 'bg-[#0B2830] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <History size={13} /> Print History ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('catalog')}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              subTab === 'catalog' ? 'bg-[#0B2830] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package size={13} /> Saved Product Details ({savedProducts.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={subTab === 'jobs' ? 'Search batch or SKU...' : 'Search saved products...'}
              className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium w-60 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:bg-white"
            />
          </div>
          {subTab === 'catalog' && filteredProducts.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => exportProductsFile(filteredProducts, config.customColumns, 'xlsx', 'saved-barcode-catalog')}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Download size={13} /> Excel
              </button>
              <button
                type="button"
                onClick={() => onSelectAllSavedForPrint(filteredProducts)}
                className="px-3 py-1.5 rounded-lg bg-[#FF5722] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Printer size={13} /> Print Filtered
              </button>
            </>
          )}
        </div>
      </div>

      {/* Jobs List */}
      {subTab === 'jobs' && (
        <div className="space-y-3">
          {filteredHistory.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
              <History size={34} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-bold text-slate-600">No print history saved yet</p>
              <p className="text-xs mt-1">
                Every batch you print, export as PDF, or save will appear here for one-click reprint.
              </p>
            </div>
          ) : (
            filteredHistory.map((batch) => {
              const isExpanded = expandedId === batch._id;
              return (
                <div
                  key={batch._id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden"
                >
                  <div className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{batch.jobName}</h4>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            batch.actionType === 'print'
                              ? 'bg-orange-50 text-orange-700'
                              : batch.actionType === 'pdf'
                              ? 'bg-cyan-50 text-cyan-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          {batch.actionType === 'print' ? (
                            <span className="inline-flex items-center gap-1"><Printer size={10} /> Printed</span>
                          ) : batch.actionType === 'pdf' ? (
                            <span className="inline-flex items-center gap-1"><FileDown size={10} /> PDF</span>
                          ) : (
                            <span className="inline-flex items-center gap-1"><CheckCircle2 size={10} /> Saved</span>
                          )}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock size={11} />
                          {new Date(batch.createdAt).toLocaleString()}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Layers size={11} />
                          {batch.totalLabels} labels · {batch.totalPages} page(s)
                        </span>
                        <span>
                          {batch.paperPreset} ({batch.paperWidth}×{batch.paperHeight} mm, {batch.orientation})
                        </span>
                        <span className="font-semibold text-slate-700">
                          Template: {batch.templateName}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : batch._id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        {isExpanded ? 'Hide Items' : `View (${batch.products?.length || 0})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadHistoryBatch(batch)}
                        className="px-3 py-1.5 rounded-lg border border-cyan-200 bg-cyan-50 hover:bg-cyan-100 text-xs font-bold text-[#0B2830] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw size={12} /> Load
                      </button>
                      <button
                        type="button"
                        onClick={() => onReprintHistoryBatch(batch)}
                        className="px-3.5 py-1.5 rounded-lg bg-[#0B2830] hover:bg-[#154552] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer size={12} className="text-[#00BCD4]" /> Reprint
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHistory(batch._id)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer"
                        title="Delete history entry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {isExpanded && batch.products?.length > 0 && (
                    <div className="border-t border-slate-100 bg-slate-50/70 p-4 overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10px] uppercase text-slate-500 font-bold border-b border-slate-200">
                          <tr>
                            <th className="py-1.5 pr-3">Product Name</th>
                            <th className="py-1.5 pr-3">Code</th>
                            <th className="py-1.5 pr-3">Price</th>
                            <th className="py-1.5 pr-3">Copies</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/60">
                          {batch.products.map((p, i) => (
                            <tr key={`${batch._id}-${i}`}>
                              <td className="py-1.5 pr-3 font-semibold text-slate-800">{p.productName}</td>
                              <td className="py-1.5 pr-3 font-mono text-[#0B2830]">{p.productCode}</td>
                              <td className="py-1.5 pr-3">{p.currency}{p.price}</td>
                              <td className="py-1.5 pr-3 font-bold">{p.copies}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Saved Product Details Catalog */}
      {subTab === 'catalog' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          {filteredProducts.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <Package size={34} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm font-bold text-slate-600">No saved products yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase font-bold text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Product Name</th>
                    <th className="py-3 px-4">Product Code</th>
                    <th className="py-3 px-4">Price</th>
                    {config.customColumns.map((c) => (
                      <th key={c.key} className="py-3 px-4">{c.label}</th>
                    ))}
                    <th className="py-3 px-4">Times Printed</th>
                    <th className="py-3 px-4">Last Printed</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredProducts.map((p) => (
                    <tr key={p._id || p.productCode} className="hover:bg-cyan-50/30">
                      <td className="py-2.5 px-4 font-bold text-slate-900">{p.productName}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#0B2830]">{p.productCode}</td>
                      <td className="py-2.5 px-4 font-semibold">
                        {p.currency || config.currencySymbol}{p.price}
                      </td>
                      {config.customColumns.map((c) => (
                        <td key={c.key} className="py-2.5 px-4 text-slate-600">
                          {p.customFields?.[c.key] || '-'}
                        </td>
                      ))}
                      <td className="py-2.5 px-4">
                        <span className="px-2 py-0.5 rounded-full bg-cyan-50 text-cyan-800 font-bold">
                          {p.printCount || 0}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500">
                        {p.lastPrintedAt ? new Date(p.lastPrintedAt).toLocaleString() : 'Never'}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {onUpdateProduct && (
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              className="px-2 py-1 rounded-lg bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[#0B2830] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Edit saved product"
                            >
                              <Edit3 size={12} className="text-[#00BCD4]" /> Edit
                            </button>
                          )}
                          {p._id && (
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(p._id!)}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
                              title="Delete product"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Clean Edit Saved Product Popup */}
      <EditProductModal
        isOpen={!!editingProduct}
        product={editingProduct}
        config={config}
        onClose={() => setEditingProduct(null)}
        onSave={async (updated) => {
          if (onUpdateProduct) await onUpdateProduct(updated);
        }}
      />
    </div>
  );
};
