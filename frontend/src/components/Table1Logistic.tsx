import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import { Activity, LineChart } from 'lucide-react';
import { Table1Item, PlotData } from '../types';

interface Table1LogisticProps {
  data: Table1Item[];
  plotData?: PlotData;
  classes?: string[];
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

const fmtNum = (val: number | null | undefined, digits = 4): string => {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return val.toFixed(digits);
};

const formatP = (p: number | null | undefined) => {
  if (p === null || p === undefined || !Number.isFinite(p)) {
    return { text: 'N/A', star: '', color: 'text-[var(--text-muted)] font-normal' };
  }
  if (p < 0.001) return { text: `${p.toExponential(2)}`, star: '***', color: 'text-emerald-700 dark:text-emerald-400 font-bold' };
  if (p < 0.01) return { text: p.toFixed(4), star: '**', color: 'text-emerald-700 dark:text-emerald-300 font-bold' };
  if (p < 0.05) return { text: p.toFixed(4), star: '*', color: 'text-teal-700 dark:text-teal-300 font-semibold' };
  return { text: p.toFixed(4), star: 'ns', color: 'text-[var(--text-muted)] font-normal' };
};

export const Table1Logistic: React.FC<Table1LogisticProps> = ({
  data,
  plotData,
  classes = [],
  theme = 'dark'
}) => {
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  const filteredData = selectedGroup === 'ALL' ? data : data.filter((d) => d.class === selectedGroup);
  const visibleClasses = selectedGroup === 'ALL' ? classes : classes.filter((c) => c === selectedGroup);

  // Build Proportion Plot Traces for both Linear & Polynomial Logistic GLMs
  const propTraces: any[] = [];
  if (plotData && visibleClasses.length > 0) {
    visibleClasses.forEach((cls) => {
      const idx = Math.max(0, classes.indexOf(cls));
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      const raw = plotData.raw_points[cls];
      if (raw) {
        propTraces.push({
          x: raw.density,
          y: raw.prop_eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed)`,
          marker: {
            color: color,
            size: 8,
            opacity: 0.8,
            line: { color: isLight ? '#0f172a' : '#000', width: 1.2 }
          },
          hovertemplate: `<b>${cls}</b><br>Density: %{x}<br>Proportion: %{y:.3f} (%{y*100:.1f}%)<extra></extra>`
        });
      }

      const trend = plotData.logistic_trends[cls];
      if (trend) {
        propTraces.push({
          x: trend.x,
          y: trend.y_prop,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Linear GLM)`,
          line: { color: color, width: 2.8, dash: 'solid' },
          hovertemplate: `<b>${cls} Linear GLM</b><br>Density: %{x:.1f}<br>Predicted Prop: %{y:.3f}<extra></extra>`
        });

        if (trend.y_prop_poly && trend.y_prop_poly.length === trend.x.length) {
          propTraces.push({
            x: trend.x,
            y: trend.y_prop_poly,
            mode: 'lines',
            type: 'scatter',
            name: `${cls} (Polynomial GLM)`,
            line: { color: color, width: 2.5, dash: 'dash' },
            hovertemplate: `<b>${cls} Polynomial GLM</b><br>Density: %{x:.1f}<br>Predicted Prop: %{y:.3f}<extra></extra>`
          });
        }
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />
              <span>Table 1: Logistic Regression Models (All Groups & Models)</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
              Displays both <code className="text-indigo-700 dark:text-indigo-300 font-semibold">Linear GLM: logit(p) = β₀ + β₁·N₀</code> and{' '}
              <code className="text-purple-700 dark:text-purple-300 font-semibold">Polynomial GLM: logit(p) = β₀ + β₁·N₀ + β₂·N₀²</code> for every group so you can inspect all coefficients and P-values directly.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] px-3 py-1.5 rounded-xl border border-[var(--border-color)]">
            <span>McFadden R² = 1 - (Deviance / Null Deviance)</span>
          </div>
        </div>

        {classes.length > 1 && (
          <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[var(--text-muted)]">Group Filter:</span>
            <button
              onClick={() => setSelectedGroup('ALL')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedGroup === 'ALL'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              All Groups ({classes.length})
            </button>
            {classes.map((c) => (
              <button
                key={c}
                onClick={() => setSelectedGroup(c)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedGroup === c
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Group Cards showing BOTH Linear & Polynomial GLM results per group */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredData.map((item) => {
          const pLin = formatP(item.linear_p);
          const pPoly1 = formatP(item.poly_linear_p);
          const pPoly2 = formatP(item.poly_quad_p);
          return (
            <div key={item.class} className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Stage / Group: <span className="text-[var(--text-main)] text-sm font-extrabold">{item.class}</span>
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--bg-subtle)] text-[var(--text-muted)] border border-[var(--border-color)]">
                  2 Models Fitted
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Model 1: Linear Logistic GLM */}
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-1.5 font-mono text-xs">
                  <div className="text-[11px] font-sans font-bold text-indigo-700 dark:text-indigo-300 mb-1">
                    Linear GLM (β₀ + β₁·N₀)
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Constant (β₀):</span>
                    <span className="font-semibold text-[var(--text-main)]">{fmtNum(item.constant_estimate, 4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Linear (β₁):</span>
                    <span className="font-bold text-[var(--text-main)]">{fmtNum(item.linear_estimate, 4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">P (β₁):</span>
                    <span className={pLin.color}>
                      {pLin.text} {pLin.star && `(${pLin.star})`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">McFadden R²:</span>
                    <span className="text-indigo-700 dark:text-indigo-300 font-semibold">{fmtNum(item.mcfadden_r2, 4)}</span>
                  </div>
                </div>

                {/* Model 2: Polynomial Logistic GLM */}
                <div className="p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-1.5 font-mono text-xs">
                  <div className="text-[11px] font-sans font-bold text-purple-700 dark:text-purple-300 mb-1">
                    Polynomial GLM (β₀ + β₁·N₀ + β₂·N₀²)
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Linear (β₁):</span>
                    <span className="font-bold text-[var(--text-main)]">{fmtNum(item.poly_linear_estimate, 4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">P (β₁):</span>
                    <span className={pPoly1.color}>
                      {pPoly1.text} {pPoly1.star && `(${pPoly1.star})`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Quadratic (β₂):</span>
                    <span className="font-bold text-[var(--text-main)]">{fmtNum(item.poly_quad_estimate, 4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">P (β₂):</span>
                    <span className={pPoly2.color}>
                      {pPoly2.text} {pPoly2.star && `(${pPoly2.star})`}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">McFadden R²:</span>
                    <span className="text-purple-600 dark:text-purple-300 font-semibold">{fmtNum(item.poly_mcfadden_r2, 4)}</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Table: All Models (Linear + Polynomial) per Group */}
      <div className="glass-card rounded-2xl border border-[var(--border-color)] p-5 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--text-main)]">
            <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] uppercase tracking-wider text-[11px] font-bold border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3">Stage/Group</th>
                <th className="px-4 py-3">Logistic Model</th>
                <th className="px-4 py-3">Coefficient</th>
                <th className="px-4 py-3 text-right">Estimate</th>
                <th className="px-4 py-3 text-right">Std. Error</th>
                <th className="px-4 py-3 text-right">z value</th>
                <th className="px-4 py-3 text-right">P-value</th>
                <th className="px-4 py-3 text-right">McFadden R²</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredData.map((item, idx) => {
                const pConst = formatP(item.constant_p);
                const pLin = formatP(item.linear_p);
                const pPolyConst = formatP(item.poly_constant_p);
                const pPolyLin = formatP(item.poly_linear_p);
                const pPolyQuad = formatP(item.poly_quad_p);

                return (
                  <React.Fragment key={idx}>
                    {/* Linear Model: Constant */}
                    <tr className="hover:bg-[var(--table-row-hover)] transition-colors">
                      <td rowSpan={5} className="px-4 py-3 font-extrabold text-[var(--text-main)] align-top border-r border-[var(--border-color)] bg-[var(--bg-subtle)]">
                        {item.class}
                      </td>
                      <td rowSpan={2} className="px-4 py-3 align-top border-r border-[var(--border-color)] font-semibold text-indigo-600 dark:text-indigo-300">
                        Linear GLM
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--text-muted)]">Constant (β₀)</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">{fmtNum(item.constant_estimate, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.constant_se, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.constant_z, 3)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${pConst.color}`}>
                        {pConst.text} <span className="text-[10px]">{pConst.star}</span>
                      </td>
                      <td rowSpan={2} className="px-4 py-3 text-right font-mono text-indigo-600 dark:text-indigo-300 font-extrabold align-middle border-l border-[var(--border-color)]">
                        {fmtNum(item.mcfadden_r2, 4)}
                      </td>
                    </tr>

                    {/* Linear Model: Linear */}
                    <tr className="hover:bg-[var(--table-row-hover)] transition-colors bg-[var(--table-row-alt)]">
                      <td className="px-4 py-2.5 font-semibold text-[var(--text-muted)]">Linear (β₁)</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">{fmtNum(item.linear_estimate, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.linear_se, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.linear_z, 3)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${pLin.color}`}>
                        {pLin.text} <span className="text-[10px]">{pLin.star}</span>
                      </td>
                    </tr>

                    {/* Polynomial Model: Constant */}
                    <tr className="hover:bg-[var(--table-row-hover)] transition-colors">
                      <td rowSpan={3} className="px-4 py-3 align-top border-r border-[var(--border-color)] font-semibold text-purple-600 dark:text-purple-300">
                        Polynomial GLM
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-[var(--text-muted)]">Constant (β₀)</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">{fmtNum(item.poly_constant_estimate, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_constant_se, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_constant_z, 3)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${pPolyConst.color}`}>
                        {pPolyConst.text} <span className="text-[10px]">{pPolyConst.star}</span>
                      </td>
                      <td rowSpan={3} className="px-4 py-3 text-right font-mono text-purple-600 dark:text-purple-300 font-extrabold align-middle border-l border-[var(--border-color)]">
                        {fmtNum(item.poly_mcfadden_r2, 4)}
                      </td>
                    </tr>

                    {/* Polynomial Model: Linear */}
                    <tr className="hover:bg-[var(--table-row-hover)] transition-colors bg-[var(--table-row-alt)]">
                      <td className="px-4 py-2.5 font-semibold text-[var(--text-muted)]">Linear (β₁)</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">{fmtNum(item.poly_linear_estimate, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_linear_se, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_linear_z, 3)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${pPolyLin.color}`}>
                        {pPolyLin.text} <span className="text-[10px]">{pPolyLin.star}</span>
                      </td>
                    </tr>

                    {/* Polynomial Model: Quadratic */}
                    <tr className="hover:bg-[var(--table-row-hover)] transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-[var(--text-muted)]">Quadratic (β₂)</td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">{fmtNum(item.poly_quad_estimate, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_quad_se, 4)}</td>
                      <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">{fmtNum(item.poly_quad_z, 3)}</td>
                      <td className={`px-4 py-2.5 text-right font-mono ${pPolyQuad.color}`}>
                        {pPolyQuad.text} <span className="text-[10px]">{pPolyQuad.star}</span>
                      </td>
                    </tr>
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between text-xs text-[var(--text-muted)] gap-2">
          <span>* P &lt; 0.05 &nbsp;|&nbsp; ** P &lt; 0.01 &nbsp;|&nbsp; *** P &lt; 0.001 &nbsp;|&nbsp; ns: not significant</span>
          <span className="italic font-medium">Both Linear and Polynomial GLM results are shown per group without pre-selecting a single response type.</span>
        </div>
      </div>

      {/* DEDICATED GRAPH: Proportion Consumed vs Initial Density */}
      {propTraces.length > 0 && (
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <LineChart className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Proportion Consumed vs Initial Density (Linear & Polynomial Logistic GLM Fits)</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              Solid = Linear GLM, Dashed = Polynomial GLM
            </span>
          </div>
          <Plot
            data={propTraces}
            layout={{
              autosize: true,
              height: 440,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Prey Density Offered (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Proportion of Prey Consumed (Nₑ / N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937',
                range: [0, 1.05]
              },
              legend: { orientation: 'h', y: -0.22, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      )}
    </div>
  );
};
