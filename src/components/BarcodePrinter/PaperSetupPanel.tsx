'use client';
import React from 'react';
import {
  Maximize2,
  SlidersHorizontal,
  AlertTriangle,
  FileText,
  Printer,
  Grid3X3,
  Ruler,
  CheckCircle2,
  RotateCw,
} from 'lucide-react';
import { BarcodeConfigData, PAPER_PRESETS } from './types';
import { calculateLayout, round2 } from './utils';

interface PaperSetupPanelProps {
  config: BarcodeConfigData;
  onChange: (next: BarcodeConfigData) => void;
  onSave?: () => void;
  saving?: boolean;
  compact?: boolean;
}

export const PaperSetupPanel: React.FC<PaperSetupPanelProps> = ({
  config,
  onChange,
  onSave,
  saving = false,
  compact = false,
}) => {
  const computed = calculateLayout(config);

  const selectPreset = (presetId: string) => {
    const preset = PAPER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;

    const isThermal = preset.category === 'thermal';
    const nextMargins = isThermal
      ? { top: 1, bottom: 1, left: 1, right: 1 }
      : config.paperPreset.startsWith('Thermal')
      ? { top: 10, bottom: 10, left: 8, right: 8 }
      : config.margins;

    const nextLayout = isThermal
      ? {
          ...config.layout,
          mode: 'fit' as const,
          fitSubMode: 'by_grid' as const,
          columns: 1,
          rows: 1,
          gapX: 0,
          gapY: 0,
          offsetX: 0,
          offsetY: 0,
        }
      : presetId === 'A3' && config.layout.mode === 'fit'
      ? { ...config.layout, columns: 4, rows: 10 }
      : config.layout;

    onChange({
      ...config,
      paperPreset: preset.id,
      paperWidth: preset.width,
      paperHeight: preset.height,
      orientation: isThermal && preset.width > preset.height ? 'landscape' : config.orientation,
      margins: nextMargins,
      layout: nextLayout,
    });
  };

  const updateMargin = (side: 'top' | 'bottom' | 'left' | 'right', val: number) => {
    onChange({
      ...config,
      margins: { ...config.margins, [side]: Math.max(0, round2(val)) },
    });
  };

  const updateLayout = (patch: Partial<BarcodeConfigData['layout']>) => {
    onChange({
      ...config,
      layout: { ...config.layout, ...patch },
    });
  };

  // Visual preview scaling
  const previewMaxW = compact ? 250 : 320;
  const previewMaxH = compact ? 270 : 380;
  const scale = Math.min(previewMaxW / computed.pageWidth, previewMaxH / computed.pageHeight);
  const svgW = computed.pageWidth * scale;
  const svgH = computed.pageHeight * scale;

  const hasOverflow = computed.overflowX || computed.overflowY;

  return (
    <div className={`grid grid-cols-1 ${compact ? 'lg:grid-cols-[1fr_290px]' : 'xl:grid-cols-[1fr_390px]'} gap-6`}>
      {/* Left Controls */}
      <div className="space-y-5">
        {/* 1. Paper Size Presets */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#EBF5F6] text-[#0B2830] flex items-center justify-center">
                <FileText size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">1. Printable Paper Size</h3>
                <p className="text-xs text-slate-500">Choose a standard sheet, thermal roll, or enter custom mm</p>
              </div>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-800 border border-cyan-100">
              {computed.pageWidth} × {computed.pageHeight} mm
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-4">
            {PAPER_PRESETS.map((preset) => {
              const active = config.paperPreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset.id)}
                  className={`text-left px-3 py-2.5 rounded-xl border transition-all cursor-pointer ${
                    active
                      ? 'bg-[#0B2830] text-white border-[#0B2830] shadow-md'
                      : 'bg-slate-50/60 text-slate-700 border-slate-200 hover:border-[#00BCD4] hover:bg-cyan-50/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate">{preset.label}</span>
                    {preset.category === 'thermal' && (
                      <Printer size={11} className={active ? 'text-[#00BCD4]' : 'text-slate-400'} />
                    )}
                  </div>
                  <p className={`text-[10px] mt-0.5 ${active ? 'text-white/70' : 'text-slate-500'}`}>
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Paper Width (mm)
              </label>
              <input
                type="number"
                min={20}
                max={1200}
                step={0.1}
                value={config.paperWidth}
                onChange={(e) =>
                  onChange({
                    ...config,
                    paperPreset: 'Custom',
                    paperWidth: Math.max(20, Number(e.target.value) || 210),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Paper Height (mm)
              </label>
              <input
                type="number"
                min={15}
                max={1500}
                step={0.1}
                value={config.paperHeight}
                onChange={(e) =>
                  onChange({
                    ...config,
                    paperPreset: 'Custom',
                    paperHeight: Math.max(15, Number(e.target.value) || 297),
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Orientation
              </label>
              <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => onChange({ ...config, orientation: 'portrait' })}
                  className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    config.orientation === 'portrait'
                      ? 'bg-white text-[#0B2830] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className="inline-block w-2.5 h-3.5 border-[1.5px] border-current rounded-[1px]" />
                  Portrait
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...config, orientation: 'landscape' })}
                  className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    config.orientation === 'landscape'
                      ? 'bg-white text-[#0B2830] shadow-sm'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <span className="inline-block w-3.5 h-2.5 border-[1.5px] border-current rounded-[1px]" />
                  Landscape
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Printable Area Margins */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#EBF5F6] text-[#0B2830] flex items-center justify-center">
                <Ruler size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">2. Printable Area & Margins (mm)</h3>
                <p className="text-xs text-slate-500">
                  Safe printable zone: <strong className="text-slate-800">{computed.printableWidth} × {computed.printableHeight} mm</strong>
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              {[0, 5, 10].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    onChange({ ...config, margins: { top: m, bottom: m, left: m, right: m } })
                  }
                  className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-[#00BCD4] text-slate-600 cursor-pointer"
                >
                  All {m}mm
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(['top', 'bottom', 'left', 'right'] as const).map((side) => (
              <div key={side}>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1 capitalize">
                  {side} Margin (mm)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  value={config.margins[side]}
                  onChange={(e) => updateMargin(side, Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 3. Label Arrangement */}
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#EBF5F6] text-[#0B2830] flex items-center justify-center">
                <Grid3X3 size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">3. Label Arrangement</h3>
                <p className="text-xs text-slate-500">Auto-fit labels cleanly to page or set exact manual dimensions</p>
              </div>
            </div>

            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => updateLayout({ mode: 'fit' })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  config.layout.mode === 'fit'
                    ? 'bg-[#0B2830] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Maximize2 size={13} />
                Fit as Page
              </button>
              <button
                type="button"
                onClick={() =>
                  updateLayout({
                    mode: 'manual',
                    labelWidth: computed.labelWidth,
                    labelHeight: computed.labelHeight,
                    columns: computed.columns,
                    rows: computed.rows,
                  })
                }
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  config.layout.mode === 'manual'
                    ? 'bg-[#FF5722] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <SlidersHorizontal size={13} />
                Manual
              </button>
            </div>
          </div>

          {config.layout.mode === 'fit' && (
            <div className="mb-4 p-3 bg-cyan-50/60 border border-cyan-100 rounded-xl flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0B2830]">Auto-Fit Strategy:</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => updateLayout({ fitSubMode: 'by_grid' })}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border transition-all ${
                    config.layout.fitSubMode !== 'by_label_size'
                      ? 'bg-[#00BCD4] text-white border-[#00BCD4]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#00BCD4]'
                  }`}
                >
                  Stretch Columns × Rows to Fit Page
                </button>
                <button
                  type="button"
                  onClick={() => updateLayout({ fitSubMode: 'by_label_size' })}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer border transition-all ${
                    config.layout.fitSubMode === 'by_label_size'
                      ? 'bg-[#00BCD4] text-white border-[#00BCD4]'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-[#00BCD4]'
                  }`}
                >
                  Auto-Pack Max Labels by Size
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {/* Columns & Rows */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Columns {config.layout.mode === 'fit' && config.layout.fitSubMode === 'by_label_size' ? '(Auto)' : ''}
              </label>
              <input
                type="number"
                min={1}
                max={20}
                disabled={config.layout.mode === 'fit' && config.layout.fitSubMode === 'by_label_size'}
                value={computed.columns}
                onChange={(e) => updateLayout({ columns: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Rows {config.layout.mode === 'fit' && config.layout.fitSubMode === 'by_label_size' ? '(Auto)' : ''}
              </label>
              <input
                type="number"
                min={1}
                max={40}
                disabled={config.layout.mode === 'fit' && config.layout.fitSubMode === 'by_label_size'}
                value={computed.rows}
                onChange={(e) => updateLayout({ rows: Math.max(1, Math.min(40, Number(e.target.value) || 1)) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            {/* Label Width & Height */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Label Width (mm) {config.layout.mode === 'fit' && config.layout.fitSubMode !== 'by_label_size' ? '(Auto)' : ''}
              </label>
              <input
                type="number"
                min={10}
                max={400}
                step={0.5}
                disabled={config.layout.mode === 'fit' && config.layout.fitSubMode !== 'by_label_size'}
                value={computed.labelWidth}
                onChange={(e) => updateLayout({ labelWidth: Math.max(10, Number(e.target.value) || 50) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Label Height (mm) {config.layout.mode === 'fit' && config.layout.fitSubMode !== 'by_label_size' ? '(Auto)' : ''}
              </label>
              <input
                type="number"
                min={10}
                max={400}
                step={0.5}
                disabled={config.layout.mode === 'fit' && config.layout.fitSubMode !== 'by_label_size'}
                value={computed.labelHeight}
                onChange={(e) => updateLayout({ labelHeight: Math.max(10, Number(e.target.value) || 25) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            {/* Gaps */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Horizontal Gap (mm)</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={config.layout.gapX}
                onChange={(e) => updateLayout({ gapX: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Vertical Gap (mm)</label>
              <input
                type="number"
                min={0}
                max={30}
                step={0.5}
                value={config.layout.gapY}
                onChange={(e) => updateLayout({ gapY: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            {/* Manual Offsets */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">X Offset Nudge (mm)</label>
              <input
                type="number"
                min={-50}
                max={50}
                step={0.5}
                value={config.layout.offsetX}
                onChange={(e) => updateLayout({ offsetX: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Y Offset Nudge (mm)</label>
              <input
                type="number"
                min={-50}
                max={50}
                step={0.5}
                value={config.layout.offsetY}
                onChange={(e) => updateLayout({ offsetY: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex flex-wrap items-center gap-5 mt-4 pt-3 border-t border-slate-100">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.layout.showCutGuides}
                onChange={(e) => updateLayout({ showCutGuides: e.target.checked })}
                className="rounded border-slate-300 text-[#00BCD4] focus:ring-[#00BCD4]"
              />
              Show cut guides / borders
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={config.layout.centerOnPage}
                onChange={(e) => updateLayout({ centerOnPage: e.target.checked })}
                className="rounded border-slate-300 text-[#00BCD4] focus:ring-[#00BCD4]"
              />
              Center grid in printable area
            </label>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span>Corner Radius (mm):</span>
              <input
                type="number"
                min={0}
                max={10}
                step={0.5}
                value={config.layout.cornerRadius}
                onChange={(e) => updateLayout({ cornerRadius: Math.max(0, Number(e.target.value) || 0) })}
                className="w-16 px-2 py-1 rounded-md border border-slate-200 text-xs font-bold"
              />
            </div>
          </div>

          {hasOverflow && (
            <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                Your manual label grid exceeds the printable area ({computed.printableWidth}×{computed.printableHeight} mm). Reduce label size, columns/rows, gaps, or margins — or switch to <strong>Fit as Page</strong>.
              </span>
            </div>
          )}
        </section>

        {/* Quick Shop Defaults (Store Name & Currency) */}
        {!compact && (
          <section className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 mb-3">Default Label Branding & Currency</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Store / Brand Name</label>
                <input
                  type="text"
                  value={config.storeNameLabel}
                  onChange={(e) => onChange({ ...config, storeNameLabel: e.target.value })}
                  placeholder="e.g., FreshMart Central"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Currency Symbol</label>
                <input
                  type="text"
                  value={config.currencySymbol}
                  onChange={(e) => onChange({ ...config, currencySymbol: e.target.value })}
                  placeholder="₹, $, €, £"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
                />
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Right Live Paper Sheet Diagram */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900">Live Sheet Preview</h3>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...config,
                orientation: config.orientation === 'portrait' ? 'landscape' : 'portrait',
              })
            }
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCw size={12} /> Rotate
          </button>
        </div>

        <div className="flex-1 min-h-[260px] bg-slate-100/80 rounded-xl border border-dashed border-slate-300 flex items-center justify-center p-4 overflow-auto">
          <svg
            width={Math.max(80, svgW)}
            height={Math.max(80, svgH)}
            viewBox={`0 0 ${computed.pageWidth} ${computed.pageHeight}`}
            className="bg-white shadow-lg rounded-[2px]"
          >
            {/* Printable Margin Area */}
            <rect
              x={config.margins.left}
              y={config.margins.top}
              width={computed.printableWidth}
              height={computed.printableHeight}
              fill="#F0FDFA"
              stroke="#00BCD4"
              strokeWidth={Math.max(0.4, computed.pageWidth * 0.003)}
              strokeDasharray={`${Math.max(1.5, computed.pageWidth * 0.01)},${Math.max(1.5, computed.pageWidth * 0.01)}`}
            />

            {/* Label Slots */}
            {Array.from({ length: computed.rows }).map((_, r) =>
              Array.from({ length: computed.columns }).map((__, c) => {
                const lx = computed.startX + c * (computed.labelWidth + computed.gapX);
                const ly = computed.startY + r * (computed.labelHeight + computed.gapY);
                const out =
                  lx + computed.labelWidth > computed.pageWidth + 0.1 ||
                  ly + computed.labelHeight > computed.pageHeight + 0.1;
                return (
                  <g key={`${r}-${c}`}>
                    <rect
                      x={lx}
                      y={ly}
                      width={computed.labelWidth}
                      height={computed.labelHeight}
                      rx={config.layout.cornerRadius || 0}
                      fill={out ? '#FEE2E2' : '#FFFFFF'}
                      stroke={out ? '#EF4444' : '#0B2830'}
                      strokeWidth={Math.max(0.25, computed.pageWidth * 0.002)}
                      opacity={0.95}
                    />
                    {/* Mini barcode lines visual inside first few slots */}
                    {computed.labelsPerPage <= 40 && (
                      <line
                        x1={lx + computed.labelWidth * 0.2}
                        y1={ly + computed.labelHeight * 0.55}
                        x2={lx + computed.labelWidth * 0.8}
                        y2={ly + computed.labelHeight * 0.55}
                        stroke={out ? '#EF4444' : '#00BCD4'}
                        strokeWidth={Math.max(0.4, computed.labelHeight * 0.08)}
                        strokeDasharray="1.2,0.8"
                        opacity={0.65}
                      />
                    )}
                  </g>
                );
              })
            )}
          </svg>
        </div>

        {/* Summary Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-500 block">Labels / Page</span>
            <span className="text-base font-extrabold text-[#0B2830]">{computed.labelsPerPage}</span>
            <span className="text-[10px] text-slate-500 ml-1">({computed.columns}×{computed.rows})</span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-500 block">Each Label</span>
            <span className="text-base font-extrabold text-[#0B2830]">{computed.labelWidth}×{computed.labelHeight}</span>
            <span className="text-[10px] text-slate-500 ml-0.5">mm</span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-500 block">Paper Sheet</span>
            <span className="font-bold text-slate-800">{config.paperPreset} ({config.orientation})</span>
          </div>
          <div className="bg-slate-50 rounded-xl p-2.5 border border-slate-100">
            <span className="text-[10px] font-semibold text-slate-500 block">Printable Area</span>
            <span className="font-bold text-slate-800">{computed.printableWidth}×{computed.printableHeight} mm</span>
          </div>
        </div>

        {onSave && (
          <button
            type="button"
            disabled={saving}
            onClick={onSave}
            className="mt-4 w-full py-2.5 px-4 rounded-xl bg-[#0B2830] hover:bg-[#13414E] text-white text-sm font-bold flex items-center justify-center gap-2 transition-all shadow-md disabled:opacity-60 cursor-pointer"
          >
            <CheckCircle2 size={16} className="text-[#00BCD4]" />
            {saving ? 'Saving Settings...' : 'Save Paper & Layout Settings'}
          </button>
        )}
      </div>
    </div>
  );
};
