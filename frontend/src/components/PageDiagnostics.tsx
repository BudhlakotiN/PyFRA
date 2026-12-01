import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { ShieldAlert, Play, CheckCircle2, AlertCircle, Info, Activity, AlertTriangle } from 'lucide-react';
import { AdvancedDiagnosticsResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageDiagnosticsProps {
  data?: AdvancedDiagnosticsResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

export const PageDiagnostics: React.FC<PageDiagnosticsProps> = ({
  data,
  uploadData,
  analysis,
  onAnalysisUpdated,
  theme = 'dark'
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  const handleRunDiagnostics = async () => {
    if (!uploadData?.raw_data) {
      setError("Please upload a dataset first.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<AdvancedDiagnosticsResponse>('/api/analysis/diagnostics', {
        data: uploadData.raw_data,
        density_col: uploadData.detection.density_col || 'density',
        eaten_col: uploadData.detection.eaten_col || 'eaten',
        alive_col: uploadData.detection.alive_col || 'alive',
        class_col: uploadData.detection.class_col || null,
        time_T: 1.0
      });
      onAnalysisUpdated({ advanced_diagnostics: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Advanced Diagnostics.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.advanced_diagnostics;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <ShieldAlert className="w-4 h-4" />
                <span>Model Assumption Diagnostics & Integrity Checks</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Advanced Statistical Descriptive & Diagnostic Analyses
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Evaluates Binomial Overdispersion (<em>φ</em>), Marginal Consumption (<em>ΔN<sub>e</sub> / ΔN<sub>0</sub></em>), Tukey IQR Outlier Audits, and Shapiro-Wilk Normality.
              </p>
            </div>
            <button
              onClick={handleRunDiagnostics}
              disabled={isRunning || !uploadData}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Auditing Data...' : 'Run Diagnostics'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="glass-card rounded-2xl p-4 border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-500 text-xs">
            {error}
          </div>
        )}

        <div className="glass-card rounded-2xl p-8 border border-[var(--border-color)] text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-amber-800 dark:text-amber-500 mx-auto" />
          <h3 className="text-sm font-bold text-[var(--text-main)]">
            Upload dataset to evaluate overdispersion and diagnostic assumptions.
          </h3>
        </div>
      </div>
    );
  }

  // Plot 1: Overdispersion Index (phi) across densities
  const phiTraces: any[] = [];
  const uniqueClasses = Array.from(new Set(currentData.overdispersion_table.map(r => r.class)));

  uniqueClasses.forEach((cls, idx) => {
    const sub = currentData.overdispersion_table.filter(r => r.class === cls);
    const color = CLASS_COLORS[idx % CLASS_COLORS.length];
    phiTraces.push({
      x: sub.map(s => s.density),
      y: sub.map(s => s.dispersion_ratio_phi),
      mode: 'lines+markers',
      type: 'scatter',
      name: `Group ${cls} (φ)`,
      line: { color, width: 2.5 },
      marker: { size: 7 }
    });
  });

  // Reference lines for Overdispersion thresholds
  const maxDens = Math.max(...currentData.overdispersion_table.map(r => r.density), 30);
  phiTraces.push({
    x: [0, maxDens * 1.05],
    y: [1.2, 1.2],
    mode: 'lines',
    type: 'scatter',
    name: 'Overdispersion Threshold (φ = 1.2)',
    line: { color: isLight ? '#dc2626' : '#f87171', width: 2, dash: 'dash' }
  });
  phiTraces.push({
    x: [0, maxDens * 1.05],
    y: [1.0, 1.0],
    mode: 'lines',
    type: 'scatter',
    name: 'Standard Binomial (φ = 1.0)',
    line: { color: isLight ? '#16a34a' : '#4ade80', width: 2, dash: 'dot' }
  });

  // Plot 2: Marginal Consumption Rate of Change
  const marginalTraces: any[] = [];
  uniqueClasses.forEach((cls, idx) => {
    const sub = currentData.marginal_consumption_table.filter(r => r.class === cls);
    const color = CLASS_COLORS[idx % CLASS_COLORS.length];
    marginalTraces.push({
      x: sub.map(s => s.density),
      y: sub.map(s => s.marginal_gain_slope),
      mode: 'lines+markers',
      type: 'scatter',
      name: `Group ${cls} (ΔNe/ΔN0)`,
      line: { color, width: 2.5 },
      marker: { size: 7 }
    });
  });

  const meanPhi = currentData.mean_phi;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <ShieldAlert className="w-4 h-4" />
              <span>Model Assumption Diagnostics & Integrity Checks</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Advanced Statistical Descriptive & Diagnostic Analyses
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Detects binomial overdispersion, marginal consumption saturation points, outlier trials (Tukey 1.5×IQR), and Shapiro-Wilk normality.
            </p>
          </div>
          <button
            onClick={handleRunDiagnostics}
            disabled={isRunning}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
          >
            <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
            <span>{isRunning ? 'Re-running...' : 'Re-run Analysis'}</span>
          </button>
        </div>
      </div>

      {/* Metrics Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Mean Dispersion Ratio (φ)</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {meanPhi.toFixed(2)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            φ = Observed s² / Binomial σ²
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Dispersion Diagnosis</span>
          <div className="flex items-center gap-2 mt-2">
            {meanPhi > 1.2 ? (
              <AlertTriangle className="w-5 h-5 text-amber-800 dark:text-amber-500 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {meanPhi > 1.2 ? 'Overdispersed' : meanPhi < 0.8 ? 'Underdispersed' : 'Standard Binomial'}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            {meanPhi > 1.2 ? 'Consider Quasibinomial GLM' : 'Standard MLE assumptions hold'}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Flagged Outliers</span>
          <div className="text-2xl font-black text-amber-800 dark:text-amber-500 mt-2 font-mono">
            {currentData.outliers_found}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Tukey 1.5×IQR boundary rule
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Data Hygiene Check</span>
          <div className="flex items-center gap-2 mt-2">
            {currentData.boundary_violations.length === 0 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {currentData.boundary_violations.length === 0 ? '100% Valid Data' : `${currentData.boundary_violations.length} Violations`}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            0 ≤ Ne ≤ N0 and Ne + Alive = N0
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Diagnostic Summary: </strong>
          <span>{currentData.dispersion_summary}</span>
        </div>
      </div>

      {/* Marginal Consumption Rate Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Density-Wise Marginal Consumption & Rate-of-Change</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Treatment</th>
                <th className="py-2.5 px-3">Prey Density (N₀)</th>
                <th className="py-2.5 px-3">Mean Eaten</th>
                <th className="py-2.5 px-3">Proportion</th>
                <th className="py-2.5 px-3">Δ Density</th>
                <th className="py-2.5 px-3">Δ Eaten</th>
                <th className="py-2.5 px-3">Marginal Gain (ΔN̄ₑ / ΔN₀)</th>
                <th className="py-2.5 px-3">Relative Drop Rate %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {currentData.marginal_consumption_table.map((row, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{row.class}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">{row.density}</td>
                  <td className="py-2.5 px-3 font-mono">{row.mean_eaten.toFixed(2)}</td>
                  <td className="py-2.5 px-3 font-mono text-emerald-700 dark:text-emerald-400 font-semibold">{(row.proportion_eaten * 100).toFixed(1)}%</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">+{row.delta_density}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">+{row.delta_eaten.toFixed(2)}</td>
                  <td className="py-2.5 px-3 font-mono font-bold text-purple-700 dark:text-purple-400">{row.marginal_gain_slope.toFixed(3)}</td>
                  <td className="py-2.5 px-3 font-mono text-rose-700 dark:text-rose-400">{row.pct_drop_proportion.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Outliers & Integrity Audit */}
      {currentData.outlier_trials.length > 0 && (
        <div className="glass-card rounded-2xl p-5 border border-amber-500/30 space-y-4">
          <h3 className="text-sm font-bold text-amber-800 dark:text-amber-400 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Flagged Outlier Trials (Tukey 1.5×IQR Rule)</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                  <th className="py-2.5 px-3">Dataset Row #</th>
                  <th className="py-2.5 px-3">Group</th>
                  <th className="py-2.5 px-3">Density (N₀)</th>
                  <th className="py-2.5 px-3">Observed Eaten</th>
                  <th className="py-2.5 px-3">Expected IQR Range</th>
                  <th className="py-2.5 px-3">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-color)]">
                {currentData.outlier_trials.map((o, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-3 font-mono font-bold text-amber-800 dark:text-amber-400">Row {o.row_index}</td>
                    <td className="py-2.5 px-3 font-semibold text-[var(--text-main)]">{o.class}</td>
                    <td className="py-2.5 px-3 font-mono">{o.density}</td>
                    <td className="py-2.5 px-3 font-mono font-bold text-rose-700 dark:text-rose-400">{o.eaten}</td>
                    <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">{o.iqr_range}</td>
                    <td className="py-2.5 px-3 text-amber-800 dark:text-amber-400">{o.type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* DEDICATED GRAPHS: Overdispersion & Marginal Gains */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graph 1: Overdispersion (phi) vs Density */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Binomial Dispersion Ratio (φ = s² / σ²_binom)</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              φ &gt; 1.2 = Overdispersed
            </span>
          </div>
          <Plot
            data={phiTraces}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Prey Density Offered (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Dispersion Ratio φ' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>

        {/* Graph 2: Marginal Consumption Rate (Delta Ne / Delta N0) */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Marginal Consumption Gain (ΔN̄ₑ / ΔN₀)</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              Inflection reveals handling bottleneck
            </span>
          </div>
          <Plot
            data={marginalTraces}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Prey Density Offered (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Marginal Slope (ΔN̄ₑ / ΔN₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

