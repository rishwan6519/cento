'use client';
import React, { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Printer,
  FileDown,
  Save,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  AlertCircle,
} from 'lucide-react';
import {
  BarcodeConfigData,
  BarcodeProductData,
  BarcodeTemplateData,
} from './types';
import {
  calculateLayout,
  downloadLabelsPdf,
  expandProductsForPrint,
  printLabelsSheet,
  round2,
} from './utils';
import { LabelPreviewMini } from './LabelPreviewMini';

interface PrintPreviewPanelProps {
  config: BarcodeConfigData;
  template: BarcodeTemplateData;
  products: BarcodeProductData[];
  onOpenPaperSetup: () => void;
  onSaveHistory: (payload: {
    jobName: string;
    actionType: 'print' | 'pdf' | 'saved';
    startSlot: number;
    totalLabels: number;
    totalPages: number;
  }) => Promise<void>;
}

export const PrintPreviewPanel: React.FC<PrintPreviewPanelProps> = ({
  config,
  template,
  products,
  onOpenPaperSetup,
  onSaveHistory,
}) => {
  const computed = calculateLayout(config);
  const selectedProducts = useMemo(
    () => products.filter((p) => p.selected !== false),
    [products]
  );

  const [jobName, setJobName] = useState(
    `Barcode Batch ${new Date().toLocaleDateString('en-IN')}`
  );
  const [startSlot, setStartSlot] = useState(1);
  const [pageIdx, setPageIdx] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState<'print' | 'pdf' | 'save' | null>(null);

  const expanded = useMemo(
    () => expandProductsForPrint(selectedProducts, startSlot),
    [selectedProducts, startSlot]
  );

  const totalLabels = useMemo(
    () => selectedProducts.reduce((sum, p) => sum + Math.max(1, Number(p.copies) || 1), 0),
    [selectedProducts]
  );

  const totalPages = Math.max(1, Math.ceil(expanded.length / computed.labelsPerPage));
  const safePageIdx = Math.min(pageIdx, totalPages - 1);
  const currentPageItems = expanded.slice(
    safePageIdx * computed.labelsPerPage,
    (safePageIdx + 1) * computed.labelsPerPage
  );

  // Fit sheet preview smoothly on screen
  const basePxPerMm = Math.min(
    720 / computed.pageWidth,
    620 / computed.pageHeight,
    4.5
  );
  const pxPerMm = basePxPerMm * zoom;

  const handlePrint = async () => {
    if (selectedProducts.length === 0) {
      toast.error('Select at least one product to print');
      return;
    }
    setBusy('print');
    try {
      const res = await printLabelsSheet(config, template, selectedProducts, startSlot);
      await onSaveHistory({
        jobName,
        actionType: 'print',
        startSlot,
        totalLabels: res.totalLabels,
        totalPages: res.totalPages,
      });
      toast.success(`Opened print dialog for ${res.totalLabels} labels (${res.totalPages} page(s))`);
    } catch (err: any) {
      toast.error(err?.message || 'Print failed');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (selectedProducts.length === 0) {
      toast.error('Select at least one product to export');
      return;
    }
    setBusy('pdf');
    try {
      const fileSlug = (jobName || 'barcode-labels').toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const res = await downloadLabelsPdf(
        config,
        template,
        selectedProducts,
        startSlot,
        `${fileSlug}.pdf`
      );
      await onSaveHistory({
        jobName,
        actionType: 'pdf',
        startSlot,
        totalLabels: res.totalLabels,
        totalPages: res.totalPages,
      });
      toast.success(`PDF downloaded (${res.totalLabels} labels)`);
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to generate PDF');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveBatch = async () => {
    if (selectedProducts.length === 0) {
      toast.error('Select at least one product to save');
      return;
    }
    setBusy('save');
    try {
      await onSaveHistory({
        jobName,
        actionType: 'saved',
        startSlot,
        totalLabels,
        totalPages,
      });
      toast.success('Batch saved to History!');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Control Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Batch / History Name
            </label>
            <input
              type="text"
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 w-56 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
              Start Slot (skip used stickers)
            </label>
            <input
              type="number"
              min={1}
              max={computed.labelsPerPage}
              value={startSlot}
              onChange={(e) => {
                setStartSlot(Math.max(1, Math.min(computed.labelsPerPage, Number(e.target.value) || 1)));
                setPageIdx(0);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 w-24 text-center focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
            />
          </div>

          <button
            type="button"
            onClick={onOpenPaperSetup}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-[#00BCD4] text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal size={13} />
            {config.paperPreset} · {computed.columns}×{computed.rows} ({config.orientation})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveBatch}
            disabled={busy !== null || selectedProducts.length === 0}
            className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Save size={14} /> {busy === 'save' ? 'Saving...' : 'Save Batch'}
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={busy !== null || selectedProducts.length === 0}
            className="px-4 py-2 rounded-xl bg-[#0B2830] hover:bg-[#13414E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
          >
            <FileDown size={14} className="text-[#00BCD4]" />
            {busy === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={busy !== null || selectedProducts.length === 0}
            className="px-5 py-2 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md shadow-orange-500/20 disabled:opacity-50 cursor-pointer"
          >
            <Printer size={14} />
            {busy === 'print' ? 'Preparing...' : `Print ${totalLabels} Labels`}
          </button>
        </div>
      </div>

      {/* Summary & Pagination Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full bg-white border border-slate-200 font-bold text-slate-700">
            Paper: {computed.pageWidth}×{computed.pageHeight} mm
          </span>
          <span className="px-3 py-1 rounded-full bg-white border border-slate-200 font-bold text-slate-700">
            Label: {computed.labelWidth}×{computed.labelHeight} mm
          </span>
          <span className="px-3 py-1 rounded-full bg-cyan-50 border border-cyan-200 font-bold text-[#0B2830]">
            {totalLabels} Total Labels · {totalPages} Page(s)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg px-1.5 py-0.5 gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, round2(z - 0.15)))}
              className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ZoomOut size={13} />
            </button>
            <span className="text-[11px] font-bold w-10 text-center">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, round2(z + 0.15)))}
              className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <ZoomIn size={13} />
            </button>
          </div>

          <div className="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5 gap-1">
            <button
              type="button"
              disabled={safePageIdx === 0}
              onClick={() => setPageIdx((p) => Math.max(0, p - 1))}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft size={14} />
            </button>
            <span className="text-xs font-bold px-2 text-slate-700">
              Page {safePageIdx + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePageIdx >= totalPages - 1}
              onClick={() => setPageIdx((p) => Math.min(totalPages - 1, p + 1))}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Sheet Preview Canvas */}
      {selectedProducts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
          <AlertCircle size={36} className="mx-auto text-amber-500 mb-2" />
          <p className="text-sm font-bold text-slate-800">No products selected for printing</p>
          <p className="text-xs text-slate-500 mt-1">
            Go to the <strong>Products & Import</strong> tab to add or select products.
          </p>
        </div>
      ) : (
        <div
          className="rounded-3xl border border-slate-300/80 p-8 flex justify-center overflow-auto min-h-[500px]"
          style={{
            backgroundColor: '#DDE6EB',
            backgroundImage: 'radial-gradient(#B8C7D1 1px, transparent 1px)',
            backgroundSize: '18px 18px',
          }}
        >
          <div
            className="relative bg-white shadow-2xl shrink-0"
            style={{
              width: `${computed.pageWidth * pxPerMm}px`,
              height: `${computed.pageHeight * pxPerMm}px`,
            }}
          >
            {/* Dashed printable margin guide */}
            <div
              className="pointer-events-none absolute border border-dashed border-[#00BCD4]/60"
              style={{
                left: `${config.margins.left * pxPerMm}px`,
                top: `${config.margins.top * pxPerMm}px`,
                width: `${computed.printableWidth * pxPerMm}px`,
                height: `${computed.printableHeight * pxPerMm}px`,
              }}
            />

            {/* Rendered Labels */}
            {currentPageItems.map((product, slotIdx) => {
              const col = slotIdx % computed.columns;
              const row = Math.floor(slotIdx / computed.columns);
              const leftMm = computed.startX + col * (computed.labelWidth + computed.gapX);
              const topMm = computed.startY + row * (computed.labelHeight + computed.gapY);

              if (!product) {
                return (
                  <div
                    key={`empty-${slotIdx}`}
                    className="absolute border border-dashed border-slate-200 flex items-center justify-center text-[9px] text-slate-300 font-semibold"
                    style={{
                      left: `${leftMm * pxPerMm}px`,
                      top: `${topMm * pxPerMm}px`,
                      width: `${computed.labelWidth * pxPerMm}px`,
                      height: `${computed.labelHeight * pxPerMm}px`,
                    }}
                  >
                    Skipped
                  </div>
                );
              }

              return (
                <div
                  key={`slot-${safePageIdx}-${slotIdx}`}
                  className="absolute"
                  style={{
                    left: `${leftMm * pxPerMm}px`,
                    top: `${topMm * pxPerMm}px`,
                  }}
                >
                  <LabelPreviewMini
                    template={template}
                    product={product}
                    storeNameLabel={config.storeNameLabel}
                    currencySymbol={config.currencySymbol}
                    defaultBarcodeFormat={config.codeGen.format}
                    targetWidthMm={computed.labelWidth}
                    targetHeightMm={computed.labelHeight}
                    pxPerMm={pxPerMm}
                    showCutGuides={config.layout.showCutGuides}
                    cornerRadiusMm={config.layout.cornerRadius}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
