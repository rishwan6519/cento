'use client';
import React, { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Plus,
  Upload,
  FileSpreadsheet,
  Download,
  Wand2,
  Trash2,
  Edit3,
  Check,
  X,
  Search,
  Columns,
  Settings2,
  Printer,
  Copy,
  CheckSquare,
  Square,
} from 'lucide-react';
import {
  BARCODE_FORMATS,
  BarcodeConfigData,
  BarcodeFormat,
  BarcodeProductData,
  CustomColumn,
} from './types';
import {
  downloadSampleTemplate,
  exportProductsFile,
  generateBarcodeCode,
  parseSpreadsheetFile,
  slugifyColumnKey,
} from './utils';

interface ProductManagerPanelProps {
  config: BarcodeConfigData;
  products: BarcodeProductData[];
  onUpdateConfig: (next: BarcodeConfigData, persist?: boolean) => void;
  onAddProducts: (items: BarcodeProductData[], nextSequence?: number) => Promise<void>;
  onUpdateProduct: (item: BarcodeProductData) => Promise<void>;
  onDeleteProducts: (ids: string[]) => Promise<void>;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: (checked: boolean) => void;
  onGoToPrint: () => void;
}

type ImportFieldTarget =
  | 'ignore'
  | 'productName'
  | 'productCode'
  | 'price'
  | 'mrp'
  | 'copies'
  | 'barcodeFormat'
  | `custom:${string}`
  | '__new_custom__';

export const ProductManagerPanel: React.FC<ProductManagerPanelProps> = ({
  config,
  products,
  onUpdateConfig,
  onAddProducts,
  onUpdateProduct,
  onDeleteProducts,
  onToggleSelect,
  onToggleSelectAll,
  onGoToPrint,
}) => {
  // Manual Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [price, setPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [copies, setCopies] = useState('1');
  const [format, setFormat] = useState<BarcodeFormat>(config.codeGen.format || 'CODE128');
  const [customValues, setCustomValues] = useState<Record<string, string>>({});
  const [savingProduct, setSavingProduct] = useState(false);

  // Code Generator Config Toggle
  const [showCodeGenSettings, setShowCodeGenSettings] = useState(false);

  // Custom Column Manager State
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<CustomColumn['type']>('text');
  const [newColDefault, setNewColDefault] = useState('');

  // Search & Inline Edit
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<BarcodeProductData | null>(null);

  // Excel / CSV Import Modal State
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importModal, setImportModal] = useState<{
    fileName: string;
    fileType: 'excel' | 'csv';
    headers: string[];
    rows: Record<string, any>[];
    mapping: Record<string, ImportFieldTarget>;
    autoGenerateMissing: boolean;
  } | null>(null);
  const [importing, setImporting] = useState(false);

  const handleAutoGenerateCode = () => {
    const res = generateBarcodeCode(config.codeGen);
    setCode(res.code);
    onUpdateConfig({ ...config, codeGen: { ...config.codeGen, nextSequence: res.nextSequence } }, true);
    toast.success(`Generated code: ${res.code}`);
  };

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Please enter Product Name');
      return;
    }

    let finalCode = code.trim();
    let nextSeq: number | undefined;
    if (!finalCode) {
      const gen = generateBarcodeCode(config.codeGen);
      finalCode = gen.code;
      nextSeq = gen.nextSequence;
      onUpdateConfig({ ...config, codeGen: { ...config.codeGen, nextSequence: nextSeq } }, false);
    }

    setSavingProduct(true);
    try {
      const item: BarcodeProductData = {
        productName: name.trim(),
        productCode: finalCode,
        price: Number(price) || 0,
        mrp: mrp !== '' ? Number(mrp) : undefined,
        currency: config.currencySymbol || '₹',
        copies: Math.max(1, Number(copies) || 1),
        barcodeFormat: format,
        customFields: { ...customValues },
        source: 'manual',
        selected: true,
      };
      await onAddProducts([item], nextSeq);
      setName('');
      setCode('');
      setPrice('');
      setMrp('');
      setCopies('1');
      setCustomValues({});
    } finally {
      setSavingProduct(false);
    }
  };

  const handleAddColumn = () => {
    const trimmed = newColLabel.trim();
    if (!trimmed) {
      toast.error('Enter a column name');
      return;
    }
    const key = slugifyColumnKey(trimmed);
    if (!key || config.customColumns.some((c) => c.key === key)) {
      toast.error('Column already exists');
      return;
    }
    const nextCols: CustomColumn[] = [
      ...config.customColumns,
      { key, label: trimmed, type: newColType, defaultValue: newColDefault.trim() },
    ];
    onUpdateConfig({ ...config, customColumns: nextCols }, true);
    setNewColLabel('');
    setNewColDefault('');
    toast.success(`Added column "${trimmed}"`);
  };

  const handleRemoveColumn = (key: string) => {
    const nextCols = config.customColumns.filter((c) => c.key !== key);
    onUpdateConfig({ ...config, customColumns: nextCols }, true);
    toast.success('Column removed');
  };

  // Spreadsheet Import Trigger
  const handleFileSelected = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.headers.length === 0 || parsed.rows.length === 0) {
        toast.error('No rows found in the uploaded file');
        return;
      }

      // Smart auto-mapping
      const mapping: Record<string, ImportFieldTarget> = {};
      for (const h of parsed.headers) {
        const lower = h.toLowerCase().trim();
        if (lower.includes('product name') || lower === 'name' || lower === 'item' || lower === 'title') {
          mapping[h] = 'productName';
        } else if (
          lower.includes('code') ||
          lower.includes('barcode') ||
          lower.includes('sku') ||
          lower.includes('ean') ||
          lower.includes('upc')
        ) {
          mapping[h] = 'productCode';
        } else if (lower === 'mrp' || lower.includes('original price') || lower.includes('max retail')) {
          mapping[h] = 'mrp';
        } else if (lower.includes('price') || lower.includes('rate') || lower.includes('cost')) {
          mapping[h] = 'price';
        } else if (lower.includes('cop') || lower.includes('qty') || lower.includes('quantity') || lower.includes('count')) {
          mapping[h] = 'copies';
        } else if (lower.includes('format') || lower.includes('symbology')) {
          mapping[h] = 'barcodeFormat';
        } else {
          const matchCustom = config.customColumns.find(
            (c) => c.label.toLowerCase() === lower || c.key.toLowerCase() === lower
          );
          mapping[h] = matchCustom ? `custom:${matchCustom.key}` : '__new_custom__';
        }
      }

      setImportModal({
        fileName: file.name,
        fileType: parsed.fileType,
        headers: parsed.headers,
        rows: parsed.rows,
        mapping,
        autoGenerateMissing: true,
      });
    } catch (err: any) {
      console.error(err);
      toast.error('Failed to read file. Please upload a valid .xlsx, .xls, or .csv file.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importModal) return;
    setImporting(true);
    try {
      // Create any new custom columns requested in mapping
      const nextColumns = [...config.customColumns];
      const headerToCustomKey: Record<string, string> = {};

      for (const h of importModal.headers) {
        const target = importModal.mapping[h];
        if (target === '__new_custom__') {
          const key = slugifyColumnKey(h);
          if (key && !nextColumns.some((c) => c.key === key)) {
            nextColumns.push({ key, label: h.trim(), type: 'text', defaultValue: '' });
          }
          headerToCustomKey[h] = key;
        } else if (target.startsWith('custom:')) {
          headerToCustomKey[h] = target.replace('custom:', '');
        }
      }

      if (nextColumns.length !== config.customColumns.length) {
        onUpdateConfig({ ...config, customColumns: nextColumns }, true);
      }

      let seq = config.codeGen.nextSequence || 1001;
      const itemsToAdd: BarcodeProductData[] = [];

      for (const row of importModal.rows) {
        let productName = '';
        let productCode = '';
        let rowPrice = 0;
        let rowMrp: number | undefined;
        let rowCopies = 1;
        let rowFormat: BarcodeFormat | undefined;
        const customFields: Record<string, string> = {};

        for (const h of importModal.headers) {
          const target = importModal.mapping[h];
          const val = row[h];
          if (val === undefined || val === null || target === 'ignore') continue;
          const strVal = String(val).trim();

          if (target === 'productName') productName = strVal;
          else if (target === 'productCode') productCode = strVal;
          else if (target === 'price') rowPrice = Number(String(val).replace(/[^0-9.-]/g, '')) || 0;
          else if (target === 'mrp') {
            const cleaned = String(val).replace(/[^0-9.-]/g, '');
            if (cleaned) rowMrp = Number(cleaned);
          } else if (target === 'copies') {
            rowCopies = Math.max(1, Math.round(Number(val) || 1));
          } else if (target === 'barcodeFormat' && strVal) {
            rowFormat = strVal.toUpperCase() as BarcodeFormat;
          } else if (headerToCustomKey[h]) {
            customFields[headerToCustomKey[h]] = strVal;
          }
        }

        if (!productName) continue;
        if (!productCode && importModal.autoGenerateMissing) {
          const gen = generateBarcodeCode(config.codeGen, seq);
          productCode = gen.code;
          seq = gen.nextSequence;
        }
        if (!productCode) continue;

        itemsToAdd.push({
          productName,
          productCode,
          price: rowPrice,
          mrp: rowMrp,
          currency: config.currencySymbol || '₹',
          copies: rowCopies,
          barcodeFormat: rowFormat,
          customFields,
          source: importModal.fileType,
          selected: true,
        });
      }

      if (itemsToAdd.length === 0) {
        toast.error('No valid products found. Check your column mapping.');
        return;
      }

      await onAddProducts(itemsToAdd, seq);
      setImportModal(null);
      toast.success(`Imported ${itemsToAdd.length} product(s) from ${importModal.fileName}`);
    } finally {
      setImporting(false);
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    if (p.productName.toLowerCase().includes(q) || p.productCode.toLowerCase().includes(q)) {
      return true;
    }
    return Object.values(p.customFields || {}).some((v) => String(v).toLowerCase().includes(q));
  });

  const selectedCount = products.filter((p) => p.selected !== false).length;
  const totalCopiesSelected = products
    .filter((p) => p.selected !== false)
    .reduce((sum, p) => sum + Math.max(1, Number(p.copies) || 1), 0);
  const allChecked = products.length > 0 && selectedCount === products.length;

  const getProductKey = (p: BarcodeProductData) => p._id || p.localId || p.productCode;

  return (
    <div className="space-y-5">
      {/* Top Split: Manual Entry & Excel/CSV Upload */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-5">
        {/* Manual Entry Form */}
        <form
          onSubmit={handleAddManual}
          className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Add Product Manually</h3>
              <p className="text-xs text-slate-500">
                Leave code empty or click <strong>Auto-Generate</strong> to create a unique barcode SKU
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCodeGenSettings(!showCodeGenSettings)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-cyan-50 text-[11px] font-bold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
              >
                <Settings2 size={12} /> Code Rules
              </button>
              <button
                type="button"
                onClick={() => setShowColumnManager(!showColumnManager)}
                className="px-2.5 py-1.5 rounded-lg border border-cyan-200 bg-cyan-50 hover:bg-cyan-100 text-[11px] font-bold text-[#0B2830] inline-flex items-center gap-1 cursor-pointer"
              >
                <Columns size={12} /> Custom Columns ({config.customColumns.length})
              </button>
            </div>
          </div>

          {/* Code Auto-Generator Settings Bar */}
          {showCodeGenSettings && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Format</label>
                <select
                  value={config.codeGen.format}
                  onChange={(e) => {
                    const fmt = e.target.value as BarcodeFormat;
                    setFormat(fmt);
                    onUpdateConfig({ ...config, codeGen: { ...config.codeGen, format: fmt } }, true);
                  }}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                >
                  {BARCODE_FORMATS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Prefix</label>
                <input
                  type="text"
                  value={config.codeGen.prefix}
                  onChange={(e) =>
                    onUpdateConfig(
                      { ...config, codeGen: { ...config.codeGen, prefix: e.target.value } },
                      true
                    )
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Mode</label>
                <select
                  value={config.codeGen.mode}
                  onChange={(e) =>
                    onUpdateConfig(
                      {
                        ...config,
                        codeGen: { ...config.codeGen, mode: e.target.value as 'sequential' | 'random' },
                      },
                      true
                    )
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="sequential">Sequential</option>
                  <option value="random">Random</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Digits</label>
                <input
                  type="number"
                  min={4}
                  max={12}
                  value={config.codeGen.digits}
                  onChange={(e) =>
                    onUpdateConfig(
                      { ...config, codeGen: { ...config.codeGen, digits: Number(e.target.value) || 6 } },
                      true
                    )
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-1">Next #</label>
                <input
                  type="number"
                  min={1}
                  value={config.codeGen.nextSequence}
                  onChange={(e) =>
                    onUpdateConfig(
                      { ...config, codeGen: { ...config.codeGen, nextSequence: Math.max(1, Number(e.target.value) || 1) } },
                      true
                    )
                  }
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold"
                />
              </div>
            </div>
          )}

          {/* Dynamic Custom Column Manager */}
          {showColumnManager && (
            <div className="p-3.5 rounded-xl bg-cyan-50/50 border border-cyan-100 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newColLabel}
                  onChange={(e) => setNewColLabel(e.target.value)}
                  placeholder="New column name (e.g. Size, Batch, GST, Expiry)"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium"
                />
                <select
                  value={newColType}
                  onChange={(e) => setNewColType(e.target.value as CustomColumn['type'])}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="currency">Currency</option>
                  <option value="date">Date</option>
                </select>
                <input
                  type="text"
                  value={newColDefault}
                  onChange={(e) => setNewColDefault(e.target.value)}
                  placeholder="Default (optional)"
                  className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddColumn}
                  className="px-3 py-1.5 rounded-lg bg-[#0B2830] text-white text-xs font-bold hover:bg-[#154552] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus size={12} /> Add Column
                </button>
              </div>
              {config.customColumns.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {config.customColumns.map((col) => (
                    <span
                      key={col.key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-cyan-200 text-[11px] font-bold text-[#0B2830]"
                    >
                      {col.label}
                      <span className="text-[9px] font-normal text-slate-400">({col.type})</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveColumn(col.key)}
                        className="text-red-400 hover:text-red-600 cursor-pointer"
                      >
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Core Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Organic Green Tea 250g"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Product Code / Barcode
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Auto if empty"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:border-[#00BCD4]"
                />
                <button
                  type="button"
                  onClick={handleAutoGenerateCode}
                  className="px-3 py-2 rounded-xl bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 text-[#0B2830] text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                  title="Auto-generate unique barcode"
                >
                  <Wand2 size={14} className="text-[#00BCD4]" />
                  Auto
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Price ({config.currencySymbol})
              </label>
              <input
                type="number"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                MRP (optional)
              </label>
              <input
                type="number"
                step="0.01"
                value={mrp}
                onChange={(e) => setMrp(e.target.value)}
                placeholder="Strike price"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Label Copies
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={copies}
                onChange={(e) => setCopies(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Barcode Type
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as BarcodeFormat)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
              >
                {BARCODE_FORMATS.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dynamic Custom Fields Inputs */}
          {config.customColumns.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
              {config.customColumns.map((col) => (
                <div key={col.key}>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {col.label}
                  </label>
                  <input
                    type={col.type === 'number' || col.type === 'currency' ? 'number' : col.type === 'date' ? 'date' : 'text'}
                    value={customValues[col.key] ?? col.defaultValue ?? ''}
                    onChange={(e) =>
                      setCustomValues((prev) => ({ ...prev, [col.key]: e.target.value }))
                    }
                    placeholder={`Enter ${col.label.toLowerCase()}`}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="submit"
              disabled={savingProduct}
              className="px-5 py-2.5 rounded-xl bg-[#0B2830] hover:bg-[#13414E] text-white text-sm font-bold inline-flex items-center gap-2 shadow-md disabled:opacity-60 cursor-pointer"
            >
              <Plus size={16} className="text-[#00BCD4]" />
              {savingProduct ? 'Saving...' : 'Add & Save Product'}
            </button>
          </div>
        </form>

        {/* Excel / CSV Bulk Upload Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <FileSpreadsheet size={18} />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Import Excel / CSV</h3>
            </div>
            <p className="text-xs text-slate-500">
              Upload `.xlsx`, `.xls`, or `.csv` files. Extra columns can be mapped as custom fields automatically!
            </p>
          </div>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFileSelected(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-cyan-200 hover:border-[#00BCD4] bg-cyan-50/30 hover:bg-cyan-50/70 rounded-2xl p-5 text-center cursor-pointer transition-all"
          >
            <Upload size={26} className="mx-auto text-[#00BCD4] mb-2" />
            <p className="text-xs font-bold text-[#0B2830]">Click or drag Excel / CSV here</p>
            <p className="text-[10px] text-slate-500 mt-1">Supports .xlsx, .xls, .csv</p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => downloadSampleTemplate(config.customColumns, 'xlsx')}
              className="py-2 px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download size={12} /> Sample Excel
            </button>
            <button
              type="button"
              onClick={() => downloadSampleTemplate(config.customColumns, 'csv')}
              className="py-2 px-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-cyan-50 hover:border-cyan-200 text-[11px] font-bold text-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download size={12} /> Sample CSV
            </button>
          </div>
        </div>
      </div>

      {/* Product List & Print Queue Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products, SKU, custom fields..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium w-64 focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40 focus:bg-white"
              />
            </div>
            <span className="text-xs font-semibold text-slate-500">
              {selectedCount} selected · <strong className="text-[#0B2830]">{totalCopiesSelected} labels</strong> ready
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  const ids = products
                    .filter((p) => p.selected !== false)
                    .map((p) => getProductKey(p));
                  onDeleteProducts(ids);
                }}
                className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Trash2 size={13} /> Delete Selected
              </button>
            )}
            <button
              type="button"
              onClick={() => exportProductsFile(products, config.customColumns, 'xlsx')}
              disabled={products.length === 0}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            >
              <Download size={13} /> Export
            </button>
            <button
              type="button"
              onClick={onGoToPrint}
              disabled={selectedCount === 0}
              className="px-4 py-1.5 rounded-lg bg-[#FF5722] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-40 cursor-pointer"
            >
              <Printer size={13} /> Preview & Print ({totalCopiesSelected})
            </button>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <FileSpreadsheet size={34} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-semibold text-slate-600">No products added yet</p>
            <p className="text-xs mt-1">Use the form above or upload an Excel/CSV file to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-bold">
                <tr>
                  <th className="py-3 px-3 w-10">
                    <button
                      type="button"
                      onClick={() => onToggleSelectAll(!allChecked)}
                      className="text-slate-600 hover:text-[#0B2830] cursor-pointer"
                    >
                      {allChecked ? <CheckSquare size={15} className="text-[#00BCD4]" /> : <Square size={15} />}
                    </button>
                  </th>
                  <th className="py-3 px-3">Product Name</th>
                  <th className="py-3 px-3">Code / Barcode</th>
                  <th className="py-3 px-3">Price</th>
                  <th className="py-3 px-3">MRP</th>
                  {config.customColumns.map((col) => (
                    <th key={col.key} className="py-3 px-3 whitespace-nowrap">
                      {col.label}
                    </th>
                  ))}
                  <th className="py-3 px-3 w-24">Copies</th>
                  <th className="py-3 px-3">Source</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.map((p) => {
                  const key = getProductKey(p);
                  const isEditing = editingId === key && editDraft;
                  const isSelected = p.selected !== false;

                  return (
                    <tr
                      key={key}
                      className={`hover:bg-cyan-50/30 transition-colors ${
                        isSelected ? 'bg-white' : 'bg-slate-50/40 opacity-75'
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => onToggleSelect(key)}
                          className="cursor-pointer"
                        >
                          {isSelected ? (
                            <CheckSquare size={15} className="text-[#00BCD4]" />
                          ) : (
                            <Square size={15} className="text-slate-400" />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.productName}
                            onChange={(e) => setEditDraft({ ...editDraft, productName: e.target.value })}
                            className="px-2 py-1 rounded border border-[#00BCD4] text-xs w-40"
                          />
                        ) : (
                          p.productName
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0B2830]">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editDraft.productCode}
                            onChange={(e) => setEditDraft({ ...editDraft, productCode: e.target.value })}
                            className="px-2 py-1 rounded border border-[#00BCD4] text-xs w-32 font-mono"
                          />
                        ) : (
                          <span>{p.productCode}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-slate-800 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editDraft.price}
                            onChange={(e) => setEditDraft({ ...editDraft, price: Number(e.target.value) || 0 })}
                            className="px-2 py-1 rounded border border-[#00BCD4] text-xs w-20"
                          />
                        ) : (
                          `${p.currency || config.currencySymbol}${Number(p.price || 0).toFixed(2).replace(/\.00$/, '')}`
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editDraft.mrp ?? ''}
                            onChange={(e) =>
                              setEditDraft({
                                ...editDraft,
                                mrp: e.target.value === '' ? undefined : Number(e.target.value),
                              })
                            }
                            className="px-2 py-1 rounded border border-[#00BCD4] text-xs w-20"
                          />
                        ) : p.mrp !== undefined && p.mrp !== null ? (
                          `${p.currency || config.currencySymbol}${Number(p.mrp).toFixed(2).replace(/\.00$/, '')}`
                        ) : (
                          '-'
                        )}
                      </td>
                      {config.customColumns.map((col) => (
                        <td key={col.key} className="py-2.5 px-3 text-slate-600">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editDraft.customFields?.[col.key] || ''}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  customFields: {
                                    ...editDraft.customFields,
                                    [col.key]: e.target.value,
                                  },
                                })
                              }
                              className="px-2 py-1 rounded border border-[#00BCD4] text-xs w-24"
                            />
                          ) : (
                            p.customFields?.[col.key] || '-'
                          )}
                        </td>
                      ))}
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={1}
                          max={1000}
                          value={p.copies}
                          onChange={(e) =>
                            onUpdateProduct({
                              ...p,
                              copies: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-16 px-2 py-1 rounded-lg border border-slate-200 text-xs font-bold text-center focus:outline-none focus:ring-2 focus:ring-[#00BCD4]/40"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                            p.source === 'excel'
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.source === 'csv'
                              ? 'bg-cyan-50 text-cyan-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {p.source}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await onUpdateProduct(editDraft);
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(null);
                                setEditDraft(null);
                              }}
                              className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(key);
                                setEditDraft({ ...p, customFields: { ...p.customFields } });
                              }}
                              title="Edit"
                              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-[#0B2830] cursor-pointer"
                            >
                              <Edit3 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const gen = generateBarcodeCode(config.codeGen);
                                onAddProducts(
                                  [
                                    {
                                      ...p,
                                      _id: undefined,
                                      localId: undefined,
                                      productName: `${p.productName} (Copy)`,
                                      productCode: gen.code,
                                      selected: true,
                                    },
                                  ],
                                  gen.nextSequence
                                );
                              }}
                              title="Duplicate with new code"
                              className="p-1.5 rounded-lg hover:bg-cyan-50 text-slate-500 hover:text-[#00BCD4] cursor-pointer"
                            >
                              <Copy size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProducts([key])}
                              title="Delete"
                              className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Column Mapping Modal for Excel / CSV Import */}
      {importModal && (
        <div className="fixed inset-0 z-[999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden border border-slate-200">
            <div className="bg-[#0B2830] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">Map Columns — {importModal.fileName}</h3>
                <p className="text-xs text-cyan-100/80">
                  Found {importModal.rows.length} row(s) and {importModal.headers.length} column(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModal(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-white/80 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {importModal.headers.map((header) => (
                  <div
                    key={header}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{header}</p>
                      <p className="text-[10px] text-slate-500 truncate">
                        Sample: {String(importModal.rows[0]?.[header] ?? '-')}
                      </p>
                    </div>
                    <select
                      value={importModal.mapping[header]}
                      onChange={(e) =>
                        setImportModal({
                          ...importModal,
                          mapping: {
                            ...importModal.mapping,
                            [header]: e.target.value as ImportFieldTarget,
                          },
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold shrink-0"
                    >
                      <option value="productName">Product Name</option>
                      <option value="productCode">Product Code</option>
                      <option value="price">Price</option>
                      <option value="mrp">MRP</option>
                      <option value="copies">Copies / Qty</option>
                      <option value="barcodeFormat">Barcode Format</option>
                      {config.customColumns.map((c) => (
                        <option key={c.key} value={`custom:${c.key}`}>
                          Custom: {c.label}
                        </option>
                      ))}
                      <option value="__new_custom__">+ Add as New Column</option>
                      <option value="ignore">Ignore Column</option>
                    </select>
                  </div>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={importModal.autoGenerateMissing}
                  onChange={(e) =>
                    setImportModal({ ...importModal, autoGenerateMissing: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#00BCD4]"
                />
                Auto-generate barcode/product code for rows missing a code
              </label>
            </div>

            <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setImportModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="px-5 py-2 rounded-xl bg-[#FF5722] hover:bg-[#EA580C] text-white text-xs font-bold shadow-md disabled:opacity-60 cursor-pointer"
              >
                {importing ? 'Importing...' : `Import ${importModal.rows.length} Products`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
