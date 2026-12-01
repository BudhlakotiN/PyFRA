import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { CheckSquare, Play, CheckCircle2, AlertCircle, Info, BarChart2 } from 'lucide-react';
import { GoodnessOfFitResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageGoodnessOfFitProps {
  data?: GoodnessOfFitResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

export const PageGoodnessOfFit: React.FC<PageGoodnessOfFitProps> = ({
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

  const handleRunGOF = async () => {
    if (!uploadData?.raw_data || !analysis?.table2_parameters) {
      setError("Please run Table 2 Rogers II fitting first.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<GoodnessOfFitResponse>('/api/analysis/goodness-of-fit', {
        data: uploadData.raw_data,
        density_col: uploadData.detection.density_col || 'density',
        eaten_col: uploadData.detection.eaten_col || 'eaten',
        class_col: uploadData.detection.class_col || null,
        table2_params: analysis.table2_parameters,
        time_T: 1.0
      });
      onAnalysisUpdated({ goodness_of_fit: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Goodness-of-Fit test.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.goodness_of_fit;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <CheckSquare className="w-4 h-4" />
                <span>Model Fit Validation (Wang et al., 2019)</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Observed vs. Theoretical Chi-Square (χ²) Goodness-of-Fit Test
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Evaluates whether actual empirical feeding numbers at each prey density level deviate significantly from the theoretical predictions of the fitted Rogers II functional response model.
              </p>
            </div>
            <button
              onClick={handleRunGOF}
              disabled={isRunning || !analysis?.table2_parameters}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Calculating χ²...' : 'Run Goodness-of-Fit'}</span>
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
            Run Rogers II fitting first to compute expected values.
          </h3>
        </div>
      </div>
    );
  }

  // Plot 1: Observed vs Expected Parity Scatter
  const parityTraces: any[] = [];
  const classKeys = Object.keys(currentData.results_by_class || {});
  let maxVal = 10;

  classKeys.forEach((cKey, idx) => {
    const cRes = currentData.results_by_class[cKey];
    const color = CLASS_COLORS[idx % CLASS_COLORS.length];
    const obs = cRes.density_breakdown.map(d => d.mean_observed);
    const exp = cRes.density_breakdown.map(d => d.mean_expected);
    const localMax = Math.max(...obs, ...exp, 0);
    if (localMax > maxVal) maxVal = localMax;

    parityTraces.push({
      x: exp,
      y: obs,
      mode: 'markers',
      type: 'scatter',
      name: `Group ${cKey}`,
      marker: { color, size: 9, line: { color: isLight ? '#0f172a' : '#000000', width: 1.2 } },
      hovertemplate: `<b>${cKey}</b><br>Expected: %{x:.2f}<br>Observed: %{y:.2f}<extra></extra>`
    });
  });

  // 1:1 Parity reference line
  parityTraces.push({
    x: [0, maxVal * 1.1],
    y: [0, maxVal * 1.1],
    mode: 'lines',
    type: 'scatter',
    name: '1:1 Perfect Parity Line',
    line: { color: isLight ? '#94a3b8' : '#6b7280', width: 2, dash: 'dash' }
  });

  // Plot 2: Residuals % by Density
  const residualTraces: any[] = [];
  classKeys.forEach((cKey, idx) => {
    const cRes = currentData.results_by_class[cKey];
    const color = CLASS_COLORS[idx % CLASS_COLORS.length];
    residualTraces.push({
      x: cRes.density_breakdown.map(d => `N₀=${d.density}`),
      y: cRes.density_breakdown.map(d => d.pct_residual),
      type: 'bar',
      name: `Group ${cKey}`,
      marker: { color, opacity: 0.85 }
    });
  });

  const isValid = currentData.is_valid_fit;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <CheckSquare className="w-4 h-4" />
              <span>Model Fit Validation (Wang et al., 2019)</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Observed vs. Theoretical Chi-Square (χ²) Goodness-of-Fit Test
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Formula: <code>χ² = ∑ (N_e,observed - N_e,expected)² / N_e,expected</code>. Validates whether theoretical Rogers Type II equation adequately explains empirical feeding counts.
            </p>
          </div>
          <button
            onClick={handleRunGOF}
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
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Overall χ² Statistic</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {currentData.overall_chi2?.toFixed(3)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Total degrees of freedom: {currentData.overall_df}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Chi-Square P-Value</span>
          <div className={`text-2xl font-black mt-2 font-mono ${isValid ? 'text-emerald-700 dark:text-emerald-500' : 'text-amber-800 dark:text-amber-500'}`}>
            {currentData.overall_p < 0.0001 ? currentData.overall_p.toExponential(3) : currentData.overall_p.toFixed(4)}
          </div>
          <span className="text-[11px] font-semibold">
            {isValid ? 'P > 0.05 (No significant deviation)' : 'P < 0.05 (Deviation detected)'}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Model Validation Status</span>
          <div className="flex items-center gap-2 mt-2">
            {isValid ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            ) : (
              <Info className="w-5 h-5 text-amber-800 dark:text-amber-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {isValid ? 'Theoretical Fit Validated' : 'Significant Residuals'}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            {isValid ? 'Rogers II matches empirical data' : 'Inspect density residuals below'}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Tested Groups</span>
          <div className="text-2xl font-black text-purple-700 dark:text-purple-500 mt-2 font-mono">
            {classKeys.length}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Independently verified treatments
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Statistical Validation: </strong>
          <span>{currentData.interpretation}</span>
        </div>
      </div>

      {/* Summary Table by Group */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Goodness-of-Fit Summary by Treatment Group</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Treatment Group</th>
                <th className="py-2.5 px-3">Chi-Square χ²</th>
                <th className="py-2.5 px-3">df</th>
                <th className="py-2.5 px-3">P-value</th>
                <th className="py-2.5 px-3">Variance Explained (R²)</th>
                <th className="py-2.5 px-3">RMSE</th>
                <th className="py-2.5 px-3">Fit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {classKeys.map((cKey) => {
                const res = currentData.results_by_class[cKey];
                return (
                  <tr key={cKey}>
                    <td className="py-3 px-3 font-bold text-[var(--text-main)]">{cKey}</td>
                    <td className="py-3 px-3 font-mono">{res.chi2_stat.toFixed(3)}</td>
                    <td className="py-3 px-3 font-mono">{res.df}</td>
                    <td className="py-3 px-3 font-mono font-bold">
                      {res.p_value < 0.0001 ? res.p_value.toExponential(2) : res.p_value.toFixed(4)}
                    </td>
                    <td className="py-3 px-3 font-mono font-bold text-indigo-700 dark:text-indigo-400">{(res.r2 * 100).toFixed(1)}%</td>
                    <td className="py-3 px-3 font-mono">{res.rmse.toFixed(3)}</td>
                    <td className="py-3 px-3">
                      {res.is_valid_fit ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-500 border border-emerald-500/30">
                          Valid Model Fit (P &gt; 0.05)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-500 border border-amber-500/30">
                          Significant Dev (P &lt; 0.05)
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPHS: Parity Plot & Residuals Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plot 1: Parity Plot */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Observed vs Expected Parity Plot (1:1 Reference Line)</span>
            </h3>
          </div>
          <Plot
            data={parityTraces}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Rogers Theoretical Expected Consumed (Nₑ,exp)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Empirical Observed Consumed (Nₑ,obs)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>

        {/* Plot 2: Residuals % Bar Chart */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-purple-700 dark:text-purple-400" />
              <span>Percentage Residual (% Dev) Across Density Steps</span>
            </h3>
          </div>
          <Plot
            data={residualTraces}
            layout={{
              autosize: true,
              height: 400,
              barmode: 'group',
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Prey Density Offered (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Residual Dev % ((Obs - Exp) / Exp × 100)' },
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

