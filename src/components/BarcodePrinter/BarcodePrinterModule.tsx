'use client';
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Printer,
  Palette,
  PackagePlus,
  SlidersHorizontal,
  Eye,
  History,
  Store,
  Building2,
  Loader2,
  QrCode,
} from 'lucide-react';
import {
  BarcodeConfigData,
  BarcodePrintHistoryData,
  BarcodeProductData,
  BarcodeTemplateData,
  createDefaultTemplate,
} from './types';
import { calculateLayout, printLabelsSheet } from './utils';
import { PaperSetupModal } from './PaperSetupModal';
import { PaperSetupPanel } from './PaperSetupPanel';
import { BarcodeLabelCanvas } from './BarcodeLabelCanvas';
import { ProductManagerPanel } from './ProductManagerPanel';
import { PrintPreviewPanel } from './PrintPreviewPanel';
import { HistoryPanel } from './HistoryPanel';

interface BarcodePrinterModuleProps {
  mode: 'central' | 'store';
  userData?: any;
  storeName?: string;
}

type StudioTab = 'design' | 'products' | 'paper' | 'preview' | 'history';

function buildFallbackConfig(
  ownerId: string,
  scope: 'central' | 'store',
  storeId: string,
  storeNameLabel: string
): BarcodeConfigData {
  return {
    ownerId,
    storeId,
    scope,
    setupCompleted: false,
    paperPreset: 'A4',
    paperWidth: 210,
    paperHeight: 297,
    orientation: 'portrait',
    margins: { top: 10, bottom: 10, left: 8, right: 8 },
    layout: {
      mode: 'fit',
      fitSubMode: 'by_grid',
      labelWidth: 62,
      labelHeight: 32,
      columns: 3,
      rows: 8,
      gapX: 3,
      gapY: 3,
      offsetX: 0,
      offsetY: 0,
      showCutGuides: true,
      cornerRadius: 1.5,
      centerOnPage: true,
    },
    customColumns: [
      { key: 'brand', label: 'Brand', type: 'text', defaultValue: '' },
      { key: 'category', label: 'Category', type: 'text', defaultValue: '' },
    ],
    currencySymbol: '₹',
    storeNameLabel: storeNameLabel || (scope === 'central' ? 'Central Retail HQ' : 'My Store'),
    codeGen: {
      prefix: 'PRD',
      format: 'CODE128',
      mode: 'sequential',
      digits: 6,
      nextSequence: 1001,
      suffix: '',
    },
  };
}

export const BarcodePrinterModule: React.FC<BarcodePrinterModuleProps> = ({
  mode,
  userData,
  storeName,
}) => {
  const userId = String(
    userData?._id ||
      (typeof window !== 'undefined' ? localStorage.getItem('userId') : '') ||
      ''
  );
  const customerId = String(userData?.customerId || '');
  const resolvedUserName =
    userData?.operatorName || userData?.storeName || userData?.username || storeName || 'User';

  // For Central Admin: allow managing Central HQ OR switching into any store
  const [stores, setStores] = useState<Array<{ _id: string; storeName?: string; username: string }>>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');

  const effectiveScope: 'central' | 'store' =
    mode === 'central' && !selectedStoreId ? 'central' : 'store';
  const effectiveStoreId = mode === 'store' ? userId : selectedStoreId;
  const effectiveOwnerId = mode === 'central' && selectedStoreId ? selectedStoreId : userId;
  const selectedStoreObj = stores.find((s) => s._id === selectedStoreId);
  const effectiveStoreLabel =
    selectedStoreObj?.storeName ||
    selectedStoreObj?.username ||
    storeName ||
    userData?.storeName ||
    (mode === 'central' ? 'Central Retail HQ' : 'My Store');

  const [activeTab, setActiveTab] = useState<StudioTab>('design');
  const [loading, setLoading] = useState<boolean>(true);
  const [savingConfig, setSavingConfig] = useState<boolean>(false);
  const [savingTemplate, setSavingTemplate] = useState<boolean>(false);
  const [showSetupModal, setShowSetupModal] = useState<boolean>(false);

  const [config, setConfig] = useState<BarcodeConfigData>(() =>
    buildFallbackConfig(effectiveOwnerId, effectiveScope, effectiveStoreId, effectiveStoreLabel)
  );
  const [templates, setTemplates] = useState<BarcodeTemplateData[]>([]);
  const [activeTemplate, setActiveTemplate] = useState<BarcodeTemplateData>(() =>
    createDefaultTemplate(62, 32, effectiveStoreLabel)
  );
  const [products, setProducts] = useState<BarcodeProductData[]>([]);
  const [history, setHistory] = useState<BarcodePrintHistoryData[]>([]);
  const [productUndoStack, setProductUndoStack] = useState<BarcodeProductData[][]>([]);
  const [productRedoStack, setProductRedoStack] = useState<BarcodeProductData[][]>([]);

  // Fetch stores list for Central Admin selector
  useEffect(() => {
    if (mode !== 'central' || !userId) return;
    fetch(`/api/user?controllerId=${userId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          setStores(data.data.filter((u: any) => u.role === 'store'));
        }
      })
      .catch(() => {});
  }, [mode, userId]);

  // Load config, templates, products, and history
  const loadAll = useCallback(async () => {
    if (!effectiveOwnerId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        ownerId: effectiveOwnerId,
        scope: effectiveScope,
        storeId: effectiveStoreId,
      });
      if (customerId) qs.set('customerId', customerId);

      const [cfgRes, tplRes, prodRes, histRes] = await Promise.all([
        fetch(`/api/barcode/config?${qs.toString()}`),
        fetch(`/api/barcode/templates?${qs.toString()}`),
        fetch(`/api/barcode/products?${qs.toString()}`),
        fetch(`/api/barcode/history?${qs.toString()}`),
      ]);

      const [cfgJson, tplJson, prodJson, histJson] = await Promise.all([
        cfgRes.json(),
        tplRes.json(),
        prodRes.json(),
        histRes.json(),
      ]);

      let loadedCfg = buildFallbackConfig(
        effectiveOwnerId,
        effectiveScope,
        effectiveStoreId,
        effectiveStoreLabel
      );
      if (cfgJson?.success && cfgJson.data) {
        loadedCfg = {
          ...loadedCfg,
          ...cfgJson.data,
          margins: { ...loadedCfg.margins, ...(cfgJson.data.margins || {}) },
          layout: { ...loadedCfg.layout, ...(cfgJson.data.layout || {}) },
          codeGen: { ...loadedCfg.codeGen, ...(cfgJson.data.codeGen || {}) },
          customColumns: Array.isArray(cfgJson.data.customColumns)
            ? cfgJson.data.customColumns
            : loadedCfg.customColumns,
        };
      }
      setConfig(loadedCfg);

      const computed = calculateLayout(loadedCfg);

      // Templates
      const tplList: BarcodeTemplateData[] =
        tplJson?.success && Array.isArray(tplJson.data) ? tplJson.data : [];
      setTemplates(tplList);

      const matchedActive =
        (loadedCfg.activeTemplateId &&
          tplList.find((t) => t._id === loadedCfg.activeTemplateId)) ||
        tplList.find((t) => t.isDefault) ||
        tplList[0];

      if (matchedActive) {
        setActiveTemplate(matchedActive);
      } else {
        setActiveTemplate(
          createDefaultTemplate(computed.labelWidth, computed.labelHeight, loadedCfg.storeNameLabel)
        );
      }

      // Products
      const prodList: BarcodeProductData[] =
        prodJson?.success && Array.isArray(prodJson.data)
          ? prodJson.data.map((p: any) => ({ ...p, selected: true }))
          : [];
      setProducts(prodList);

      // History
      setHistory(
        histJson?.success && Array.isArray(histJson.data) ? histJson.data : []
      );

      // First-time paper setup wizard trigger!
      if (!loadedCfg.setupCompleted) {
        setShowSetupModal(true);
      } else {
        setShowSetupModal(false);
      }
    } catch (err) {
      console.error('Failed to load Barcode Printer workspace:', err);
      toast.error('Failed to load Barcode Printer data');
    } finally {
      setLoading(false);
    }
  }, [effectiveOwnerId, effectiveScope, effectiveStoreId, customerId, effectiveStoreLabel]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Persist config helper
  const persistConfig = async (next: BarcodeConfigData, silent = false) => {
    setConfig(next);
    if (!effectiveOwnerId) return;
    setSavingConfig(true);
    try {
      const res = await fetch('/api/barcode/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...next,
          ownerId: effectiveOwnerId,
          customerId: customerId || undefined,
          storeId: effectiveStoreId,
          scope: effectiveScope,
        }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setConfig((prev) => ({ ...prev, _id: json.data._id }));
        if (!silent) toast.success('Paper & layout settings saved');
      } else if (!silent) {
        toast.error(json?.message || 'Failed to save settings');
      }
    } catch {
      if (!silent) toast.error('Error saving settings');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleConfirmSetup = async () => {
    const updated: BarcodeConfigData = { ...config, setupCompleted: true };
    const computed = calculateLayout(updated);
    await persistConfig(updated, false);

    // Gently resize active unsaved template to match chosen label size
    if (!activeTemplate._id) {
      setActiveTemplate(
        createDefaultTemplate(computed.labelWidth, computed.labelHeight, updated.storeNameLabel)
      );
    }
    setShowSetupModal(false);
  };

  const handleConfigChange = (next: BarcodeConfigData, shouldPersist = false) => {
    setConfig(next);
    if (shouldPersist) {
      persistConfig(next, true);
    }
  };

  // Template CRUD
  const handleSaveTemplate = async (tpl: BarcodeTemplateData, saveAsNew = false) => {
    if (!tpl.name?.trim()) {
      toast.error('Please enter a template name');
      return;
    }
    setSavingTemplate(true);
    try {
      const isCreate = saveAsNew || !tpl._id;
      const res = await fetch('/api/barcode/templates', {
        method: isCreate ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...tpl,
          _id: isCreate ? undefined : tpl._id,
          name: saveAsNew ? `${tpl.name.trim()} (Copy)` : tpl.name.trim(),
          ownerId: effectiveOwnerId,
          customerId: customerId || undefined,
          storeId: effectiveStoreId,
          scope: effectiveScope,
        }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        const saved: BarcodeTemplateData = json.data;
        setActiveTemplate(saved);
        setTemplates((prev) => {
          const exists = prev.some((t) => t._id === saved._id);
          return exists
            ? prev.map((t) => (t._id === saved._id ? saved : t))
            : [saved, ...prev];
        });
        if (saved._id) {
          persistConfig({ ...config, activeTemplateId: saved._id }, true);
        }
        toast.success(isCreate ? 'Template saved!' : 'Template updated!');
      } else {
        toast.error(json?.message || 'Failed to save template');
      }
    } catch {
      toast.error('Error saving template');
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    try {
      const res = await fetch(`/api/barcode/templates?id=${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json?.success) {
        const remaining = templates.filter((t) => t._id !== id);
        setTemplates(remaining);
        if (activeTemplate._id === id) {
          const computed = calculateLayout(config);
          setActiveTemplate(
            remaining[0] ||
              createDefaultTemplate(computed.labelWidth, computed.labelHeight, config.storeNameLabel)
          );
        }
        toast.success('Template deleted');
      }
    } catch {
      toast.error('Failed to delete template');
    }
  };

  // Product CRUD
  const handleAddProducts = async (items: BarcodeProductData[], nextSequence?: number) => {
    try {
      const res = await fetch('/api/barcode/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: effectiveOwnerId,
          customerId: customerId || undefined,
          storeId: effectiveStoreId,
          scope: effectiveScope,
          products: items,
          nextSequence,
        }),
      });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        const added = json.data.map((p: any) => ({ ...p, selected: true }));
        setProducts((prev) => [...added, ...prev]);
        toast.success(
          items.length === 1
            ? `Saved "${items[0].productName}"`
            : `Saved ${added.length} products`
        );
      } else {
        toast.error(json?.message || 'Failed to save product(s)');
      }
    } catch {
      toast.error('Error saving product(s)');
    }
  };

  const handleUpdateProduct = async (item: BarcodeProductData) => {
    setProductUndoStack((prev) => [...prev.slice(-19), products]);
    setProductRedoStack([]);
    setProducts((prev) =>
      prev.map((p) =>
        (p._id && p._id === item._id) || (p.localId && p.localId === item.localId)
          ? item
          : p
      )
    );
    if (!item._id) return;
    try {
      await fetch('/api/barcode/products', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
    } catch {
      toast.error('Failed to update product');
    }
  };

  const handleDeleteProducts = async (ids: string[]) => {
    if (ids.length === 0) return;
    const removed = products.filter((p) => ids.includes(p._id || p.localId || p.productCode));
    const snapshot = [...products];
    setProductUndoStack((prev) => [...prev.slice(-19), snapshot]);
    setProductRedoStack([]);

    const mongoIds = ids.filter((id) => /^[0-9a-fA-F]{24}$/.test(id));
    setProducts((prev) =>
      prev.filter((p) => !ids.includes(p._id || p.localId || p.productCode))
    );
    if (mongoIds.length > 0) {
      try {
        await fetch(`/api/barcode/products?ids=${mongoIds.join(',')}`, {
          method: 'DELETE',
        });
        toast(
          (t) => (
            <div className="flex items-center gap-3 text-xs font-semibold">
              <span>Deleted {ids.length} product(s)</span>
              <button
                type="button"
                onClick={() => {
                  toast.dismiss(t.id);
                  handleRestoreSnapshot(removed);
                }}
                className="px-2 py-1 rounded-md bg-[#00BCD4] text-white font-bold hover:bg-[#00ACC1] cursor-pointer"
              >
                Undo
              </button>
            </div>
          ),
          { duration: 6000 }
        );
      } catch {
        toast.error('Failed to delete from server');
      }
    }
  };

  const handleRestoreSnapshot = async (itemsToRestore: BarcodeProductData[], replaceInState = false) => {
    if (itemsToRestore.length === 0) return;
    try {
      const res = await fetch('/api/barcode/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: effectiveOwnerId,
          customerId: customerId || undefined,
          storeId: effectiveStoreId,
          scope: effectiveScope,
          products: itemsToRestore.map((p) => ({
            productName: p.productName,
            productCode: p.productCode,
            price: p.price,
            mrp: p.mrp,
            currency: p.currency,
            copies: p.copies,
            barcodeFormat: p.barcodeFormat,
            customFields: p.customFields,
            source: p.source,
          })),
        }),
      });
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        const restored: BarcodeProductData[] = json.data.map((p: any) => ({ ...p, selected: true }));
        if (replaceInState) {
          const byCode = new Map(restored.map((r) => [r.productCode, r]));
          setProducts((prev) => prev.map((p) => byCode.get(p.productCode) || p));
        } else {
          setProducts((prev) => [...restored, ...prev]);
        }
        toast.success(`Restored ${restored.length} product(s)`);
      }
    } catch {
      toast.error('Failed to restore product(s)');
    }
  };

  const handleUndoProducts = async () => {
    if (productUndoStack.length === 0) return;
    const prevList = productUndoStack[productUndoStack.length - 1];
    setProductUndoStack((s) => s.slice(0, -1));
    setProductRedoStack((s) => [products, ...s.slice(0, 19)]);

    // Find items deleted since prevList
    const currentCodes = new Set(products.map((p) => p._id || p.productCode));
    const missingItems = prevList.filter((p) => !currentCodes.has(p._id || p.productCode));

    setProducts(prevList);
    if (missingItems.length > 0) {
      await handleRestoreSnapshot(missingItems, true);
    } else {
      // Revert edited items in DB
      for (const item of prevList) {
        if (item._id && /^[0-9a-fA-F]{24}$/.test(item._id)) {
          fetch('/api/barcode/products', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(item),
          }).catch(() => {});
        }
      }
      toast.success('Undid last product change');
    }
  };

  const handleRedoProducts = async () => {
    if (productRedoStack.length === 0) return;
    const nextList = productRedoStack[0];
    setProductRedoStack((s) => s.slice(1));
    setProductUndoStack((s) => [...s.slice(-19), products]);
    setProducts(nextList);
    toast.success('Redid product change');
  };

  const handleToggleSelect = (id: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        const key = p._id || p.localId || p.productCode;
        return key === id ? { ...p, selected: p.selected === false ? true : false } : p;
      })
    );
  };

  const handleToggleSelectAll = (checked: boolean) => {
    setProducts((prev) => prev.map((p) => ({ ...p, selected: checked })));
  };

  // History
  const handleSaveHistory = async (payload: {
    jobName: string;
    actionType: 'print' | 'pdf' | 'saved';
    startSlot: number;
    totalLabels: number;
    totalPages: number;
  }) => {
    const selected = products.filter((p) => p.selected !== false);
    const computed = calculateLayout(config);
    try {
      const res = await fetch('/api/barcode/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerId: effectiveOwnerId,
          customerId: customerId || undefined,
          storeId: effectiveStoreId,
          storeName: effectiveStoreLabel,
          scope: effectiveScope,
          jobName: payload.jobName,
          actionType: payload.actionType,
          printedByName: resolvedUserName,
          paperPreset: config.paperPreset,
          paperWidth: computed.pageWidth,
          paperHeight: computed.pageHeight,
          orientation: config.orientation,
          margins: config.margins,
          layoutSnapshot: {
            mode: config.layout.mode,
            labelWidth: computed.labelWidth,
            labelHeight: computed.labelHeight,
            columns: computed.columns,
            rows: computed.rows,
            gapX: computed.gapX,
            gapY: computed.gapY,
          },
          templateName: activeTemplate.name,
          templateSnapshot: activeTemplate,
          startSlot: payload.startSlot,
          totalLabels: payload.totalLabels,
          totalPages: payload.totalPages,
          products: selected.map((p) => ({
            productId: p._id,
            productName: p.productName,
            productCode: p.productCode,
            price: p.price,
            mrp: p.mrp,
            currency: p.currency,
            copies: p.copies,
            barcodeFormat: p.barcodeFormat,
            customFields: p.customFields,
          })),
        }),
      });
      const json = await res.json();
      if (json?.success && json.data) {
        setHistory((prev) => [json.data, ...prev]);
        if (payload.actionType !== 'saved') {
          const now = new Date().toISOString();
          setProducts((prev) =>
            prev.map((p) =>
              p.selected !== false
                ? { ...p, printCount: (p.printCount || 0) + Math.max(1, p.copies || 1), lastPrintedAt: now }
                : p
            )
          );
        }
      }
    } catch {
      toast.error('Failed to record print history');
    }
  };

  const handleLoadHistoryBatch = (batch: BarcodePrintHistoryData) => {
    const loaded: BarcodeProductData[] = (batch.products || []).map((p, idx) => ({
      _id: p.productId,
      localId: `hist_${batch._id}_${idx}`,
      productName: p.productName,
      productCode: p.productCode,
      price: p.price,
      mrp: p.mrp,
      currency: p.currency || config.currencySymbol,
      copies: p.copies || 1,
      barcodeFormat: p.barcodeFormat,
      customFields: p.customFields || {},
      source: 'manual',
      selected: true,
    }));
    setProducts(loaded);
    if (batch.templateSnapshot?.elements?.length) {
      setActiveTemplate(batch.templateSnapshot);
    }
    setActiveTab('preview');
    toast.success(`Loaded "${batch.jobName}" into Print Preview`);
  };

  const handleReprintHistoryBatch = async (batch: BarcodePrintHistoryData) => {
    const items: BarcodeProductData[] = (batch.products || []).map((p, idx) => ({
      _id: p.productId,
      localId: `reprint_${batch._id}_${idx}`,
      productName: p.productName,
      productCode: p.productCode,
      price: p.price,
      mrp: p.mrp,
      currency: p.currency || config.currencySymbol,
      copies: p.copies || 1,
      barcodeFormat: p.barcodeFormat,
      customFields: p.customFields || {},
      source: 'manual',
      selected: true,
    }));
    const tpl = batch.templateSnapshot?.elements?.length
      ? batch.templateSnapshot
      : activeTemplate;
    try {
      await printLabelsSheet(config, tpl, items, batch.startSlot || 1);
      toast.success(`Reprinting "${batch.jobName}"`);
    } catch (err: any) {
      toast.error(err?.message || 'Reprint failed');
    }
  };

  const handleDeleteHistory = async (id: string) => {
    try {
      await fetch(`/api/barcode/history?id=${id}`, { method: 'DELETE' });
      setHistory((prev) => prev.filter((h) => h._id !== id));
      toast.success('History entry deleted');
    } catch {
      toast.error('Failed to delete history');
    }
  };

  const computed = calculateLayout(config);
  const selectedCount = products.filter((p) => p.selected !== false).length;
  const totalCopies = products
    .filter((p) => p.selected !== false)
    .reduce((sum, p) => sum + Math.max(1, Number(p.copies) || 1), 0);

  const tabs: Array<{ id: StudioTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'design', label: 'Design Label', icon: <Palette size={15} /> },
    { id: 'products', label: 'Products & Import', icon: <PackagePlus size={15} />, badge: products.length },
    { id: 'paper', label: 'Paper & Layout', icon: <SlidersHorizontal size={15} /> },
    { id: 'preview', label: 'Print Preview', icon: <Eye size={15} />, badge: totalCopies },
    { id: 'history', label: 'History & Saved', icon: <History size={15} />, badge: history.length },
  ];

  return (
    <div className="space-y-5 pb-10">
      {/* Module Header */}
      <div className="bg-gradient-to-r from-[#0B2830] via-[#13414E] to-[#1A454D] rounded-3xl p-6 text-white shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#00BCD4] text-white flex items-center justify-center shadow-lg shadow-cyan-500/30 shrink-0">
            <QrCode size={26} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Barcode & QR Label Printer
              </h1>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 inline-flex items-center gap-1">
                {effectiveScope === 'central' ? <Building2 size={10} /> : <Store size={10} />}
                {effectiveScope === 'central' ? 'Central Admin' : effectiveStoreLabel}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-cyan-100/80 mt-0.5">
              Design custom barcode & QR stickers, import Excel/CSV, auto-generate codes, and print on A3, A4, or thermal rolls.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Central Admin optional Store Scope Switcher */}
          {mode === 'central' && stores.length > 0 && (
            <div className="flex items-center gap-2 bg-white/10 border border-white/15 rounded-xl px-3 py-1.5">
              <Store size={14} className="text-[#00BCD4]" />
              <select
                value={selectedStoreId}
                onChange={(e) => setSelectedStoreId(e.target.value)}
                className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer [&>option]:text-slate-900"
              >
                <option value="">Central HQ Scope</option>
                {stores.map((s) => (
                  <option key={s._id} value={s._id}>
                    Store: {s.storeName || s.username}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Clickable Paper Setup Badge */}
          <button
            type="button"
            onClick={() => setShowSetupModal(true)}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            title="Edit paper size, margins & label arrangement anytime"
          >
            <SlidersHorizontal size={14} className="text-[#00BCD4]" />
            <span>
              {config.paperPreset} · {computed.pageWidth}×{computed.pageHeight} mm ({config.orientation === 'landscape' ? 'L' : 'P'}) · {computed.columns}×{computed.rows}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className="px-4 py-2 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-orange-500/30 transition-all cursor-pointer"
          >
            <Printer size={15} />
            Print ({selectedCount > 0 ? totalCopies : 0})
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-1.5 shadow-sm flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-2 transition-all cursor-pointer ${
                active
                  ? 'bg-[#0B2830] text-white shadow-md'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className={active ? 'text-[#00BCD4]' : 'text-slate-400'}>{tab.icon}</span>
              <span>{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-[#00BCD4] text-[#0B2830]' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Tab Body */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 size={30} className="animate-spin text-[#00BCD4]" />
          <p className="text-sm font-semibold">Loading Barcode Printer Studio...</p>
        </div>
      ) : (
        <>
          {activeTab === 'design' && (
            <BarcodeLabelCanvas
              config={config}
              template={activeTemplate}
              templates={templates}
              products={products}
              scope={effectiveScope}
              onChangeTemplate={setActiveTemplate}
              onSelectTemplate={(tpl) => {
                setActiveTemplate(tpl);
                if (tpl._id) persistConfig({ ...config, activeTemplateId: tpl._id }, true);
                toast.success(`Loaded "${tpl.name}"`);
              }}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              saving={savingTemplate}
            />
          )}

          {activeTab === 'products' && (
            <ProductManagerPanel
              config={config}
              products={products}
              onUpdateConfig={handleConfigChange}
              onAddProducts={handleAddProducts}
              onUpdateProduct={handleUpdateProduct}
              onDeleteProducts={handleDeleteProducts}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onGoToPrint={() => setActiveTab('preview')}
              canUndo={productUndoStack.length > 0}
              canRedo={productRedoStack.length > 0}
              onUndo={handleUndoProducts}
              onRedo={handleRedoProducts}
            />
          )}

          {activeTab === 'paper' && (
            <PaperSetupPanel
              config={config}
              onChange={setConfig}
              onSave={() => persistConfig({ ...config, setupCompleted: true }, false)}
              saving={savingConfig}
            />
          )}

          {activeTab === 'preview' && (
            <PrintPreviewPanel
              config={config}
              template={activeTemplate}
              products={products}
              onOpenPaperSetup={() => setShowSetupModal(true)}
              onSaveHistory={handleSaveHistory}
            />
          )}

          {activeTab === 'history' && (
            <HistoryPanel
              config={config}
              history={history}
              savedProducts={products}
              onLoadHistoryBatch={handleLoadHistoryBatch}
              onReprintHistoryBatch={handleReprintHistoryBatch}
              onDeleteHistory={handleDeleteHistory}
              onDeleteProduct={async (id) => handleDeleteProducts([id])}
              onUpdateProduct={handleUpdateProduct}
              onSelectAllSavedForPrint={(items) => {
                const ids = new Set(items.map((i) => i._id || i.localId || i.productCode));
                setProducts((prev) =>
                  prev.map((p) => ({
                    ...p,
                    selected: ids.has(p._id || p.localId || p.productCode),
                  }))
                );
                setActiveTab('preview');
              }}
            />
          )}
        </>
      )}

      {/* First-Time & Editable Paper Setup Modal */}
      <PaperSetupModal
        isOpen={showSetupModal}
        isFirstTime={!config.setupCompleted}
        config={config}
        onChange={setConfig}
        onConfirm={handleConfirmSetup}
        onClose={() => {
          if (!config.setupCompleted) {
            persistConfig({ ...config, setupCompleted: true }, true);
          }
          setShowSetupModal(false);
        }}
        saving={savingConfig}
      />
    </div>
  );
};

export default BarcodePrinterModule;
