'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Barcode,
  QrCode,
  Type,
  Tag,
  IndianRupee,
  Store,
  Minus,
  Square,
  Trash2,
  Copy,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Strikethrough,
  Grid,
  ZoomIn,
  ZoomOut,
  Save,
  Plus,
  Undo2,
  Redo2,
  RefreshCw,
  Share2,
  Sparkles,
  Check,
  GripVertical,
  FolderOpen,
  Edit3,
  X,
} from 'lucide-react';
import {
  BARCODE_FORMATS,
  BarcodeConfigData,
  BarcodeFormat,
  BarcodeProductData,
  BarcodeTemplateData,
  LabelElement,
  LabelElementType,
  SAMPLE_PRODUCT,
  createCompactPriceTagTemplate,
  createDefaultTemplate,
  createQrTemplate,
} from './types';
import { calculateLayout, resolveElementValue, round2 } from './utils';
import { BarcodeElementView, QrElementView } from './LabelPreviewMini';

interface BarcodeLabelCanvasProps {
  config: BarcodeConfigData;
  template: BarcodeTemplateData;
  templates: BarcodeTemplateData[];
  products: BarcodeProductData[];
  scope: 'central' | 'store';
  onChangeTemplate: (next: BarcodeTemplateData) => void;
  onSelectTemplate: (tpl: BarcodeTemplateData) => void;
  onSaveTemplate: (tpl: BarcodeTemplateData, saveAsNew?: boolean) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  saving?: boolean;
}

interface PaletteItem {
  type: LabelElementType;
  label: string;
  fieldKey?: string;
  icon: React.ReactNode;
  defaultW: number;
  defaultH: number;
  extra?: Partial<LabelElement>;
}

const FONT_FAMILIES = [
  { label: 'Inter / Sans', value: 'Inter, Arial, sans-serif' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Monospace', value: 'ui-monospace, Consolas, monospace' },
  { label: 'Georgia / Serif', value: 'Georgia, serif' },
];

export const BarcodeLabelCanvas: React.FC<BarcodeLabelCanvasProps> = ({
  config,
  template,
  templates,
  products,
  scope,
  onChangeTemplate,
  onSelectTemplate,
  onSaveTemplate,
  onDeleteTemplate,
  saving = false,
}) => {
  const computed = calculateLayout(config);
  const [selectedId, setSelectedId] = useState<string | null>(
    template.elements[0]?.id || null
  );
  const [zoom, setZoom] = useState<number>(1.35);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(true);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [historyPast, setHistoryPast] = useState<BarcodeTemplateData[]>([]);
  const [historyFuture, setHistoryFuture] = useState<BarcodeTemplateData[]>([]);
  const [showTemplateDrawer, setShowTemplateDrawer] = useState<boolean>(false);
  const [editModalElement, setEditModalElement] = useState<LabelElement | null>(null);
  const [editModalDraft, setEditModalDraft] = useState<LabelElement | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const dragState = useRef<{
    kind: 'move' | 'resize';
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    beforeSnap: BarcodeTemplateData;
  } | null>(null);

  // Dynamic mm -> px scale so any label fits nicely on screen
  const basePxPerMm = useMemo(() => {
    const targetMax = 440;
    const lw = Math.max(15, template.labelWidth || computed.labelWidth);
    const lh = Math.max(15, template.labelHeight || computed.labelHeight);
    return Math.min(8.5, Math.max(3.5, Math.min(targetMax / lw, 280 / lh)));
  }, [template.labelWidth, template.labelHeight, computed.labelWidth, computed.labelHeight]);

  const pxPerMm = basePxPerMm * zoom;

  const previewProduct: BarcodeProductData =
    products.length > 0
      ? products[Math.min(previewIdx, products.length - 1)]
      : SAMPLE_PRODUCT;

  const selectedElement = useMemo(
    () => template.elements.find((e) => e.id === selectedId) || null,
    [template.elements, selectedId]
  );

  // Push undo snapshot
  const commitTemplate = (next: BarcodeTemplateData, pushUndo = true) => {
    if (pushUndo) {
      setHistoryPast((prev) => [...prev.slice(-24), template]);
      setHistoryFuture([]);
    }
    onChangeTemplate(next);
  };

  const handleUndo = () => {
    if (historyPast.length === 0) return;
    const previous = historyPast[historyPast.length - 1];
    setHistoryPast((prev) => prev.slice(0, -1));
    setHistoryFuture((prev) => [template, ...prev.slice(0, 24)]);
    onChangeTemplate(previous);
  };

  const handleRedo = () => {
    if (historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((prev) => prev.slice(1));
    setHistoryPast((prev) => [...prev.slice(-24), template]);
    onChangeTemplate(next);
  };

  // Sync canvas dimensions to layout label size button
  const syncSizeWithLayout = () => {
    const sx = computed.labelWidth / (template.labelWidth || computed.labelWidth);
    const sy = computed.labelHeight / (template.labelHeight || computed.labelHeight);
    commitTemplate({
      ...template,
      labelWidth: computed.labelWidth,
      labelHeight: computed.labelHeight,
      elements: template.elements.map((el) => ({
        ...el,
        x: round2(el.x * sx),
        y: round2(el.y * sy),
        width: round2(el.width * sx),
        height: round2(el.height * sy),
      })),
    });
  };

  // Build palette items including dynamic custom columns
  const paletteItems: PaletteItem[] = useMemo(() => {
    const lw = template.labelWidth || 62;
    const lh = template.labelHeight || 32;
    const core: PaletteItem[] = [
      {
        type: 'barcode',
        label: 'Barcode (1D)',
        fieldKey: 'productCode',
        icon: <Barcode size={14} />,
        defaultW: Math.min(lw * 0.85, 48),
        defaultH: Math.min(lh * 0.45, 16),
        extra: { barcodeFormat: config.codeGen.format || 'CODE128', showValue: true, barWidth: 1.6, fontSize: 7.5 },
      },
      {
        type: 'qrcode',
        label: 'QR Code (2D)',
        fieldKey: 'productCode',
        icon: <QrCode size={14} />,
        defaultW: Math.min(lh * 0.65, 22),
        defaultH: Math.min(lh * 0.65, 22),
        extra: { qrErrorLevel: 'M', qrIncludeText: false, fontSize: 6 },
      },
      {
        type: 'field',
        label: 'Product Name',
        fieldKey: 'productName',
        icon: <Tag size={14} />,
        defaultW: Math.min(lw * 0.8, 42),
        defaultH: 5.5,
        extra: { fontSize: 8.5, fontWeight: 'semibold', textAlign: 'center' },
      },
      {
        type: 'field',
        label: 'Product Code / SKU',
        fieldKey: 'productCode',
        icon: <Barcode size={14} />,
        defaultW: Math.min(lw * 0.7, 36),
        defaultH: 4.5,
        extra: { prefix: 'SKU: ', fontSize: 6.5, fontWeight: 'medium', textAlign: 'center' },
      },
      {
        type: 'price',
        label: 'Sale Price',
        fieldKey: 'price',
        icon: <IndianRupee size={14} />,
        defaultW: 26,
        defaultH: 6,
        extra: { prefix: 'Price: ', fontSize: 10, fontWeight: 'bold', textAlign: 'center' },
      },
      {
        type: 'mrp',
        label: 'MRP (Strike)',
        fieldKey: 'mrp',
        icon: <Strikethrough size={14} />,
        defaultW: 24,
        defaultH: 4.5,
        extra: { prefix: 'MRP ', strikethrough: true, fontSize: 7.5, color: '#64748B', textAlign: 'center' },
      },
      {
        type: 'storeName',
        label: 'Store Name',
        fieldKey: 'storeName',
        icon: <Store size={14} />,
        defaultW: Math.min(lw * 0.8, 40),
        defaultH: 4.5,
        extra: { staticText: config.storeNameLabel, fontSize: 7, fontWeight: 'bold', textAlign: 'center' },
      },
      {
        type: 'text',
        label: 'Custom Text',
        icon: <Type size={14} />,
        defaultW: 28,
        defaultH: 5,
        extra: { staticText: 'New Label Text', fontSize: 7.5, textAlign: 'left' },
      },
      {
        type: 'line',
        label: 'Divider Line',
        icon: <Minus size={14} />,
        defaultW: Math.min(lw * 0.85, 45),
        defaultH: 0.4,
        extra: { backgroundColor: '#CBD5E1' },
      },
      {
        type: 'rect',
        label: 'Box / Strip',
        icon: <Square size={14} />,
        defaultW: 24,
        defaultH: 10,
        extra: { backgroundColor: 'transparent', borderWidth: 0.3, borderColor: '#0F172A' },
      },
    ];

    const custom: PaletteItem[] = (config.customColumns || []).map((col) => ({
      type: 'field',
      label: col.label,
      fieldKey: col.key,
      icon: <Tag size={14} className="text-[#00BCD4]" />,
      defaultW: Math.min(lw * 0.7, 30),
      defaultH: 4.5,
      extra: { prefix: `${col.label}: `, fontSize: 6.5, textAlign: 'left', color: '#334155' },
    }));

    return [...core, ...custom];
  }, [config.customColumns, config.codeGen.format, config.storeNameLabel, template.labelWidth, template.labelHeight]);

  const addElement = (item: PaletteItem, dropX?: number, dropY?: number) => {
    const id = `el_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const maxZ = template.elements.reduce((m, e) => Math.max(m, e.zIndex || 0), 0);
    const x =
      dropX !== undefined
        ? round2(Math.max(0, Math.min(template.labelWidth - item.defaultW, dropX)))
        : round2(Math.max(1, (template.labelWidth - item.defaultW) / 2));
    const y =
      dropY !== undefined
        ? round2(Math.max(0, Math.min(template.labelHeight - item.defaultH, dropY)))
        : round2(Math.max(1, (template.labelHeight - item.defaultH) / 2));

    const newEl: LabelElement = {
      id,
      type: item.type,
      label: item.label,
      fieldKey: item.fieldKey,
      x,
      y,
      width: round2(item.defaultW),
      height: round2(item.defaultH),
      rotation: 0,
      zIndex: maxZ + 1,
      locked: false,
      fontSize: 8,
      fontFamily: 'Inter, Arial, sans-serif',
      fontWeight: 'normal',
      fontStyle: 'normal',
      textAlign: 'center',
      color: '#0F172A',
      backgroundColor: item.type === 'barcode' || item.type === 'qrcode' ? '#FFFFFF' : 'transparent',
      maxLines: 1,
      ...item.extra,
    };

    commitTemplate({ ...template, elements: [...template.elements, newEl] });
    setSelectedId(id);
  };

  const updateElement = (id: string, patch: Partial<LabelElement>, pushUndo = true) => {
    const next: BarcodeTemplateData = {
      ...template,
      elements: template.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    };
    commitTemplate(next, pushUndo);
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    commitTemplate({
      ...template,
      elements: template.elements.filter((e) => e.id !== selectedId),
    });
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selectedElement) return;
    const id = `el_${Date.now()}_${Math.floor(Math.random() * 999)}`;
    const maxZ = template.elements.reduce((m, e) => Math.max(m, e.zIndex || 0), 0);
    const copy: LabelElement = {
      ...selectedElement,
      id,
      x: round2(selectedElement.x + 2),
      y: round2(selectedElement.y + 2),
      zIndex: maxZ + 1,
      locked: false,
    };
    commitTemplate({ ...template, elements: [...template.elements, copy] });
    setSelectedId(id);
  };

  const toggleBarcodeQr = (el: LabelElement) => {
    if (el.type === 'barcode') {
      const size = Math.max(12, Math.min(el.width, el.height + 6, template.labelHeight - 2));
      updateElement(
        el.id,
        {
          type: 'qrcode',
          label: 'QR Code',
          width: round2(size),
          height: round2(size),
          qrErrorLevel: 'M',
          qrIncludeText: el.showValue !== false,
        },
        true
      );
    } else if (el.type === 'qrcode') {
      updateElement(
        el.id,
        {
          type: 'barcode',
          label: 'Barcode',
          barcodeFormat: el.barcodeFormat || config.codeGen.format || 'CODE128',
          width: round2(Math.min(template.labelWidth - 4, Math.max(30, el.width * 2))),
          height: round2(Math.max(11, Math.min(18, el.height))),
          showValue: true,
          barWidth: 1.6,
        },
        true
      );
    }
  };

  // Pointer drag / resize handling
  const beginPointer = (
    e: React.PointerEvent,
    kind: 'move' | 'resize',
    el: LabelElement
  ) => {
    if (el.locked) {
      setSelectedId(el.id);
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    setSelectedId(el.id);
    dragState.current = {
      kind,
      id: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      beforeSnap: template,
    };
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const st = dragState.current;
      if (!st) return;
      const dxMm = (e.clientX - st.startX) / pxPerMm;
      const dyMm = (e.clientY - st.startY) / pxPerMm;
      const snap = (v: number) => (snapToGrid ? Math.round(v * 2) / 2 : round2(v));

      onChangeTemplate({
        ...template,
        elements: template.elements.map((el) => {
          if (el.id !== st.id) return el;
          if (st.kind === 'move') {
            return {
              ...el,
              x: snap(Math.max(0, Math.min(template.labelWidth - 2, st.origX + dxMm))),
              y: snap(Math.max(0, Math.min(template.labelHeight - 0.5, st.origY + dyMm))),
            };
          } else {
            return {
              ...el,
              width: snap(Math.max(4, Math.min(template.labelWidth - el.x, st.origW + dxMm))),
              height: snap(
                Math.max(
                  el.type === 'line' ? 0.3 : 3,
                  Math.min(template.labelHeight - el.y, st.origH + dyMm)
                )
              ),
            };
          }
        }),
      });
    };

    const onUp = () => {
      if (dragState.current) {
        const before = dragState.current.beforeSnap;
        setHistoryPast((prev) => [...prev.slice(-24), before]);
        setHistoryFuture([]);
        dragState.current = null;
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [pxPerMm, snapToGrid, template, onChangeTemplate]);

  // Keyboard shortcuts (Ctrl+Z Undo, Ctrl+Y / Ctrl+Shift+Z Redo, arrow nudge, delete)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      // Global Undo/Redo inside designer when modal is closed
      if (!isInput && !editModalElement && (e.ctrlKey || e.metaKey)) {
        if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          handleUndo();
          return;
        }
        if (
          e.key.toLowerCase() === 'y' ||
          (e.key.toLowerCase() === 'z' && e.shiftKey)
        ) {
          e.preventDefault();
          handleRedo();
          return;
        }
      }

      if (!selectedId || isInput || editModalElement) return;
      const el = template.elements.find((item) => item.id === selectedId);
      if (!el || el.locked) return;

      const step = e.shiftKey ? 2 : 0.5;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateElement(selectedId, { x: round2(Math.max(0, el.x - step)) }, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateElement(selectedId, { x: round2(Math.min(template.labelWidth - 2, el.x + step)) }, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateElement(selectedId, { y: round2(Math.max(0, el.y - step)) }, true);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateElement(selectedId, { y: round2(Math.min(template.labelHeight - 0.5, el.y + step)) }, true);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const openEditPopup = (el: LabelElement) => {
    setSelectedId(el.id);
    setEditModalElement(el);
    setEditModalDraft({ ...el });
  };

  const closeEditPopup = () => {
    setEditModalElement(null);
    setEditModalDraft(null);
  };

  const saveEditPopup = () => {
    if (!editModalElement || !editModalDraft) return;
    commitTemplate(
      {
        ...template,
        elements: template.elements.map((el) =>
          el.id === editModalElement.id ? { ...editModalDraft } : el
        ),
      },
      true
    );
    closeEditPopup();
  };

  const toggleDraftBarcodeQr = () => {
    if (!editModalDraft) return;
    if (editModalDraft.type === 'barcode') {
      const size = Math.max(12, Math.min(editModalDraft.width, editModalDraft.height + 6, template.labelHeight - 2));
      setEditModalDraft({
        ...editModalDraft,
        type: 'qrcode',
        label: 'QR Code',
        width: round2(size),
        height: round2(size),
        qrErrorLevel: editModalDraft.qrErrorLevel || 'M',
        qrIncludeText: editModalDraft.showValue !== false,
      });
    } else if (editModalDraft.type === 'qrcode') {
      setEditModalDraft({
        ...editModalDraft,
        type: 'barcode',
        label: 'Barcode',
        barcodeFormat: editModalDraft.barcodeFormat || config.codeGen.format || 'CODE128',
        width: round2(Math.min(template.labelWidth - 4, Math.max(30, editModalDraft.width * 2))),
        height: round2(Math.max(11, Math.min(18, editModalDraft.height))),
        showValue: true,
        barWidth: 1.6,
      });
    }
  };

  // Drop handler from left palette onto canvas
  const handleCanvasDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-barcode-field');
    if (!raw || !canvasRef.current) return;
    try {
      const idx = Number(raw);
      const item = paletteItems[idx];
      if (!item) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const dropX = (e.clientX - rect.left) / pxPerMm - item.defaultW / 2;
      const dropY = (e.clientY - rect.top) / pxPerMm - item.defaultH / 2;
      addElement(item, dropX, dropY);
    } catch {
      // ignore invalid drop
    }
  };

  const sizeMismatch =
    Math.abs((template.labelWidth || 0) - computed.labelWidth) > 0.5 ||
    Math.abs((template.labelHeight || 0) - computed.labelHeight) > 0.5;

  const sortedElements = useMemo(
    () => [...template.elements].sort((a, b) => (a.zIndex || 0) - (b.zIndex || 0)),
    [template.elements]
  );

  return (
    <div className="space-y-4">
      {/* Top Designer Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={template.name}
            onChange={(e) => onChangeTemplate({ ...template, name: e.target.value })}
            placeholder="Template name..."
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-bold text-slate-800 w-52 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
          />

          <button
            type="button"
            onClick={() => setShowTemplateDrawer(!showTemplateDrawer)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-[#00BCD4] text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FolderOpen size={13} />
            Templates ({templates.length})
          </button>

          {scope === 'central' && (
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 px-2.5 py-1.5 rounded-lg bg-cyan-50/60 border border-cyan-100 cursor-pointer">
              <input
                type="checkbox"
                checked={template.sharedWithStores}
                onChange={(e) =>
                  onChangeTemplate({ ...template, sharedWithStores: e.target.checked })
                }
                className="rounded border-slate-300 text-[#00BCD4]"
              />
              <Share2 size={12} className="text-[#00BCD4]" />
              Share w/ Stores
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={handleUndo}
              disabled={historyPast.length === 0}
              title="Undo (Ctrl+Z)"
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white hover:text-[#0B2830] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer transition-all"
            >
              <Undo2 size={13} />
              Undo
              {historyPast.length > 0 && (
                <span className="text-[10px] px-1 rounded bg-slate-200 text-slate-700">
                  {historyPast.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyFuture.length === 0}
              title="Redo (Ctrl+Y)"
              className="px-2.5 py-1 rounded-lg text-xs font-bold text-slate-700 hover:bg-white hover:text-[#0B2830] disabled:opacity-35 inline-flex items-center gap-1 cursor-pointer transition-all"
            >
              <Redo2 size={13} />
              Redo
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSaveTemplate(template, true)}
            disabled={saving}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus size={13} /> Save Copy
          </button>

          <button
            type="button"
            onClick={() => onSaveTemplate(template, false)}
            disabled={saving}
            className="px-4 py-1.5 rounded-lg bg-[#0B2830] hover:bg-[#13414E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-60 cursor-pointer"
          >
            <Save size={13} className="text-[#00BCD4]" />
            {saving ? 'Saving...' : 'Save Design'}
          </button>
        </div>
      </div>

      {/* Template Picker Drawer */}
      {showTemplateDrawer && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-md space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sparkles size={15} className="text-[#00BCD4]" />
              Starter Presets & Saved Designs
            </h4>
            <button
              type="button"
              onClick={() => setShowTemplateDrawer(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Quick Starters</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {[
                {
                  title: 'Standard Barcode',
                  desc: 'Store, Name, CODE128, Price',
                  build: () => createDefaultTemplate(computed.labelWidth, computed.labelHeight, config.storeNameLabel),
                },
                {
                  title: 'QR Smart Label',
                  desc: 'QR Code + SKU + Name + Price',
                  build: () => createQrTemplate(computed.labelWidth, computed.labelHeight, config.storeNameLabel),
                },
                {
                  title: 'MRP & Sale Tag',
                  desc: 'Header strip, MRP strike, Price, Barcode',
                  build: () => createCompactPriceTagTemplate(computed.labelWidth, computed.labelHeight, config.storeNameLabel),
                },
              ].map((starter) => (
                <button
                  key={starter.title}
                  type="button"
                  onClick={() => {
                    commitTemplate(starter.build());
                    setShowTemplateDrawer(false);
                  }}
                  className="text-left p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-cyan-50/50 hover:border-[#00BCD4] transition-all cursor-pointer"
                >
                  <p className="text-xs font-bold text-slate-900">{starter.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{starter.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {templates.length > 0 && (
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Your Saved Templates</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {templates.map((tpl) => {
                  const active = template._id && tpl._id === template._id;
                  return (
                    <div
                      key={tpl._id || tpl.name}
                      className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                        active ? 'border-[#00BCD4] bg-cyan-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-1">
                          <p className="text-xs font-bold text-slate-900 truncate">{tpl.name}</p>
                          {tpl.isDefault && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700 shrink-0">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {tpl.labelWidth}×{tpl.labelHeight} mm · {tpl.elements.length} fields
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectTemplate(tpl);
                            setShowTemplateDrawer(false);
                          }}
                          className="flex-1 py-1 px-2 rounded-lg bg-[#0B2830] text-white text-[11px] font-bold hover:bg-[#154552] cursor-pointer"
                        >
                          {active ? (
                            <span className="inline-flex items-center gap-1">
                              <Check size={11} /> Loaded
                            </span>
                          ) : (
                            'Load'
                          )}
                        </button>
                        {tpl._id && (
                          <button
                            type="button"
                            onClick={() => onDeleteTemplate(tpl._id!)}
                            className="p-1 rounded-lg border border-red-200 text-red-500 hover:bg-red-50 cursor-pointer"
                            title="Delete template"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3-Column Studio Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-[235px_1fr_290px] gap-4 items-start">
        {/* LEFT: Draggable Field Palette */}
        <aside className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-sm">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1">
            Drag or Click Fields
          </h4>
          <p className="text-[11px] text-slate-400 mb-3">
            Drag any item onto the label canvas
          </p>
          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
            {paletteItems.map((item, idx) => (
              <button
                key={`${item.type}-${item.fieldKey || item.label}`}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('application/x-barcode-field', String(idx));
                  e.dataTransfer.effectAllowed = 'copy';
                }}
                onClick={() => addElement(item)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-cyan-50/60 hover:border-[#00BCD4] text-left transition-all group cursor-grab active:cursor-grabbing"
              >
                <GripVertical size={12} className="text-slate-300 group-hover:text-[#00BCD4] shrink-0" />
                <span className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center text-[#0B2830] shrink-0">
                  {item.icon}
                </span>
                <span className="text-xs font-semibold text-slate-700 truncate flex-1">{item.label}</span>
                <Plus size={12} className="text-slate-400 group-hover:text-[#00BCD4] shrink-0" />
              </button>
            ))}
          </div>
        </aside>

        {/* CENTER: Interactive mm Canvas */}
        <main className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden flex flex-col">
          {/* Canvas Top Bar */}
          <div className="px-4 py-2.5 border-b border-slate-100 bg-slate-50/60 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-[#0B2830] px-2.5 py-1 rounded-lg bg-white border border-slate-200">
                {template.labelWidth} × {template.labelHeight} mm
              </span>
              {sizeMismatch && (
                <button
                  type="button"
                  onClick={syncSizeWithLayout}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 font-bold hover:bg-amber-200 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={11} /> Fit to {computed.labelWidth}×{computed.labelHeight} mm
                </button>
              )}
              {selectedElement && (selectedElement.type === 'barcode' || selectedElement.type === 'qrcode') && (
                <button
                  type="button"
                  onClick={() => toggleBarcodeQr(selectedElement)}
                  className="px-2.5 py-1 rounded-lg bg-[#00BCD4] hover:bg-[#00ACC1] text-white font-bold inline-flex items-center gap-1 shadow-sm cursor-pointer"
                >
                  {selectedElement.type === 'barcode' ? (
                    <>
                      <QrCode size={12} /> Convert to QR
                    </>
                  ) : (
                    <>
                      <Barcode size={12} /> Convert to Barcode
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {products.length > 0 && (
                <select
                  value={previewIdx}
                  onChange={(e) => setPreviewIdx(Number(e.target.value))}
                  className="text-xs font-semibold px-2 py-1 rounded-lg border border-slate-200 bg-white max-w-[160px]"
                  title="Preview Product"
                >
                  {products.map((p, idx) => (
                    <option key={p._id || p.localId || idx} value={idx}>
                      {p.productName}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={() => setShowGrid(!showGrid)}
                className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                  showGrid
                    ? 'bg-cyan-50 border-[#00BCD4] text-[#0B2830]'
                    : 'bg-white border-slate-200 text-slate-400'
                }`}
                title="Toggle mm Grid"
              >
                <Grid size={14} />
              </button>

              <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.6, round2(z - 0.15)))}
                  className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="text-[11px] font-bold text-slate-700 w-9 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.6, round2(z + 0.15)))}
                  className="p-0.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  <ZoomIn size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Canvas Workspace Area */}
          <div
            className="flex-1 min-h-[430px] p-8 flex items-center justify-center overflow-auto relative"
            style={{
              backgroundColor: '#E8EFF2',
              backgroundImage: 'radial-gradient(#CBD5E1 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
            onClick={() => setSelectedId(null)}
          >
            <div className="relative">
              {/* Dimension Rulers */}
              <div className="absolute -top-5 left-0 right-0 text-center text-[10px] font-bold text-slate-500">
                {template.labelWidth} mm
              </div>
              <div
                className="absolute top-1/2 -left-8 -translate-y-1/2 -rotate-90 text-[10px] font-bold text-slate-500 whitespace-nowrap"
              >
                {template.labelHeight} mm
              </div>

              {/* Actual Label Canvas */}
              <div
                ref={canvasRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'copy';
                }}
                onDrop={handleCanvasDrop}
                style={{
                  width: `${template.labelWidth * pxPerMm}px`,
                  height: `${template.labelHeight * pxPerMm}px`,
                  backgroundColor: template.backgroundColor || '#FFFFFF',
                  border: template.borderEnabled
                    ? `${Math.max(1, (template.borderWidth || 0.25) * pxPerMm)}px solid ${template.borderColor || '#CBD5E1'}`
                    : '1px dashed #94A3B8',
                  borderRadius: `${(config.layout.cornerRadius || 0) * pxPerMm}px`,
                  backgroundImage: showGrid
                    ? `linear-gradient(to right, rgba(0, 188, 212, 0.14) 1px, transparent 1px),
                       linear-gradient(to bottom, rgba(0, 188, 212, 0.14) 1px, transparent 1px)`
                    : 'none',
                  backgroundSize: `${5 * pxPerMm}px ${5 * pxPerMm}px`,
                }}
                className="relative shadow-2xl overflow-hidden select-none"
              >
                {sortedElements.map((el) => {
                  const isSelected = el.id === selectedId;
                  const val = resolveElementValue(
                    el,
                    previewProduct,
                    config.storeNameLabel,
                    config.currencySymbol
                  );
                  const fontSizePx = Math.max(6, (el.fontSize || 8) * 0.352778 * pxPerMm);
                  const justify =
                    el.textAlign === 'center'
                      ? 'center'
                      : el.textAlign === 'right'
                      ? 'flex-end'
                      : 'flex-start';

                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => beginPointer(e, 'move', el)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(el.id);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        openEditPopup(el);
                      }}
                      style={{
                        position: 'absolute',
                        left: `${el.x * pxPerMm}px`,
                        top: `${el.y * pxPerMm}px`,
                        width: `${el.width * pxPerMm}px`,
                        height: `${el.height * pxPerMm}px`,
                        transform: el.rotation ? `rotate(${el.rotation}deg)` : undefined,
                        zIndex: el.zIndex || 1,
                        cursor: el.locked ? 'not-allowed' : 'move',
                      }}
                      className={`group ${
                        isSelected
                          ? 'ring-2 ring-[#FF5722] ring-offset-0'
                          : 'hover:ring-1 hover:ring-[#00BCD4]/80'
                      }`}
                    >
                      {el.type === 'rect' ? (
                        <div
                          className="w-full h-full"
                          style={{
                            backgroundColor: el.backgroundColor || 'transparent',
                            border: el.borderWidth
                              ? `${Math.max(1, el.borderWidth * pxPerMm)}px solid ${el.borderColor || '#0F172A'}`
                              : undefined,
                            borderRadius: el.borderRadius ? `${el.borderRadius * pxPerMm}px` : undefined,
                          }}
                        />
                      ) : el.type === 'line' ? (
                        <div
                          className="w-full h-full min-h-[2px]"
                          style={{ backgroundColor: el.backgroundColor || el.color || '#CBD5E1' }}
                        />
                      ) : el.type === 'barcode' ? (
                        <BarcodeElementView
                          value={val || previewProduct.productCode}
                          format={previewProduct.barcodeFormat || el.barcodeFormat || config.codeGen.format}
                          showValue={el.showValue}
                          lineColor={el.color || '#000000'}
                          background={el.backgroundColor || '#FFFFFF'}
                          barWidth={el.barWidth}
                          fontSize={el.fontSize}
                        />
                      ) : el.type === 'qrcode' ? (
                        <QrElementView
                          value={val || previewProduct.productCode}
                          color={el.color || '#000000'}
                          background={el.backgroundColor || '#FFFFFF'}
                          errorLevel={el.qrErrorLevel}
                          includeText={el.qrIncludeText}
                          fontSize={el.fontSize}
                        />
                      ) : (
                        <div
                          className="w-full h-full overflow-hidden flex items-center"
                          style={{
                            justifyContent: justify,
                            textAlign: el.textAlign || 'left',
                            fontFamily: el.fontFamily || 'Inter, Arial, sans-serif',
                            fontSize: `${fontSizePx}px`,
                            fontWeight:
                              el.fontWeight === 'bold'
                                ? 700
                                : el.fontWeight === 'semibold'
                                ? 600
                                : el.fontWeight === 'medium'
                                ? 500
                                : 400,
                            fontStyle: el.fontStyle || 'normal',
                            color: el.color || '#0F172A',
                            backgroundColor: el.backgroundColor || 'transparent',
                            textDecoration: el.strikethrough ? 'line-through' : 'none',
                            lineHeight: 1.15,
                            padding: '0 2px',
                            whiteSpace: (el.maxLines || 1) > 1 ? 'normal' : 'nowrap',
                            wordBreak: 'break-word',
                          }}
                        >
                          {val || `[${el.label}]`}
                        </div>
                      )}

                      {/* Floating quick action toolbar on selected element */}
                      {isSelected && (
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                          className="absolute -top-8 left-0 flex items-center gap-1 bg-[#0B2830] text-white px-1.5 py-1 rounded-lg shadow-xl z-50 whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => openEditPopup(el)}
                            className="px-2 py-0.5 rounded bg-[#00BCD4] hover:bg-[#00ACC1] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            title="Edit field in popup"
                          >
                            <Edit3 size={10} /> Edit
                          </button>
                          {(el.type === 'barcode' || el.type === 'qrcode') && (
                            <button
                              type="button"
                              onClick={() => toggleBarcodeQr(el)}
                              className="px-1.5 py-0.5 rounded hover:bg-white/15 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                              title="Switch Barcode / QR"
                            >
                              {el.type === 'barcode' ? <QrCode size={10} /> : <Barcode size={10} />}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={duplicateSelected}
                            className="p-0.5 rounded hover:bg-white/15 cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy size={10} />
                          </button>
                          <button
                            type="button"
                            onClick={deleteSelected}
                            className="p-0.5 rounded hover:bg-red-500/80 cursor-pointer"
                            title="Delete"
                          >
                            <Trash2 size={10} />
                          </button>
                        </div>
                      )}

                      {/* Resize handle */}
                      {isSelected && !el.locked && (
                        <div
                          onPointerDown={(e) => beginPointer(e, 'resize', el)}
                          title="Drag to resize"
                          className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-[#FF5722] border-2 border-white shadow cursor-nwse-resize z-50"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Canvas Bottom Tip Bar */}
          <div className="px-4 py-2 border-t border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={snapToGrid}
                onChange={(e) => setSnapToGrid(e.target.checked)}
                className="rounded border-slate-300 text-[#00BCD4]"
              />
              Snap to 0.5mm grid
            </label>
            <span>Tip: <strong>Double-click</strong> any field to open Edit Popup · <strong>Ctrl+Z</strong> Undo / <strong>Ctrl+Y</strong> Redo</span>
          </div>
        </main>

        {/* RIGHT: Inspector Panel */}
        <aside className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-sm space-y-4 max-h-[600px] overflow-y-auto">
          {!selectedElement ? (
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Label Canvas Settings
                </h4>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Width (mm)</label>
                    <input
                      type="number"
                      min={15}
                      max={300}
                      value={template.labelWidth}
                      onChange={(e) =>
                        onChangeTemplate({ ...template, labelWidth: Math.max(15, Number(e.target.value) || 62) })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Height (mm)</label>
                    <input
                      type="number"
                      min={15}
                      max={300}
                      value={template.labelHeight}
                      onChange={(e) =>
                        onChangeTemplate({ ...template, labelHeight: Math.max(15, Number(e.target.value) || 32) })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Background</label>
                  <input
                    type="color"
                    value={template.backgroundColor || '#FFFFFF'}
                    onChange={(e) => onChangeTemplate({ ...template, backgroundColor: e.target.value })}
                    className="w-full h-8 rounded-lg border border-slate-200 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Border Color</label>
                  <input
                    type="color"
                    value={template.borderColor || '#CBD5E1'}
                    onChange={(e) => onChangeTemplate({ ...template, borderColor: e.target.value })}
                    className="w-full h-8 rounded-lg border border-slate-200 cursor-pointer"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={template.borderEnabled}
                  onChange={(e) => onChangeTemplate({ ...template, borderEnabled: e.target.checked })}
                  className="rounded border-slate-300 text-[#00BCD4]"
                />
                Show Label Border
              </label>

              <div className="pt-3 border-t border-slate-100">
                <h5 className="text-[11px] font-bold text-slate-500 uppercase mb-2">Layers ({template.elements.length})</h5>
                <div className="space-y-1">
                  {[...sortedElements].reverse().map((el) => (
                    <div
                      key={el.id}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 hover:bg-cyan-50 text-xs font-semibold text-slate-700 flex items-center justify-between gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(el.id)}
                        className="truncate flex-1 text-left cursor-pointer"
                      >
                        {el.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditPopup(el)}
                        className="p-1 rounded bg-white border border-slate-200 text-[#0B2830] hover:border-[#00BCD4] cursor-pointer"
                        title="Edit field"
                      >
                        <Edit3 size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5">
              {/* Header + Actions */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h4 className="text-xs font-extrabold text-slate-900">{selectedElement.label}</h4>
                  <p className="text-[10px] text-slate-400 uppercase tracking-wider">{selectedElement.type}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditPopup(selectedElement)}
                    title="Open Edit Popup"
                    className="px-2 py-1 rounded-lg bg-[#00BCD4] hover:bg-[#00ACC1] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 size={11} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => updateElement(selectedElement.id, { locked: !selectedElement.locked }, true)}
                    title={selectedElement.locked ? 'Unlock' : 'Lock'}
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  >
                    {selectedElement.locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                  <button
                    type="button"
                    onClick={duplicateSelected}
                    title="Duplicate"
                    className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                  >
                    <Copy size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    title="Delete"
                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>

              {/* Barcode <-> QR One-click Switch */}
              {(selectedElement.type === 'barcode' || selectedElement.type === 'qrcode') && (
                <button
                  type="button"
                  onClick={() => toggleBarcodeQr(selectedElement)}
                  className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#0B2830] to-[#134E5E] text-white text-xs font-bold flex items-center justify-center gap-2 hover:opacity-95 shadow-sm cursor-pointer"
                >
                  {selectedElement.type === 'barcode' ? (
                    <>
                      <QrCode size={14} className="text-[#00BCD4]" />
                      Switch Barcode → QR Code
                    </>
                  ) : (
                    <>
                      <Barcode size={14} className="text-[#00BCD4]" />
                      Switch QR Code → Barcode
                    </>
                  )}
                </button>
              )}

              {/* Position & Size (mm) */}
              <div>
                <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                  Position & Size (mm)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ['x', 'X'],
                      ['y', 'Y'],
                      ['width', 'W'],
                      ['height', 'H'],
                    ] as const
                  ).map(([key, lbl]) => (
                    <div key={key} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                      <span className="text-[10px] font-bold text-slate-400 w-3">{lbl}</span>
                      <input
                        type="number"
                        step={0.5}
                        value={selectedElement[key]}
                        onChange={(e) =>
                          updateElement(selectedElement.id, { [key]: round2(Number(e.target.value) || 0) })
                        }
                        className="w-full bg-transparent text-xs font-bold text-slate-800 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Layer Order */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateElement(selectedElement.id, { zIndex: (selectedElement.zIndex || 1) + 1 })}
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowUp size={12} /> Forward
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateElement(selectedElement.id, { zIndex: Math.max(1, (selectedElement.zIndex || 1) - 1) })
                  }
                  className="flex-1 py-1.5 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowDown size={12} /> Backward
                </button>
              </div>

              {/* Barcode-specific Controls */}
              {selectedElement.type === 'barcode' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Barcode Format</label>
                    <select
                      value={selectedElement.barcodeFormat || 'CODE128'}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { barcodeFormat: e.target.value as BarcodeFormat }, true)
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-bold"
                    >
                      {BARCODE_FORMATS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label} — {f.hint}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Encoded Field</label>
                    <select
                      value={selectedElement.fieldKey || 'productCode'}
                      onChange={(e) => updateElement(selectedElement.id, { fieldKey: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                    >
                      <option value="productCode">Product Code / SKU</option>
                      <option value="productName">Product Name</option>
                      <option value="price">Price</option>
                      {(config.customColumns || []).map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedElement.showValue !== false}
                      onChange={(e) => updateElement(selectedElement.id, { showValue: e.target.checked })}
                      className="rounded border-slate-300 text-[#00BCD4]"
                    />
                    Show numbers under barcode
                  </label>
                </div>
              )}

              {/* QR-specific Controls */}
              {selectedElement.type === 'qrcode' && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">QR Data Field</label>
                    <select
                      value={selectedElement.fieldKey || 'productCode'}
                      onChange={(e) => updateElement(selectedElement.id, { fieldKey: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                    >
                      <option value="productCode">Product Code / SKU</option>
                      <option value="productName">Product Name</option>
                      <option value="price">Price</option>
                      {(config.customColumns || []).map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 mb-1">Error Correction</label>
                    <select
                      value={selectedElement.qrErrorLevel || 'M'}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { qrErrorLevel: e.target.value as 'L' | 'M' | 'Q' | 'H' })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                    >
                      <option value="L">L (7% — Simplest)</option>
                      <option value="M">M (15% — Recommended)</option>
                      <option value="Q">Q (25% — Dense)</option>
                      <option value="H">H (30% — High resilience)</option>
                    </select>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(selectedElement.qrIncludeText)}
                      onChange={(e) => updateElement(selectedElement.id, { qrIncludeText: e.target.checked })}
                      className="rounded border-slate-300 text-[#00BCD4]"
                    />
                    Show code below QR
                  </label>
                </div>
              )}

              {/* Text / Field Content Controls */}
              {['text', 'storeName', 'field', 'price', 'mrp'].includes(selectedElement.type) && (
                <div className="space-y-2.5 pt-2 border-t border-slate-100">
                  {(selectedElement.type === 'text' || selectedElement.type === 'storeName') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Text Content</label>
                      <input
                        type="text"
                        value={selectedElement.staticText || ''}
                        onChange={(e) => updateElement(selectedElement.id, { staticText: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium"
                      />
                    </div>
                  )}

                  {selectedElement.type === 'field' && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Bound Field</label>
                      <select
                        value={selectedElement.fieldKey || 'productName'}
                        onChange={(e) => updateElement(selectedElement.id, { fieldKey: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
                      >
                        <option value="productName">Product Name</option>
                        <option value="productCode">Product Code / SKU</option>
                        <option value="price">Price</option>
                        <option value="mrp">MRP</option>
                        <option value="storeName">Store Name</option>
                        {(config.customColumns || []).map((c) => (
                          <option key={c.key} value={c.key}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Prefix</label>
                      <input
                        type="text"
                        value={selectedElement.prefix || ''}
                        onChange={(e) => updateElement(selectedElement.id, { prefix: e.target.value })}
                        placeholder="e.g. MRP "
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">Suffix</label>
                      <input
                        type="text"
                        value={selectedElement.suffix || ''}
                        onChange={(e) => updateElement(selectedElement.id, { suffix: e.target.value })}
                        placeholder="e.g. /-"
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 text-xs"
                      />
                    </div>
                  </div>

                  {/* Typography */}
                  <div className="grid grid-cols-[1fr_70px] gap-2">
                    <select
                      value={selectedElement.fontFamily || 'Inter, Arial, sans-serif'}
                      onChange={(e) => updateElement(selectedElement.id, { fontFamily: e.target.value })}
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs"
                    >
                      {FONT_FAMILIES.map((ff) => (
                        <option key={ff.value} value={ff.value}>
                          {ff.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={4}
                      max={36}
                      step={0.5}
                      value={selectedElement.fontSize || 8}
                      onChange={(e) =>
                        updateElement(selectedElement.id, { fontSize: Math.max(4, Number(e.target.value) || 8) })
                      }
                      className="px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-center"
                      title="Font Size (pt)"
                    />
                  </div>

                  {/* Alignment & Style Buttons */}
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(selectedElement.id, {
                          fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                        })
                      }
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        selectedElement.fontWeight === 'bold'
                          ? 'bg-[#0B2830] text-white border-[#0B2830]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Bold size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(selectedElement.id, {
                          fontStyle: selectedElement.fontStyle === 'italic' ? 'normal' : 'italic',
                        })
                      }
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        selectedElement.fontStyle === 'italic'
                          ? 'bg-[#0B2830] text-white border-[#0B2830]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Italic size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateElement(selectedElement.id, { strikethrough: !selectedElement.strikethrough })
                      }
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        selectedElement.strikethrough
                          ? 'bg-[#0B2830] text-white border-[#0B2830]'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      <Strikethrough size={13} />
                    </button>
                    <div className="flex-1" />
                    {(['left', 'center', 'right'] as const).map((align) => (
                      <button
                        key={align}
                        type="button"
                        onClick={() => updateElement(selectedElement.id, { textAlign: align })}
                        className={`p-1.5 rounded-lg border cursor-pointer ${
                          selectedElement.textAlign === align
                            ? 'bg-[#00BCD4] text-white border-[#00BCD4]'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {align === 'left' ? (
                          <AlignLeft size={13} />
                        ) : align === 'center' ? (
                          <AlignCenter size={13} />
                        ) : (
                          <AlignRight size={13} />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Colors */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {selectedElement.type === 'rect' ? 'Border Color' : 'Color'}
                  </label>
                  <input
                    type="color"
                    value={
                      selectedElement.type === 'rect'
                        ? selectedElement.borderColor || '#0F172A'
                        : selectedElement.color || '#0F172A'
                    }
                    onChange={(e) =>
                      updateElement(
                        selectedElement.id,
                        selectedElement.type === 'rect'
                          ? { borderColor: e.target.value }
                          : { color: e.target.value }
                      )
                    }
                    className="w-full h-8 rounded-lg border border-slate-200 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Fill / Bg</label>
                  <input
                    type="color"
                    value={
                      selectedElement.backgroundColor && selectedElement.backgroundColor !== 'transparent'
                        ? selectedElement.backgroundColor
                        : '#FFFFFF'
                    }
                    onChange={(e) => updateElement(selectedElement.id, { backgroundColor: e.target.value })}
                    className="w-full h-8 rounded-lg border border-slate-200 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Clean Edit Field Popup Modal */}
      {editModalElement && editModalDraft && (
        <div
          className="fixed inset-0 z-[1000] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={closeEditPopup}
        >
          <div
            className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-[#0B2830] text-white px-6 py-4 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-bold leading-tight">
                  Edit Field — {editModalDraft.label}
                </h3>
                <p className="text-[11px] text-cyan-100/80 uppercase tracking-wider mt-0.5">
                  {editModalDraft.type}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditPopup}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Mini live preview */}
              <div className="bg-slate-100 rounded-2xl border border-dashed border-slate-300 p-4 flex items-center justify-center min-h-[82px]">
                {editModalDraft.type === 'barcode' ? (
                  <div className="w-56 h-16 bg-white p-1.5 rounded-lg shadow-sm border border-slate-200">
                    <BarcodeElementView
                      value={resolveElementValue(editModalDraft, previewProduct, config.storeNameLabel, config.currencySymbol) || previewProduct.productCode}
                      format={editModalDraft.barcodeFormat || config.codeGen.format}
                      showValue={editModalDraft.showValue}
                      lineColor={editModalDraft.color || '#000000'}
                      background={editModalDraft.backgroundColor || '#FFFFFF'}
                      barWidth={editModalDraft.barWidth}
                      fontSize={editModalDraft.fontSize}
                    />
                  </div>
                ) : editModalDraft.type === 'qrcode' ? (
                  <div className="w-24 h-24 bg-white p-1.5 rounded-lg shadow-sm border border-slate-200">
                    <QrElementView
                      value={resolveElementValue(editModalDraft, previewProduct, config.storeNameLabel, config.currencySymbol) || previewProduct.productCode}
                      color={editModalDraft.color || '#000000'}
                      background={editModalDraft.backgroundColor || '#FFFFFF'}
                      errorLevel={editModalDraft.qrErrorLevel}
                      includeText={editModalDraft.qrIncludeText}
                      fontSize={editModalDraft.fontSize}
                    />
                  </div>
                ) : (
                  <div
                    className="px-4 py-2 rounded-lg border border-slate-200 shadow-sm max-w-full truncate"
                    style={{
                      backgroundColor: editModalDraft.backgroundColor && editModalDraft.backgroundColor !== 'transparent' ? editModalDraft.backgroundColor : '#FFFFFF',
                      color: editModalDraft.color || '#0F172A',
                      fontFamily: editModalDraft.fontFamily || 'Inter, Arial, sans-serif',
                      fontSize: `${Math.max(11, Math.min(28, (editModalDraft.fontSize || 10) * 1.5))}px`,
                      fontWeight: editModalDraft.fontWeight === 'bold' ? 700 : editModalDraft.fontWeight === 'semibold' ? 600 : 400,
                      fontStyle: editModalDraft.fontStyle || 'normal',
                      textDecoration: editModalDraft.strikethrough ? 'line-through' : 'none',
                    }}
                  >
                    {resolveElementValue(editModalDraft, previewProduct, config.storeNameLabel, config.currencySymbol) || editModalDraft.label}
                  </div>
                )}
              </div>

              {/* Label name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Field Label</label>
                <input
                  type="text"
                  value={editModalDraft.label}
                  onChange={(e) => setEditModalDraft({ ...editModalDraft, label: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
                />
              </div>

              {/* Barcode / QR switcher */}
              {(editModalDraft.type === 'barcode' || editModalDraft.type === 'qrcode') && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={toggleDraftBarcodeQr}
                    className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0B2830] to-[#134E5E] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {editModalDraft.type === 'barcode' ? (
                      <>
                        <QrCode size={15} className="text-[#00BCD4]" />
                        Switch Barcode → QR Code
                      </>
                    ) : (
                      <>
                        <Barcode size={15} className="text-[#00BCD4]" />
                        Switch QR Code → Barcode
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Encoded Field</label>
                      <select
                        value={editModalDraft.fieldKey || 'productCode'}
                        onChange={(e) => setEditModalDraft({ ...editModalDraft, fieldKey: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                      >
                        <option value="productCode">Product Code / SKU</option>
                        <option value="productName">Product Name</option>
                        <option value="price">Price</option>
                        {(config.customColumns || []).map((c) => (
                          <option key={c.key} value={c.key}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    {editModalDraft.type === 'barcode' ? (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Barcode Format</label>
                        <select
                          value={editModalDraft.barcodeFormat || 'CODE128'}
                          onChange={(e) =>
                            setEditModalDraft({ ...editModalDraft, barcodeFormat: e.target.value as BarcodeFormat })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                        >
                          {BARCODE_FORMATS.map((f) => (
                            <option key={f.value} value={f.value}>{f.label}</option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">QR Error Correction</label>
                        <select
                          value={editModalDraft.qrErrorLevel || 'M'}
                          onChange={(e) =>
                            setEditModalDraft({
                              ...editModalDraft,
                              qrErrorLevel: e.target.value as 'L' | 'M' | 'Q' | 'H',
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                        >
                          <option value="L">L (7% — Simple)</option>
                          <option value="M">M (15% — Standard)</option>
                          <option value="Q">Q (25% — Dense)</option>
                          <option value="H">H (30% — High)</option>
                        </select>
                      </div>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        editModalDraft.type === 'barcode'
                          ? editModalDraft.showValue !== false
                          : Boolean(editModalDraft.qrIncludeText)
                      }
                      onChange={(e) =>
                        setEditModalDraft(
                          editModalDraft.type === 'barcode'
                            ? { ...editModalDraft, showValue: e.target.checked }
                            : { ...editModalDraft, qrIncludeText: e.target.checked }
                        )
                      }
                      className="rounded border-slate-300 text-[#00BCD4]"
                    />
                    {editModalDraft.type === 'barcode'
                      ? 'Show product code numbers under barcode'
                      : 'Show product code text under QR code'}
                  </label>
                </div>
              )}

              {/* Text / Field settings */}
              {['text', 'storeName', 'field', 'price', 'mrp'].includes(editModalDraft.type) && (
                <div className="space-y-3">
                  {(editModalDraft.type === 'text' || editModalDraft.type === 'storeName') && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Display Text</label>
                      <input
                        type="text"
                        autoFocus
                        value={editModalDraft.staticText || ''}
                        onChange={(e) =>
                          setEditModalDraft({ ...editModalDraft, staticText: e.target.value })
                        }
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium"
                      />
                    </div>
                  )}

                  {editModalDraft.type === 'field' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Bound Product Field</label>
                      <select
                        value={editModalDraft.fieldKey || 'productName'}
                        onChange={(e) =>
                          setEditModalDraft({ ...editModalDraft, fieldKey: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-semibold bg-white"
                      >
                        <option value="productName">Product Name</option>
                        <option value="productCode">Product Code / SKU</option>
                        <option value="price">Price</option>
                        <option value="mrp">MRP</option>
                        <option value="storeName">Store Name</option>
                        {(config.customColumns || []).map((c) => (
                          <option key={c.key} value={c.key}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Prefix</label>
                      <input
                        type="text"
                        value={editModalDraft.prefix || ''}
                        onChange={(e) => setEditModalDraft({ ...editModalDraft, prefix: e.target.value })}
                        placeholder="e.g. Price: "
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Suffix</label>
                      <input
                        type="text"
                        value={editModalDraft.suffix || ''}
                        onChange={(e) => setEditModalDraft({ ...editModalDraft, suffix: e.target.value })}
                        placeholder="e.g. /-"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Font</label>
                      <select
                        value={editModalDraft.fontFamily || 'Inter, Arial, sans-serif'}
                        onChange={(e) =>
                          setEditModalDraft({ ...editModalDraft, fontFamily: e.target.value })
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                      >
                        {FONT_FAMILIES.map((ff) => (
                          <option key={ff.value} value={ff.value}>{ff.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Font Size (pt)</label>
                      <input
                        type="number"
                        min={4}
                        max={36}
                        step={0.5}
                        value={editModalDraft.fontSize || 8}
                        onChange={(e) =>
                          setEditModalDraft({
                            ...editModalDraft,
                            fontSize: Math.max(4, Number(e.target.value) || 8),
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <label className="block text-xs font-bold text-slate-700 mb-1">Style & Align</label>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setEditModalDraft({
                              ...editModalDraft,
                              fontWeight: editModalDraft.fontWeight === 'bold' ? 'normal' : 'bold',
                            })
                          }
                          className={`p-2 rounded-lg border cursor-pointer ${
                            editModalDraft.fontWeight === 'bold'
                              ? 'bg-[#0B2830] text-white border-[#0B2830]'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Bold size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditModalDraft({
                              ...editModalDraft,
                              fontStyle: editModalDraft.fontStyle === 'italic' ? 'normal' : 'italic',
                            })
                          }
                          className={`p-2 rounded-lg border cursor-pointer ${
                            editModalDraft.fontStyle === 'italic'
                              ? 'bg-[#0B2830] text-white border-[#0B2830]'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Italic size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditModalDraft({
                              ...editModalDraft,
                              strikethrough: !editModalDraft.strikethrough,
                            })
                          }
                          className={`p-2 rounded-lg border cursor-pointer ${
                            editModalDraft.strikethrough
                              ? 'bg-[#0B2830] text-white border-[#0B2830]'
                              : 'border-slate-200 text-slate-600'
                          }`}
                        >
                          <Strikethrough size={13} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Position, Size & Colors */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
                {(['x', 'y', 'width', 'height'] as const).map((k) => (
                  <div key={k}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1 uppercase">
                      {k === 'x' ? 'X (mm)' : k === 'y' ? 'Y (mm)' : k === 'width' ? 'Width (mm)' : 'Height (mm)'}
                    </label>
                    <input
                      type="number"
                      step={0.5}
                      value={editModalDraft[k]}
                      onChange={(e) =>
                        setEditModalDraft({ ...editModalDraft, [k]: round2(Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {editModalDraft.type === 'rect' ? 'Border Color' : 'Text / Code Color'}
                  </label>
                  <input
                    type="color"
                    value={
                      editModalDraft.type === 'rect'
                        ? editModalDraft.borderColor || '#0F172A'
                        : editModalDraft.color || '#0F172A'
                    }
                    onChange={(e) =>
                      setEditModalDraft(
                        editModalDraft.type === 'rect'
                          ? { ...editModalDraft, borderColor: e.target.value }
                          : { ...editModalDraft, color: e.target.value }
                      )
                    }
                    className="w-full h-9 rounded-xl border border-slate-300 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Background Color</label>
                  <input
                    type="color"
                    value={
                      editModalDraft.backgroundColor && editModalDraft.backgroundColor !== 'transparent'
                        ? editModalDraft.backgroundColor
                        : '#FFFFFF'
                    }
                    onChange={(e) =>
                      setEditModalDraft({ ...editModalDraft, backgroundColor: e.target.value })
                    }
                    className="w-full h-9 rounded-xl border border-slate-300 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={closeEditPopup}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveEditPopup}
                className="px-5 py-2 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-sm font-bold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <Check size={15} />
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
