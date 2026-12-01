import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import { Layers, Award, BarChart2, LineChart } from 'lucide-react';
import { Table4Item, PlotData } from '../types';

interface Table4ModelSelectionProps {
  data: Table4Item[];
  classes: string[];
  plotData?: PlotData;
  theme?: 'dark' | 'light';
}

const MODEL_LABELS: Record<string, { name: string; type: string; desc: string }> = {
  rogersII: { name: "Rogers' Type II", type: 'Type II (Non-Replacement)', desc: 'Lambert W0 non-linear random predator equation' },
  hollingsII: { name: "Holling's Type II", type: 'Type II (Replacement)', desc: 'Standard hyperbolic functional response' },
  typeI: { name: 'Type I', type: 'Type I (Linear)', desc: 'Linear relationship without handling time saturation' },
  hassIII: { name: "Hassell's Type III", type: 'Type III (Replacement)', desc: 'Sigmoidal response with density-dependent attack rate' },
  hassIIInr: { name: "Hassell's Type III (NR)", type: 'Type III (Non-Replacement)', desc: 'Sigmoidal response with prey depletion' }
};

export const Table4ModelSelection: React.FC<Table4ModelSelectionProps> = ({
  data,
  classes,
  plotData,
  theme = 'dark'
}) => {
  const [selectedClass, setSelectedClass] = useState<string>(classes[0] || 'All');

  const isLight = theme === 'light';
  const filteredData = data.filter(d => d.class === selectedClass);

  // Build Multi-Model Curves Traces
  const multiModelTraces: any[] = [];
  if (plotData) {
    const raw = plotData.raw_points[selectedClass];
    const modelCurves = plotData.multi_model_curves[selectedClass];

    if (raw) {
      multiModelTraces.push({
        x: raw.density,
        y: raw.eaten,
        mode: 'markers',
        type: 'scatter',
        name: `Observed (${selectedClass})`,
        marker: {
          color: isLight ? '#020617' : '#ffffff',
          size: 8,
          opacity: 0.85,
          line: { color: isLight ? '#475569' : '#000', width: 1.2 }
        }
      });
    }

    if (modelCurves) {
      const modelConfigs: Record<string, { label: string; color: string; dash: any }> = isLight
        ? {
            rogersII: { label: "Rogers' Type II", color: '#3730a3', dash: 'solid' },
            hollingsII: { label: "Holling's Type II", color: '#065f46', dash: 'dash' },
            typeI: { label: 'Type I', color: '#9f1239', dash: 'dot' },
            hassIII: { label: "Hassell's Type III", color: '#6b21a8', dash: 'dashdot' },
            hassIIInr: { label: "Hassell's Type III (NR)", color: '#92400e', dash: 'solid' }
          }
        : {
            rogersII: { label: "Rogers' Type II", color: '#818cf8', dash: 'solid' },
            hollingsII: { label: "Holling's Type II", color: '#34d399', dash: 'dash' },
            typeI: { label: 'Type I', color: '#fb7185', dash: 'dot' },
            hassIII: { label: "Hassell's Type III", color: '#c084fc', dash: 'dashdot' },
            hassIIInr: { label: "Hassell's Type III (NR)", color: '#fbbf24', dash: 'solid' }
          };

      Object.keys(modelCurves).forEach((mKey) => {
        const mc = modelCurves[mKey];
        const conf = modelConfigs[mKey] || { label: mKey, color: isLight ? '#155e75' : '#06b6d4', dash: 'solid' };
        multiModelTraces.push({
          x: mc.x,
          y: mc.y,
          mode: 'lines',
          type: 'scatter',
          name: `${conf.label} (AIC=${mc.aic.toFixed(1)})`,
          line: {
            color: conf.color,
            width: mKey === 'rogersII' ? 3.8 : 2.5,
            dash: conf.dash
          }
        });
      });
    }
  }

  // Plot 2: AIC ranking bar chart
  const aicBarTrace = {
    x: filteredData.map(d => MODEL_LABELS[d.model]?.name || d.model),
    y: filteredData.map(d => d.aic),
    type: 'bar',
    name: 'AIC Value',
    marker: {
      color: filteredData.map(d => d.rank === 1 ? '#10b981' : d.delta_aic < 2 ? '#6366f1' : '#64748b'),
      opacity: 0.85
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <span>Table 4: Model Selection & Information Criteria (AIC)</span>
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-2xl">
              Model selection based on Akaike Information Criterion (<code className="text-indigo-700 dark:text-indigo-300 font-semibold">AIC = 2K - 2·ln(L)</code>). Models with <code className="text-emerald-700 dark:text-emerald-300 font-semibold">ΔAIC &lt; 2.0</code> receive substantial empirical support.
            </p>
          </div>

          {/* Class selector if multiple */}
          {classes.length > 1 && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-[var(--text-muted)] font-semibold">Stage/Group:</span>
              <div className="flex bg-[var(--bg-input)] p-1 rounded-xl border border-[var(--border-color)]">
                {classes.map((c) => (
                  <button
                    key={c}
                    onClick={() => setSelectedClass(c)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      selectedClass === c
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Main Table */}
      <div className="glass-card rounded-2xl border border-[var(--border-color)] p-5 shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[var(--text-main)]">
            <thead className="bg-[var(--table-header-bg)] text-[var(--text-muted)] uppercase tracking-wider text-[11px] font-bold border-b border-[var(--border-color)]">
              <tr>
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Model Candidate</th>
                <th className="px-4 py-3">Model Classification</th>
                <th className="px-4 py-3 text-right">K (Params)</th>
                <th className="px-4 py-3 text-right">-2 Log L</th>
                <th className="px-4 py-3 text-right">AIC</th>
                <th className="px-4 py-3 text-right">Δ AIC</th>
                <th className="px-4 py-3 text-right">Akaike Weight (wᵢ)</th>
                <th className="px-4 py-3 text-center">Empirical Support</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredData.map((item) => {
                const info = MODEL_LABELS[item.model] || { name: item.model, type: 'Other', desc: '' };
                const isBest = item.rank === 1;
                const hasSupport = item.delta_aic < 2.0;

                return (
                  <tr
                    key={item.model}
                    className={`hover:bg-[var(--table-row-hover)] transition-colors ${
                      isBest ? 'bg-emerald-500/10' : ''
                    }`}
                  >
                    <td className="px-4 py-3.5 font-bold font-mono">
                      <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                        isBest ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/40' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
                      }`}>
                        {item.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-extrabold text-[var(--text-main)] flex items-center gap-1.5">
                        {isBest && <Award className="w-4 h-4 text-amber-700 dark:text-amber-400" />}
                        <span>{info.name}</span>
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{info.desc}</div>
                    </td>
                    <td className="px-4 py-3.5 text-[var(--text-muted)] font-medium">
                      {info.type}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono">{item.k_params}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-[var(--text-muted)]">{item.minus2logL.toFixed(3)}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-[var(--text-main)]">{item.aic.toFixed(3)}</td>
                    <td className={`px-4 py-3.5 text-right font-mono font-extrabold ${
                      isBest
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : hasSupport
                        ? 'text-teal-700 dark:text-teal-300'
                        : 'text-[var(--text-muted)]'
                    }`}>
                      {item.delta_aic.toFixed(3)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold text-indigo-700 dark:text-indigo-300">
                      {(item.akaike_weight * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                        isBest
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                          : hasSupport
                          ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30'
                          : item.delta_aic < 7.0
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                          : 'bg-zinc-500/15 text-[var(--text-muted)] border-zinc-500/30'
                      }`}>
                        {isBest ? 'Top Supported Model' : hasSupport ? 'Substantial Support (Δ < 2)' : item.delta_aic < 7 ? 'Considerably Less Support' : 'Essentially No Support'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPHS: Curves Overlay & AIC Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Plot 1: Curves Overlay */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <LineChart className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              <span>Multi-Model Trajectories ({selectedClass})</span>
            </h3>
          </div>
          <Plot
            data={multiModelTraces}
            layout={{
              autosize: true,
              height: 380,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Initial Prey Density (N₀)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Prey Consumed (Nₑ)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.25, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>

        {/* Plot 2: AIC Comparison Bar Chart */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>AIC Model Comparison (Lower = Better Fit)</span>
            </h3>
          </div>
          <Plot
            data={[aicBarTrace]}
            layout={{
              autosize: true,
              height: 380,
              margin: { l: 55, r: 25, t: 30, b: 65 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              xaxis: {
                title: { text: 'Model Candidate' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937',
                tickangle: -20
              },
              yaxis: {
                title: { text: 'AIC Score' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};
