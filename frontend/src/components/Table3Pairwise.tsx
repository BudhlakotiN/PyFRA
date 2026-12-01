import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import { GitCompare, ArrowRightLeft, GitBranch } from 'lucide-react';
import { Table3Item, Table3AllModelItem } from '../types';

interface Table3PairwiseProps {
  data: Table3Item[];
  allModels?: Table3AllModelItem[];
  theme?: 'dark' | 'light';
}

const MODEL_META: Record<string, { label: string; short: string; colorDark: string; colorLight: string }> = {
  rogersII: { label: "Rogers' Type II (NR)", short: 'Rogers II', colorDark: '#818cf8', colorLight: '#3730a3' },
  hollingsII: { label: "Holling's Type II", short: 'Holling II', colorDark: '#34d399', colorLight: '#065f46' },
  typeI: { label: 'Type I (Linear)', short: 'Type I', colorDark: '#fb7185', colorLight: '#9f1239' },
  hassIII: { label: "Hassell's Type III", short: 'Hassell III', colorDark: '#c084fc', colorLight: '#6b21a8' },
  hassIIInr: { label: "Hassell's Type III (NR)", short: 'Hassell III-NR', colorDark: '#fbbf24', colorLight: '#92400e' }
};

const MODEL_ORDER = ['rogersII', 'hollingsII', 'typeI', 'hassIII', 'hassIIInr'];

const DELTA_LABELS: Record<string, string> = {
  Da: 'Da (Diff in attack rate a)',
  Dh: 'DTh (Diff in handling time Th)',
  Db: 'Db (Diff in b)',
  Dc: 'Dc (Diff in c)'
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
  if (p < 0.1) return { text: p.toFixed(4), star: '.', color: 'text-amber-700 dark:text-amber-300 font-medium' };
  return { text: p.toFixed(4), star: 'ns', color: 'text-[var(--text-muted)]' };
};

export const Table3Pairwise: React.FC<Table3PairwiseProps> = ({ data, allModels, theme = 'dark' }) => {
  const [selectedPair, setSelectedPair] = useState<string>('ALL');
  const [selectedModel, setSelectedModel] = useState<string>('ALL');
  const isLight = theme === 'light';

  const entries: Table3AllModelItem[] =
    allModels && allModels.length > 0
      ? allModels
      : data.map((item) => ({
          comparison: item.comparison,
          class1: item.class1,
          class2: item.class2,
          model: 'rogersII',
          deltas: [
            { param: 'Da', estimate: item.Da_estimate, se: item.Da_se, z: item.Da_z, p: item.Da_p },
            { param: 'Dh', estimate: item.Dh_estimate, se: item.Dh_se, z: item.Dh_z, p: item.Dh_p }
          ]
        }));

  if (entries.length === 0) {
    return (
      <div className="glass-card rounded-2xl p-8 text-center text-[var(--text-muted)] border border-[var(--border-color)]">
        <ArrowRightLeft className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2" />
        <h4 className="text-sm font-semibold text-[var(--text-main)]">Single Group Dataset</h4>
        <p className="text-xs mt-1">Pairwise comparisons require 2 or more distinct classes/treatments (e.g. Temp=20, 25, 30, 35).</p>
      </div>
    );
  }

  const pairList = Array.from(new Set(entries.map((e) => e.comparison)));
  const availableModels = MODEL_ORDER.filter((m) => entries.some((e) => e.model === m));
  const visiblePairs = selectedPair === 'ALL' ? pairList : pairList.filter((p) => p === selectedPair);
  const visibleModels = selectedModel === 'ALL' ? availableModels : availableModels.filter((m) => m === selectedModel);

  const filteredEntries = entries.filter(
    (e) => visiblePairs.includes(e.comparison) && visibleModels.includes(e.model)
  );

  // Build Forest Plot traces grouped by Model
  const forestTraces: any[] = [];
  let totalPoints = 0;
  visibleModels.forEach((mKey) => {
    const meta = MODEL_META[mKey] || { label: mKey, short: mKey, colorDark: '#60a5fa', colorLight: '#2563eb' };
    const modelItems = filteredEntries.filter((e) => e.model === mKey);
    const xVals: Array<number | null> = [];
    const yLabels: string[] = [];
    const errVals: number[] = [];

    modelItems.forEach((item) => {
      item.deltas.forEach((d) => {
        xVals.push(d.estimate);
        yLabels.push(`${item.comparison} • ${meta.short} (${d.param})`);
        errVals.push((d.se ?? 0) * 1.96);
        totalPoints += 1;
      });
    });

    if (yLabels.length > 0) {
      const col = isLight ? meta.colorLight : meta.colorDark;
      forestTraces.push({
        x: xVals,
        y: yLabels,
        error_x: {
          type: 'data',
          array: errVals,
          visible: true,
          color: col
        },
        mode: 'markers',
        type: 'scatter',
        name: meta.label,
        marker: { color: col, size: 8 }
      });
    }
  });

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
              <GitCompare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Table 3: Pairwise Parameter Comparisons (All Models by Pair)</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
              Simultaneous joint-MLE parameter difference tests (<code className="text-indigo-700 dark:text-indigo-300 font-semibold">frair::frair_compare</code>) across all models (Rogers&apos; II, Holling&apos;s II, Type I, Hassell&apos;s III, Hassell&apos;s III-NR) grouped by treatment pair.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-[var(--text-muted)] bg-[var(--bg-subtle)] px-3 py-1.5 rounded-xl border border-[var(--border-color)]">
            <span>Wald z = Estimate / Approximate SE</span>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[var(--border-color)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {pairList.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-[var(--text-muted)] mr-1">Pair:</span>
              <button
                onClick={() => setSelectedPair('ALL')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  selectedPair === 'ALL'
                    ? 'bg-indigo-600 text-white shadow-md'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                All Pairs ({pairList.length})
              </button>
              {pairList.map((p) => (
                <button
                  key={p}
                  onClick={() => setSelectedPair(p)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    selectedPair === p
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  }`}
                >
                  {p}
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

      {/* Main Table: All Comparison Pairs × Models × Parameters */}
      <div className="glass-card rounded-2xl border border-[var(--border-color)] p-5 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--text-main)]">
            <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] uppercase tracking-wider text-[11px] font-bold border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3">Comparison Pair</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Parameter Difference</th>
                <th className="px-4 py-3 text-right">Estimate</th>
                <th className="px-4 py-3 text-right">Approximate SE</th>
                <th className="px-4 py-3 text-right">z value</th>
                <th className="px-4 py-3 text-right">Pr(&gt;|z|)</th>
                <th className="px-4 py-3 text-center">Significance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {visiblePairs.map((pairName) => {
                const pairModels = filteredEntries.filter((e) => e.comparison === pairName);
                const totalPairRows = pairModels.reduce((acc, m) => acc + Math.max(1, m.deltas.length), 0);
                let renderedPairCell = false;

                return pairModels.map((entry) => {
                  const meta = MODEL_META[entry.model] || { label: entry.model, short: entry.model };
                  const deltaCount = Math.max(1, entry.deltas.length);

                  return entry.deltas.map((d, dIdx) => {
                    const pInfo = formatP(d.p);
                    const showPairCell = !renderedPairCell;
                    renderedPairCell = true;
                    const showModelCell = dIdx === 0;

                    return (
                      <tr
                        key={`${pairName}-${entry.model}-${d.param}`}
                        className={`hover:bg-[var(--table-row-hover)] transition-colors ${
                          dIdx % 2 === 1 ? 'bg-[var(--table-row-alt)]' : ''
                        }`}
                      >
                        {showPairCell && (
                          <td
                            rowSpan={totalPairRows}
                            className="px-4 py-3 font-extrabold text-[var(--text-main)] align-top border-r border-[var(--border-color)] bg-[var(--bg-subtle)]"
                          >
                            <span className="font-mono text-sm">{pairName}</span>
                          </td>
                        )}
                        {showModelCell && (
                          <td
                            rowSpan={deltaCount}
                            className="px-4 py-3 font-bold text-indigo-700 dark:text-indigo-300 align-top border-r border-[var(--border-color)]"
                          >
                            {meta.label}
                          </td>
                        )}
                        <td className="px-4 py-2.5 font-semibold text-[var(--text-main)]">
                          {DELTA_LABELS[d.param] || d.param}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold text-[var(--text-main)]">
                          {fmtNum(d.estimate, 5)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">
                          {fmtNum(d.se, 5)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-[var(--text-muted)]">
                          {fmtNum(d.z, 4)}
                        </td>
                        <td className={`px-4 py-2.5 text-right font-mono ${pInfo.color}`}>
                          {pInfo.text}
                        </td>
                        <td className="px-4 py-2.5 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              d.p !== null && d.p < 0.05
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {pInfo.star || 'N/A'}
                          </span>
                        </td>
                      </tr>
                    );
                  });
                });
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPH: Forest Plot of Parameter Differences */}
      {forestTraces.length > 0 && (
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Parameter Differences Forest Plot (Wald z with 95% Confidence Intervals)</span>
            </h3>
            <span className="text-xs text-[var(--text-muted)] font-mono">
              Zero line crossing indicates non-significant difference
            </span>
          </div>
          <Plot
            data={forestTraces}
            layout={{
              autosize: true,
              height: Math.max(380, totalPoints * 22 + 120),
              margin: { l: 190, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 12.4 },
              shapes: [
                {
                  type: 'line',
                  x0: 0,
                  x1: 0,
                  y0: -0.5,
                  y1: Math.max(0.5, totalPoints - 0.5),
                  line: { color: isLight ? '#94a3b8' : '#6b7280', width: 2, dash: 'dash' }
                }
              ],
              xaxis: {
                title: { text: 'Parameter Difference Estimate (with 95% CI)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Comparison • Model (Parameter)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937',
                autorange: 'reversed'
              },
              legend: { orientation: 'h', y: -0.2, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      )}
    </div>
  );
};
