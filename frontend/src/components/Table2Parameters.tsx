import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import { Target, LineChart, ShieldCheck } from 'lucide-react';
import { Table2Item, Table2AllModelItem, PlotData } from '../types';

interface Table2ParametersProps {
  data: Table2Item[];
  allModels?: Table2AllModelItem[];
  plotData?: PlotData;
  classes?: string[];
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];

const MODEL_META: Record<string, { label: string; dash: any; short: string }> = {
  rogersII: { label: "Rogers' Type II (NR)", dash: 'solid', short: 'Rogers II' },
  hollingsII: { label: "Holling's Type II", dash: 'dash', short: 'Holling II' },
  typeI: { label: 'Type I (Linear)', dash: 'dot', short: 'Type I' },
  hassIII: { label: "Hassell's Type III", dash: 'dashdot', short: 'Hassell III' },
  hassIIInr: { label: "Hassell's Type III (NR)", dash: 'longdash', short: 'Hassell III-NR' }
};

const MODEL_ORDER = ['rogersII', 'hollingsII', 'typeI', 'hassIII', 'hassIIInr'];

const PARAM_LABELS: Record<string, string> = {
  a: 'a (Attack rate)',
  h: 'Th (Handling time)',
  b: 'b (Coeff.)',
  c: 'c (Coeff.)'
};

const fmtNum = (val: number | null | undefined, digits = 4): string => {
  if (val === null || val === undefined || !Number.isFinite(val)) return 'N/A';
  return val.toFixed(digits);
};

const formatP = (p: number | null | undefined) => {
  if (p === null || p === undefined || !Number.isFinite(p)) {
    return { text: 'N/A', star: '', color: 'text-[var(--text-muted)]' };
  }
  if (p < 0.001) return { text: `${p.toExponential(2)}`, star: '***', color: 'text-emerald-700 dark:text-emerald-400 font-bold' };
  if (p < 0.01) return { text: p.toFixed(4), star: '**', color: 'text-emerald-700 dark:text-emerald-300 font-bold' };
  if (p < 0.05) return { text: p.toFixed(4), star: '*', color: 'text-teal-700 dark:text-teal-300 font-semibold' };
  return { text: p.toFixed(4), star: 'ns', color: 'text-[var(--text-muted)]' };
};

export const Table2Parameters: React.FC<Table2ParametersProps> = ({
  data,
  allModels,
  plotData,
  classes = [],
  theme = 'dark'
}) => {
  const [selectedGroup, setSelectedGroup] = useState<string>('ALL');
  const [selectedModel, setSelectedModel] = useState<string>('ALL');
  const [showBootstrap, setShowBootstrap] = useState(true);

  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  // Fallback to Rogers II rows if allModels isn't present
  const modelEntries: Table2AllModelItem[] =
    allModels && allModels.length > 0
      ? allModels
      : data.map((item) => ({
          class: item.class,
          model: 'rogersII',
          nobs: item.nobs,
          minus2logL: item.minus2logL,
          aic: item.aic,
          bic: null,
          max_feeding_rate: item.max_feeding_rate,
          clearance_rate: item.clearance_rate,
          params: [
            {
              name: 'a',
              estimate: item.a_estimate,
              se: item.a_se,
              z:
                item.a_estimate !== null && item.a_se !== null && item.a_se !== 0
                  ? item.a_estimate / item.a_se
                  : null,
              p: item.a_p,
              ci_lower: item.a_ci_lower,
              ci_upper: item.a_ci_upper,
              ci_method: 'Bootstrap 95% CI'
            },
            {
              name: 'h',
              estimate: item.h_estimate,
              se: item.h_se,
              z:
                item.h_estimate !== null && item.h_se !== null && item.h_se !== 0
                  ? item.h_estimate / item.h_se
                  : null,
              p: item.h_p,
              ci_lower: item.h_ci_lower,
              ci_upper: item.h_ci_upper,
              ci_method: 'Bootstrap 95% CI'
            }
          ]
        }));

  const availableModels = MODEL_ORDER.filter((m) => modelEntries.some((e) => e.model === m));
  const groupList = classes.length > 0 ? classes : Array.from(new Set(modelEntries.map((e) => e.class)));
  const visibleGroups = selectedGroup === 'ALL' ? groupList : groupList.filter((c) => c === selectedGroup);
  const visibleModels = selectedModel === 'ALL' ? availableModels : availableModels.filter((m) => m === selectedModel);

  const filteredEntries = modelEntries.filter(
    (e) => visibleGroups.includes(e.class) && visibleModels.includes(e.model)
  );

  // Build Functional Response Curve & Bootstrap Traces across all visible groups and models
  const curveTraces: any[] = [];
  if (plotData && visibleGroups.length > 0) {
    visibleGroups.forEach((cls) => {
      const idx = Math.max(0, groupList.indexOf(cls));
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      const raw = plotData.raw_points[cls];

      if (showBootstrap && visibleModels.includes('rogersII')) {
        const band = plotData.bootstrap_bands?.[cls];
        if (band) {
          curveTraces.push({
            x: band.x,
            y: band.upper,
            mode: 'lines',
            type: 'scatter',
            name: `${cls} (Rogers II Upper 97.5% CI)`,
            line: { width: 0, color: 'transparent' },
            showlegend: false,
            hoverinfo: 'skip'
          });
          curveTraces.push({
            x: band.x,
            y: band.lower,
            mode: 'lines',
            type: 'scatter',
            fill: 'tonexty',
            fillcolor: isLight ? `${color}30` : `${color}22`,
            name: `${cls} (Rogers II 95% Boot Band)`,
            line: { width: 0, color: 'transparent' },
            hovertemplate: `<b>${cls} Rogers II 95% Boot CI</b><br>Density: %{x:.1f}<br>Lower CI: %{y:.2f}<extra></extra>`
          });
        }
      }

      const mmCurves = plotData.multi_model_curves?.[cls];
      visibleModels.forEach((mKey) => {
        const meta = MODEL_META[mKey] || { label: mKey, dash: 'solid', short: mKey };
        const crv = mmCurves?.[mKey] || (mKey === 'rogersII' ? plotData.rogers_curves?.[cls] : undefined);
        if (crv) {
          curveTraces.push({
            x: crv.x,
            y: crv.y,
            mode: 'lines',
            type: 'scatter',
            name: `${cls} • ${meta.short}`,
            line: {
              color,
              width: mKey === 'rogersII' ? 3 : 2.2,
              dash: meta.dash
            }
          });
        }
      });

      if (raw) {
        curveTraces.push({
          x: raw.density,
          y: raw.eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed)`,
          marker: { color, size: 7.5, opacity: 0.75 }
        });
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
              <Target className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Table 2: Functional Response Parameter Estimates (All Models by Group)</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
              Maximum Likelihood Estimation (MLE) parameter estimates across all fitted models (Rogers&apos; II, Holling&apos;s II, Type I, Hassell&apos;s III, Hassell&apos;s III-NR) grouped by stage/treatment so you can compare and choose directly.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] px-3 py-1.5 rounded-xl border border-[var(--border-color)]">
            <span>{visibleGroups.length} Group(s) × {visibleModels.length} Model(s)</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {groupList.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">Group:</span>
              <button
                onClick={() => setSelectedGroup('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedGroup === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                All Groups ({groupList.length})
              </button>
              {groupList.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedGroup(c)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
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

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">Model:</span>
            <button
              onClick={() => setSelectedModel('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedModel === 'ALL'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
              }`}
            >
              All Models ({availableModels.length})
            </button>
            {availableModels.map((m) => (
              <button
                key={m}
                onClick={() => setSelectedModel(m)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedModel === m
                    ? 'bg-purple-600 text-white shadow-md'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                {MODEL_META[m]?.short || m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Group-wise Cards showing ALL Models per Group */}
      <div className="space-y-5">
        {visibleGroups.map((grp) => {
          const grpModels = filteredEntries.filter((e) => e.class === grp);
          if (grpModels.length === 0) return null;

          return (
            <div key={grp} className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border-color)]">
                <h4 className="text-sm font-extrabold text-[var(--text-main)]">
                  Stage / Group: <span className="text-indigo-600 dark:text-indigo-300">{grp}</span>
                </h4>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {grpModels.length} model(s) • n={grpModels[0]?.nobs ?? 'N/A'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {grpModels.map((entry) => {
                  const meta = MODEL_META[entry.model] || { label: entry.model, dash: 'solid', short: entry.model };
                  return (
                    <div
                      key={`${entry.class}-${entry.model}`}
                      className="rounded-xl p-4 bg-[var(--bg-subtle)] border border-[var(--border-color)] space-y-3"
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--border-color)]">
                        <span className="font-bold text-xs text-[var(--text-main)]">{meta.label}</span>
                        <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
                          AIC: {fmtNum(entry.aic, 2)}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {entry.params.map((p) => {
                          const pInfo = formatP(p.p);
                          return (
                            <div key={p.name} className="space-y-0.5 text-xs border-b border-[var(--border-subtle)] pb-2 last:border-b-0 last:pb-0">
                              <div className="flex justify-between">
                                <span className="text-[var(--text-muted)] font-medium">
                                  {PARAM_LABELS[p.name] || p.name}:
                                </span>
                                <span className="font-mono font-bold text-[var(--text-main)]">{fmtNum(p.estimate, 4)}</span>
                              </div>
                              <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                                <span>SE / z:</span>
                                <span className="font-mono">
                                  ±{fmtNum(p.se, 4)} (z={fmtNum(p.z, 2)})
                                </span>
                              </div>
                              <div className="flex justify-between text-[11px] text-[var(--text-muted)]">
                                <span>{p.ci_method}:</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                                  [{fmtNum(p.ci_lower, 4)}, {fmtNum(p.ci_upper, 4)}]
                                </span>
                              </div>
                              <div className="flex justify-between text-[11px]">
                                <span className="text-[var(--text-muted)]">P-value:</span>
                                <span className={`font-mono ${pInfo.color}`}>
                                  {pInfo.text} {pInfo.star && `(${pInfo.star})`}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="pt-2 border-t border-[var(--border-color)] grid grid-cols-3 gap-1.5 text-center text-[11px]">
                        <div className="bg-[var(--bg-card)] p-1.5 rounded-lg border border-[var(--border-color)]">
                          <span className="text-[9px] text-[var(--text-muted)] uppercase block">-2 Log L</span>
                          <span className="font-mono font-bold text-[var(--text-main)]">{fmtNum(entry.minus2logL, 2)}</span>
                        </div>
                        <div className="bg-[var(--bg-card)] p-1.5 rounded-lg border border-[var(--border-color)]">
                          <span className="text-[9px] text-[var(--text-muted)] uppercase block">T / Th</span>
                          <span className="font-mono font-bold text-indigo-700 dark:text-indigo-300">{fmtNum(entry.max_feeding_rate, 2)}</span>
                        </div>
                        <div className="bg-[var(--bg-card)] p-1.5 rounded-lg border border-[var(--border-color)]">
                          <span className="text-[9px] text-[var(--text-muted)] uppercase block">a / Th</span>
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">{fmtNum(entry.clearance_rate, 2)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Table: All Group × Model × Parameter Rows */}
      <div className="glass-card rounded-2xl border border-[var(--border-color)] p-5 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--text-main)]">
            <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] uppercase tracking-wider text-[11px] font-bold border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3">Stage/Group</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Parameter</th>
                <th className="px-4 py-3 text-right">Estimate</th>
                <th className="px-4 py-3 text-right">Std. Error</th>
                <th className="px-4 py-3 text-right">z value</th>
                <th className="px-4 py-3 text-right">Pr(&gt;|z|)</th>
                <th className="px-4 py-3 text-right">95% CI</th>
                <th className="px-4 py-3 text-right">T / Th</th>
                <th className="px-4 py-3 text-right">AIC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {visibleGroups.map((grp) => {
                const grpModels = filteredEntries.filter((e) => e.class === grp);
                const totalGroupRows = grpModels.reduce((acc, m) => acc + Math.max(1, m.params.length), 0);
                let renderedGroupCell = false;

                return grpModels.map((entry) => {
                  const meta = MODEL_META[entry.model] || { label: entry.model, dash: 'solid', short: entry.model };
                  const paramCount = Math.max(1, entry.params.length);

                  return entry.params.map((p, pIdx) => {
                    const pInfo = formatP(p.p);
                    const showGroupCell = !renderedGroupCell;
                    renderedGroupCell = true;
                    const showModelCell = pIdx === 0;

                    return (
                      <tr
                        key={`${entry.class}-${entry.model}-${p.name}`}
                        className={`hover:bg-[var(--table-row-hover)] transition-colors ${
                          pIdx % 2 === 1 ? 'bg-[var(--table-row-alt)]' : ''
                        }`}
                      >
                        {showGroupCell && (
                          <td
                            rowSpan={totalGroupRows}
                            className="px-4 py-3 font-extrabold text-[var(--text-main)] align-top border-r border-[var(--border-color)] bg-[var(--bg-subtle)]"
                          >
                            <div>{grp}</div>
                            <div className="text-[10px] text-[var(--text-muted)] font-normal font-mono mt-0.5">
                              n={entry.nobs}
                            </div>
                          </td>
                        )}
                        {showModelCell && (
                          <td
                            rowSpan={paramCount}
                            className="px-4 py-3 font-bold text-indigo-700 dark:text-indigo-300 align-top border-r border-[var(--border-color)]"
                          >
                            <div>{meta.label}</div>
                            <div className="text-[10px] text-[var(--text-muted)] font-normal font-mono mt-0.5">
                              {p.ci_method}
                            </div>
                          </td>
                        )}
                        <td className="px-4 py-2.5 font-semibold text-[var(--text-main)]">
                          {PARAM_LABELS[p.name] || p.name}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">
                          {fmtNum(p.estimate, 4)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">
                          {fmtNum(p.se, 4)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">
                          {fmtNum(p.z, 3)}
                        </td>
                        <td className={`px-4 py-2.5 text-right font-mono ${pInfo.color}`}>
                          {pInfo.text} {pInfo.star}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                          [{fmtNum(p.ci_lower, 4)}, {fmtNum(p.ci_upper, 4)}]
                        </td>
                        {showModelCell && (
                          <>
                            <td
                              rowSpan={paramCount}
                              className="px-4 py-3 text-right font-mono text-indigo-700 dark:text-indigo-300 font-bold align-middle border-l border-[var(--border-color)]"
                            >
                              {fmtNum(entry.max_feeding_rate, 2)}
                            </td>
                            <td
                              rowSpan={paramCount}
                              className="px-4 py-3 text-right font-mono font-bold text-[var(--text-main)] align-middle"
                            >
                              {fmtNum(entry.aic, 2)}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  });
                });
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPH: All Model Curves & Optional Bootstrap Ribbon */}
      {curveTraces.length > 0 && (
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
                <LineChart className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                <span>Fitted Functional Response Curves Across All Models</span>
              </h3>
              <span className="text-xs text-[var(--text-muted)] font-mono">
                Color = Stage/Group, Line style = Functional Response Model
              </span>
            </div>
            <button
              onClick={() => setShowBootstrap((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                showBootstrap
                  ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border-indigo-500/40'
                  : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border-color)]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{showBootstrap ? 'Hide Rogers II Bootstrap Bands' : 'Show Rogers II 95% Bootstrap Bands'}</span>
            </button>
          </div>
          <Plot
            data={curveTraces}
            layout={{
              autosize: true,
              height: 460,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Initial Prey Density (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Number of Prey Consumed (Nₑ)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.24, x: 0.5, xanchor: 'center' },
              hovermode: 'closest'
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      )}
    </div>
  );
};
