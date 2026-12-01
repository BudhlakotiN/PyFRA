import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { Sliders, Play, CheckCircle2, AlertCircle, Info, TrendingUp } from 'lucide-react';
import { FactorialGLMResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageFactorialGLMProps {
  data?: FactorialGLMResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

const isValidNum = (val: number | null | undefined): val is number =>
  val !== null && val !== undefined && typeof val === 'number' && Number.isFinite(val);

const fmtNum = (val: number | null | undefined, digits = 4): string =>
  isValidNum(val) ? val.toFixed(digits) : '-';

const fmtPval = (val: number | null | undefined, expDigits = 3, fixedDigits = 4): string => {
  if (!isValidNum(val)) return '-';
  return val < 0.0001 ? val.toExponential(expDigits) : val.toFixed(fixedDigits);
};

export const PageFactorialGLM: React.FC<PageFactorialGLMProps> = ({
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

  const handleRunGLM = async () => {
    if (!uploadData || !uploadData.raw_data) {
      setError("Please upload a dataset first.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<FactorialGLMResponse>('/api/analysis/factorial-glm', {
        data: uploadData.raw_data,
        density_col: uploadData.detection.density_col || 'density',
        eaten_col: uploadData.detection.eaten_col || 'eaten',
        alive_col: uploadData.detection.alive_col || 'alive',
        class_col: uploadData.detection.class_col || null,
        time_T: 1.0
      });
      onAnalysisUpdated({ factorial_glm: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Factorial GLM.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.factorial_glm;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <Sliders className="w-4 h-4" />
                <span>Factorial Analysis & Interaction Modeling (Feng et al., 2018; Michaelides et al., 2017)</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Multi-Factor Factorial Interaction GLM Analysis
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                Evaluates main effects of prey density and treatment factors (temperature/species) along with their interaction terms to test whether treatments alter density-dependent consumption slopes.
              </p>
            </div>
            <button
              onClick={handleRunGLM}
              disabled={isRunning || !uploadData}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Fitting GLM...' : 'Run Factorial GLM'}</span>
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
            {currentData?.reason || "Upload data and run Factorial GLM."}
          </h3>
        </div>
      </div>
    );
  }

  // Interaction profile curves plot
  const traces: any[] = [];
  if (currentData.plot_data?.interaction_curves) {
    const groupKeys = Object.keys(currentData.plot_data.interaction_curves);
    groupKeys.forEach((grp, idx) => {
      const crv = currentData.plot_data!.interaction_curves[grp];
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      traces.push({
        x: crv.density,
        y: crv.prob_eaten,
        mode: 'lines',
        type: 'scatter',
        name: `Group ${grp} (Predicted Prob)`,
        line: { color, width: 3 }
      });
    });
  }

  // Also overlay raw empirical proportion points if available
  if (analysis?.plot_data?.raw_points) {
    const classes = Object.keys(analysis.plot_data.raw_points);
    classes.forEach((cls, idx) => {
      const raw = analysis.plot_data.raw_points[cls];
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      if (raw) {
        traces.push({
          x: raw.density,
          y: raw.prop_eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed Prop)`,
          marker: { color, size: 7, opacity: 0.6 }
        });
      }
    });
  }

  const r2 = currentData.mcfadden_r2 ?? 0;
  const intTerm = currentData.anova_table?.find(t => t.factor.includes('×') || t.factor.includes('Interaction'));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <Sliders className="w-4 h-4" />
              <span>Factorial Analysis & Interaction Modeling (Feng et al., 2018; Michaelides et al., 2017)</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Multi-Factor Factorial Interaction GLM Analysis
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Fits Binomial Logistic GLM with interaction terms: <code>logit(P) = β₀ + β₁·density + β₂·treatment + β₃·(density × treatment)</code>.
            </p>
          </div>
          <button
            onClick={handleRunGLM}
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
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">McFadden's Pseudo R²</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {fmtNum(r2, 4)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Goodness of fit (1 - Deviance / NullDev)
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Residual Deviance</span>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-500 mt-2 font-mono">
            {fmtNum(currentData.residual_deviance, 2)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Null Deviance: {fmtNum(currentData.null_deviance, 2)}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Akaike Criterion (AIC)</span>
          <div className="text-2xl font-black text-purple-700 dark:text-purple-500 mt-2 font-mono">
            {fmtNum(currentData.aic, 2)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Model complexity penalized deviance
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Interaction Term</span>
          <div className="flex items-center gap-2 mt-2">
            {intTerm?.significant ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-500 shrink-0" />
            ) : (
              <Info className="w-5 h-5 text-amber-800 dark:text-amber-500 shrink-0" />
            )}
            <span className="text-xs font-bold text-[var(--text-main)]">
              {intTerm?.significant ? 'Significant Interaction' : 'Additive Effects Only'}
            </span>
          </div>
          <span className="text-[11px] text-[var(--text-muted)] block mt-1">
            {intTerm?.significant ? 'Slopes diverge by treatment' : 'Parallel consumption slopes'}
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Biological Finding: </strong>
          <span>{currentData.interpretation}</span>
        </div>
      </div>

      {/* Type III ANOVA Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Type III Analysis of Deviance (ANOVA)</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Factor / Effect</th>
                <th className="py-2.5 px-3">Deviance Drop</th>
                <th className="py-2.5 px-3">Degrees of Freedom</th>
                <th className="py-2.5 px-3">P-value (&gt; χ²)</th>
                <th className="py-2.5 px-3">Significance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {currentData.anova_table?.map((row, i) => (
                <tr key={i}>
                  <td className="py-3 px-3 font-semibold text-[var(--text-main)]">{row.factor}</td>
                  <td className="py-3 px-3 font-mono">{fmtNum(row.deviance, 3)}</td>
                  <td className="py-3 px-3 font-mono">{row.df}</td>
                  <td className="py-3 px-3 font-mono font-bold">
                    {fmtPval(row.p_value, 3, 4)}
                  </td>
                  <td className="py-3 px-3">
                    {row.significant ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-500 border border-emerald-500/30">
                        Significant (P &lt; 0.05)
                      </span>
                    ) : !isValidNum(row.p_value) ? (
                      <span className="text-[var(--text-muted)]">-</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-zinc-500/15 text-[var(--text-muted)] border border-zinc-500/30">
                        ns
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Model Coefficients & Odds Ratios */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Model Parameter Estimates & Odds Ratios</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Model Term</th>
                <th className="py-2.5 px-3">Estimate (β)</th>
                <th className="py-2.5 px-3">Std. Error</th>
                <th className="py-2.5 px-3">Wald z</th>
                <th className="py-2.5 px-3">P-value</th>
                <th className="py-2.5 px-3">Odds Ratio (eᵝ)</th>
                <th className="py-2.5 px-3">95% CI of OR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {currentData.coefficients?.map((c, i) => (
                <tr key={i}>
                  <td className="py-2.5 px-3 font-mono font-semibold text-indigo-700 dark:text-indigo-400">{c.term}</td>
                  <td className="py-2.5 px-3 font-mono">{fmtNum(c.estimate, 4)}</td>
                  <td className="py-2.5 px-3 font-mono">{fmtNum(c.std_error, 4)}</td>
                  <td className="py-2.5 px-3 font-mono">{fmtNum(c.z_value, 3)}</td>
                  <td className="py-2.5 px-3 font-mono font-bold">
                    {fmtPval(c.p_value, 2, 4)}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">{fmtNum(c.odds_ratio, 4)}</td>
                  <td className="py-2.5 px-3 font-mono text-[var(--text-muted)]">
                    [{fmtNum(c.or_ci_lower, 3)}, {fmtNum(c.or_ci_upper, 3)}]
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPH: Interaction Profile Curves */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span>Interaction Profile Curves (Predicted Predation Probability across Densities)</span>
          </h3>
          <span className="text-xs text-[var(--text-muted)] font-mono">
            Shows whether treatments alter density-dependent efficiency slopes
          </span>
        </div>
        <div className="w-full">
          <Plot
            data={traces}
            layout={{
              autosize: true,
              height: 460,
              margin: { l: 60, r: 30, t: 30, b: 60 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Initial Prey Density (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Predicted Probability of Consumption P(eaten)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937',
                range: [0, 1.05]
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' },
              hovermode: 'closest'
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

