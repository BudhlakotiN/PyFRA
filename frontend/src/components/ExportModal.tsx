import React, { useState } from 'react';
import { Download, FileText, FileSpreadsheet, Copy, Check, X } from 'lucide-react';
import axios from 'axios';
import { AnalysisResponse } from '../types';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysis: AnalysisResponse;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, analysis }) => {
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleDownloadDocx = async () => {
    setIsExportingDocx(true);
    try {
      const payload = {
        title: "Functional Response Analysis Report",
        table1: analysis.table1_logistic,
        table2: analysis.table2_parameters,
        table3: analysis.table3_pairwise,
        table4: analysis.table4_models,
        basic_descriptive: analysis.basic_descriptive,
        advanced_diagnostics: analysis.advanced_diagnostics,
        global_f_test: analysis.global_f_test,
        factorial_glm: analysis.factorial_glm,
        thermal_tpc: analysis.thermal_tpc,
        frr_analysis: analysis.frr_analysis,
        goodness_of_fit: analysis.goodness_of_fit
      };

      const response = await axios.post('/api/export/docx', payload, {
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'ResultsFinal_Python.docx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert("Error generating Word document.");
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleDownloadCsv = async () => {
    setIsExportingCsv(true);
    try {
      const payload = {
        title: "Functional Response Tables",
        table1: analysis.table1_logistic,
        table2: analysis.table2_parameters,
        table3: analysis.table3_pairwise,
        table4: analysis.table4_models,
        basic_descriptive: analysis.basic_descriptive,
        advanced_diagnostics: analysis.advanced_diagnostics,
        global_f_test: analysis.global_f_test,
        factorial_glm: analysis.factorial_glm,
        thermal_tpc: analysis.thermal_tpc,
        frr_analysis: analysis.frr_analysis,
        goodness_of_fit: analysis.goodness_of_fit
      };

      const response = await axios.post('/api/export/csv', payload, {
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'FunctionalResponse_Tables.zip');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert("Error generating CSV zip file.");
    } finally {
      setIsExportingCsv(false);
    }
  };

  const fmtNum = (val: number | null | undefined, digits = 4): string => {
    if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
    return val.toFixed(digits);
  };

  const handleCopySummary = () => {
    let summaryText = `# Functional Response Analysis Summary\n\n`;
    summaryText += `## Table 2: Rogers' Type II Parameters\n`;
    analysis.table2_parameters.forEach((t) => {
      summaryText += `- Stage ${t.class}: a = ${fmtNum(t.a_estimate, 4)} [${fmtNum(t.a_ci_lower, 2)}, ${fmtNum(t.a_ci_upper, 2)}], Th = ${fmtNum(t.h_estimate, 4)} [${fmtNum(t.h_ci_lower, 3)}, ${fmtNum(t.h_ci_upper, 3)}], Max Feeding = ${fmtNum(t.max_feeding_rate, 1)}/day\n`;
    });

    if (analysis.table3_pairwise.length > 0) {
      summaryText += `\n## Table 3: Pairwise Differences\n`;
      analysis.table3_pairwise.forEach((p) => {
        summaryText += `- Comparison ${p.comparison}: Da = ${fmtNum(p.Da_estimate, 4)} (p=${fmtNum(p.Da_p, 4)}), DTh = ${fmtNum(p.Dh_estimate, 4)} (p=${fmtNum(p.Dh_p, 4)})\n`;
      });
    }

    navigator.clipboard.writeText(summaryText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-card rounded-2xl max-w-lg w-full border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-main)] p-6 shadow-2xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-[var(--text-main)] flex items-center gap-2 mb-1">
          <Download className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <span>Export Analysis Reports & Tables</span>
        </h3>
        <p className="text-xs text-[var(--text-muted)] mb-6">
          Download formatted publications reports, raw CSV data tables, or copy markdown summaries.
        </p>

        <div className="space-y-3">
          {/* Word Docx */}
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[var(--text-main)]">Microsoft Word Report (.docx)</h4>
                <p className="text-[11px] text-[var(--text-muted)]">Contains Tables 1, 2, 3, 4, formatted matching ResultsFinal.doc</p>
              </div>
            </div>

            <button
              onClick={handleDownloadDocx}
              disabled={isExportingDocx}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-md shadow-indigo-600/20"
            >
              {isExportingDocx ? 'Generating...' : 'Download'}
            </button>
          </div>

          {/* CSV Tables Zip */}
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[var(--text-main)]">Zipped CSV Tables (.zip)</h4>
                <p className="text-[11px] text-[var(--text-muted)]">All 4 generated tables as individual CSV spreadsheets</p>
              </div>
            </div>

            <button
              onClick={handleDownloadCsv}
              disabled={isExportingCsv}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors cursor-pointer disabled:opacity-50 shadow-md shadow-emerald-600/20"
            >
              {isExportingCsv ? 'Zipping...' : 'Download'}
            </button>
          </div>

          {/* Copy Markdown */}
          <div className="p-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-400 border border-purple-500/30 flex items-center justify-center">
                <Copy className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[var(--text-main)]">Markdown Summary</h4>
                <p className="text-[11px] text-[var(--text-muted)]">Copy quick text summary directly to clipboard</p>
              </div>
            </div>

            <button
              onClick={handleCopySummary}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white transition-colors cursor-pointer flex items-center gap-1 shadow-md shadow-purple-600/20"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : null}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[var(--border-color)] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-main)] bg-[var(--bg-subtle)] border border-[var(--border-color)] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
