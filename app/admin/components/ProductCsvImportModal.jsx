"use client";

import React, { useState, useRef } from "react";
import api from "../../lib/api";
import {
  buildSampleProductsCsv,
  downloadCsvFile,
  parseCsvObjects,
  validateProductRowPreview,
  PRODUCT_CSV_HEADERS,
} from "../../lib/csv";
import {
  FiX,
  FiUpload,
  FiFileText,
  FiCheckCircle,
  FiAlertCircle,
  FiAlertTriangle,
  FiDownload,
} from "react-icons/fi";

const triggerProductRevalidation = async () => {
  try {
    await Promise.allSettled([
      fetch("/api/revalidate?tag=products&path=/", { method: "POST" }),
      fetch("/api/revalidate?path=/product", { method: "POST" }),
    ]);
  } catch {
    // Best-effort cache revalidation
  }
};

export default function ProductCsvImportModal({ isOpen, onClose, onImportSuccess }) {
  const [inputMode, setInputMode] = useState("file"); // 'file' | 'paste'
  const [fileName, setFileName] = useState("");
  const [csvText, setCsvText] = useState("");
  const [importMode, setImportMode] = useState("upsert"); // 'upsert' | 'skip' | 'create'
  const [isDragging, setIsDragging] = useState(false);
  const [parsedPreview, setParsedPreview] = useState([]);
  const [parseError, setParseError] = useState("");
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const resetState = () => {
    setFileName("");
    setCsvText("");
    setParsedPreview([]);
    setParseError("");
    setImportResult(null);
  };

  const handleClose = () => {
    if (importing) return;
    resetState();
    onClose();
  };

  const loadCsvContent = (text, sourceName = "") => {
    setCsvText(text);
    setFileName(sourceName);
    setImportResult(null);
    setParseError("");

    if (!text.trim()) {
      setParsedPreview([]);
      return;
    }

    const { headers, rows } = parseCsvObjects(text);
    if (headers.length === 0 || rows.length === 0) {
      setParsedPreview([]);
      setParseError("No data rows detected. Ensure the CSV has a header row and at least one product row.");
      return;
    }

    const validated = rows.map((row, idx) => validateProductRowPreview(row, idx + 2));
    setParsedPreview(validated);
  };

  const handleFileSelected = async (file) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type && !file.type.includes("csv") && !file.type.includes("text")) {
      setParseError("Please select a valid .csv file.");
      return;
    }
    try {
      const content = await file.text();
      loadCsvContent(content, file.name);
    } catch {
      setParseError("Unable to read the selected CSV file.");
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFileSelected(file);
    }
  };

  const handleDownloadTemplate = () => {
    const sample = buildSampleProductsCsv();
    downloadCsvFile(sample, "skinaura-products-template.csv");
  };

  const validRows = parsedPreview.filter((r) => r.valid);
  const invalidRows = parsedPreview.filter((r) => !r.valid);

  const handleImportSubmit = async () => {
    if (validRows.length === 0 || importing) return;
    setImporting(true);
    setParseError("");
    setImportResult(null);

    try {
      const res = await api.post("/products/import/csv", {
        rows: validRows.map((r) => r.raw),
        mode: importMode,
      });

      setImportResult(res.data);
      await triggerProductRevalidation();
      if (typeof onImportSuccess === "function") {
        await onImportSuccess();
      }
    } catch (err) {
      setParseError(
        err.response?.data?.message || err.customMessage || err.message || "CSV import failed."
      );
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-skin-charcoal/65 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full p-6 md:p-8 max-h-[92vh] overflow-y-auto shadow-2xl border border-skin-sand/40 space-y-5">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-skin-sand/30 pb-4">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-[0.2em] text-skin-terracotta">
              Catalog Bulk Upload
            </span>
            <h3 className="text-xl font-serif text-skin-charcoal mt-0.5">
              Import Products from CSV
            </h3>
            <p className="text-[11px] text-skin-charcoal/55 mt-0.5">
              Upload a CSV spreadsheet to bulk-create new products or update existing formulas by slug.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="p-2 text-skin-charcoal/50 hover:text-skin-charcoal rounded-xl transition disabled:opacity-40"
          >
            <FiX size={20} />
          </button>
        </div>

        {/* Top Action Bar: Template + Duplicate Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-skin-cream/25 border border-skin-sand/40 rounded-2xl p-3.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-skin-sand text-xs font-semibold text-skin-charcoal hover:border-skin-terracotta hover:text-skin-terracotta transition shadow-2xs cursor-pointer"
            >
              <FiDownload size={13} />
              <span>Download Sample CSV</span>
            </button>

            <div className="inline-flex rounded-xl bg-skin-sand/30 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setInputMode("file")}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  inputMode === "file"
                    ? "bg-white text-skin-charcoal shadow-2xs"
                    : "text-skin-charcoal/60 hover:text-skin-charcoal"
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setInputMode("paste")}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  inputMode === "paste"
                    ? "bg-white text-skin-charcoal shadow-2xs"
                    : "text-skin-charcoal/60 hover:text-skin-charcoal"
                }`}
              >
                Paste CSV
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-[11px] font-semibold text-skin-charcoal/65 whitespace-nowrap">
              Existing Slug:
            </label>
            <select
              value={importMode}
              onChange={(e) => setImportMode(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-skin-sand rounded-xl focus:outline-none focus:border-skin-terracotta text-skin-charcoal"
            >
              <option value="upsert">Update existing &amp; create new</option>
              <option value="skip">Skip existing &amp; create new only</option>
              <option value="create">Always create as new products</option>
            </select>
          </div>
        </div>

        {/* File Upload OR Paste Area */}
        {inputMode === "file" ? (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition ${
              isDragging
                ? "border-skin-terracotta bg-skin-terracotta/5"
                : "border-skin-sand/70 hover:border-skin-terracotta/50 bg-skin-cream/10"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileSelected(file);
                e.target.value = "";
              }}
            />
            <div className="w-12 h-12 rounded-2xl bg-skin-sand/40 text-skin-terracotta flex items-center justify-center mx-auto mb-3">
              {fileName ? <FiFileText size={22} /> : <FiUpload size={22} />}
            </div>
            {fileName ? (
              <div className="space-y-1">
                <p className="text-xs font-bold text-skin-charcoal">{fileName}</p>
                <p className="text-[11px] text-skin-charcoal/55">
                  Click or drop another .csv file to replace
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="text-xs font-semibold text-skin-charcoal">
                  Drop your <span className="text-skin-terracotta">.csv</span> file here or click to browse
                </p>
                <p className="text-[11px] text-skin-charcoal/50">
                  Required columns: <strong>name</strong>, <strong>category</strong>, <strong>price</strong> (optional: brand, stock, slug, images, etc.)
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <label className="text-[11px] uppercase tracking-wider font-bold text-skin-charcoal/65 block">
              Paste CSV Content (First line must be headers)
            </label>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => loadCsvContent(e.target.value, "Pasted CSV")}
              placeholder="name,brand,category,price,stock,isFeatured,images&#10;Glow Serum,SkinAura,Serum,34.99,50,true,https://images.pexels.com/photos/4041392/pexels-photo-4041392.jpeg"
              className="w-full p-3.5 text-xs font-mono bg-skin-cream/15 border border-skin-sand/60 rounded-2xl focus:outline-none focus:border-skin-terracotta resize-y"
            />
          </div>
        )}

        {/* Supported Columns Cheat Sheet */}
        <details className="text-[11px] text-skin-charcoal/70 bg-skin-cream/15 border border-skin-sand/30 rounded-2xl px-4 py-2.5">
          <summary className="cursor-pointer font-semibold text-skin-charcoal select-none">
            Supported CSV Columns ({PRODUCT_CSV_HEADERS.length} fields — separate multi-values with <code className="px-1 bg-white rounded">|</code>)
          </summary>
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {PRODUCT_CSV_HEADERS.map((col) => {
              const isRequired = ["name", "category", "price"].includes(col);
              return (
                <span
                  key={col}
                  className={`px-2 py-0.5 rounded-lg font-mono text-[10px] ${
                    isRequired
                      ? "bg-skin-terracotta/15 text-skin-terracotta font-bold border border-skin-terracotta/25"
                      : "bg-white text-skin-charcoal/75 border border-skin-sand/50"
                  }`}
                >
                  {col}
                  {isRequired ? "*" : ""}
                </span>
              );
            })}
          </div>
        </details>

        {/* Parse Error Alert */}
        {parseError && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <FiAlertCircle size={15} className="shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {/* Server Import Summary Result */}
        {importResult && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
            <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
              <FiCheckCircle size={16} className="shrink-0" />
              <span>{importResult.message}</span>
            </div>
            {importResult.summary && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2.5 py-0.5 rounded-full bg-white text-emerald-700 font-semibold border border-emerald-200">
                  Created: {importResult.summary.createdCount}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-blue-700 font-semibold border border-blue-200">
                  Updated: {importResult.summary.updatedCount}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-amber-700 font-semibold border border-amber-200">
                  Skipped: {importResult.summary.skippedCount}
                </span>
                {importResult.summary.failedCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white text-red-700 font-semibold border border-red-200">
                    Failed: {importResult.summary.failedCount}
                  </span>
                )}
              </div>
            )}
            {Array.isArray(importResult.errors) && importResult.errors.length > 0 && (
              <ul className="text-[11px] text-red-700 list-disc pl-5 space-y-0.5 pt-1">
                {importResult.errors.slice(0, 8).map((err, i) => (
                  <li key={i}>
                    Row {err.row} ({err.name}): {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Live Row Preview Table */}
        {parsedPreview.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-skin-charcoal">
                Import Preview ({parsedPreview.length} rows)
              </span>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                  Ready: {validRows.length}
                </span>
                {invalidRows.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 font-semibold border border-red-200 flex items-center gap-1">
                    <FiAlertTriangle size={11} />
                    Invalid: {invalidRows.length} (skipped)
                  </span>
                )}
              </div>
            </div>

            <div className="border border-skin-sand/40 rounded-2xl overflow-hidden max-h-60 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-skin-cream/90 backdrop-blur-xs border-b border-skin-sand/40 text-[10px] uppercase tracking-wider text-skin-charcoal/65">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Row</th>
                    <th className="py-2.5 px-3 font-semibold">Product Name</th>
                    <th className="py-2.5 px-3 font-semibold">Brand</th>
                    <th className="py-2.5 px-3 font-semibold">Category</th>
                    <th className="py-2.5 px-3 font-semibold">Price</th>
                    <th className="py-2.5 px-3 font-semibold">Stock</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-skin-sand/20">
                  {parsedPreview.slice(0, 100).map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={row.valid ? "bg-white" : "bg-red-50/40"}
                    >
                      <td className="py-2 px-3 font-mono text-[11px] text-skin-charcoal/55">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2 px-3 font-semibold text-skin-charcoal max-w-[200px] truncate">
                        {row.name}
                      </td>
                      <td className="py-2 px-3 text-skin-charcoal/70">{row.brand}</td>
                      <td className="py-2 px-3 text-skin-charcoal/75">{row.category}</td>
                      <td className="py-2 px-3 font-semibold text-skin-charcoal">
                        {row.price !== null ? row.price.toFixed(2) : "—"}
                      </td>
                      <td className="py-2 px-3 text-skin-charcoal/75">{row.stock}</td>
                      <td className="py-2 px-3 text-right">
                        {row.valid ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                            <FiCheckCircle size={10} />
                            Ready
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-700 text-[10px] font-semibold">
                            <FiAlertCircle size={10} />
                            {row.error}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedPreview.length > 100 && (
                <p className="text-[11px] text-center py-2 bg-skin-cream/20 text-skin-charcoal/60 border-t border-skin-sand/30">
                  Showing first 100 rows of {parsedPreview.length}. All valid rows will be imported.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="flex items-center justify-between gap-3 pt-4 border-t border-skin-sand/30">
          <button
            type="button"
            onClick={resetState}
            disabled={importing || parsedPreview.length === 0}
            className="text-xs font-semibold text-skin-charcoal/55 hover:text-skin-charcoal disabled:opacity-35 transition cursor-pointer"
          >
            Clear Selection
          </button>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              disabled={importing}
              className="px-5 py-2.5 text-xs uppercase font-bold tracking-wider text-skin-charcoal hover:bg-skin-sand/20 rounded-xl transition disabled:opacity-40 cursor-pointer"
            >
              {importResult ? "Done" : "Cancel"}
            </button>
            <button
              type="button"
              onClick={handleImportSubmit}
              disabled={importing || validRows.length === 0}
              className="px-6 py-2.5 text-xs uppercase font-bold tracking-wider text-white bg-skin-charcoal hover:bg-skin-terracotta rounded-xl transition disabled:opacity-40 shadow-sm cursor-pointer"
            >
              {importing
                ? "Importing..."
                : `Import ${validRows.length} Product${validRows.length === 1 ? "" : "s"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
