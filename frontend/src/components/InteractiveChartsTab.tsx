import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import { LineChart, BarChart2, Layers, ShieldCheck } from 'lucide-react';
import { PlotData } from '../types';

interface InteractiveChartsTabProps {
  plotData: PlotData;
  classes: string[];
  theme?: 'dark' | 'light';
}

const CLASS_COLORS_DARK = ['#818cf8', '#fb7185', '#34d399', '#c084fc', '#fbbf24', '#22d3ee', '#f472b6'];
const CLASS_COLORS_LIGHT = ['#3730a3', '#9f1239', '#065f46', '#6b21a8', '#92400e', '#155e75', '#9d174d'];
const CLASS_SYMBOLS = ['circle', 'square', 'triangle-up', 'diamond', 'cross', 'hexagon', 'star'];

export const InteractiveChartsTab: React.FC<InteractiveChartsTabProps> = ({ plotData, classes, theme = 'dark' }) => {
  const [activeChart, setActiveChart] = useState<'overlay' | 'proportions' | 'bootstrap' | 'multimodel'>('overlay');
  const [selectedClassForModel, setSelectedClassForModel] = useState<string>(classes[0] || 'All');

  const isLight = theme === 'light';
  const CLASS_COLORS = isLight ? CLASS_COLORS_LIGHT : CLASS_COLORS_DARK;

  // --------------------------------------------------------------------------
  // Chart 1: Multi-Class Rogers' Type II Overlay (Ne vs N0)
  // --------------------------------------------------------------------------
  const getOverlayTraces = (): any[] => {
    const traces: any[] = [];

    classes.forEach((cls, idx) => {
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      const symbol = CLASS_SYMBOLS[idx % CLASS_SYMBOLS.length];

      // 1. Raw Scatter Points
      const raw = plotData.raw_points[cls];
      if (raw) {
        traces.push({
          x: raw.density,
          y: raw.eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed)`,
          marker: {
            color: color,
            symbol: symbol,
            size: 9,
            opacity: 0.85,
            line: { color: isLight ? '#0f172a' : '#000', width: 1.2 }
          },
          hovertemplate: `<b>Stage ${cls} (Observed)</b><br>Prey Density (N₀): %{x}<br>Prey Eaten (Nₑ): %{y}<extra></extra>`
        });
      }

      // 2. Fitted Rogers Type II Line
      const curve = plotData.rogers_curves[cls];
      if (curve) {
        traces.push({
          x: curve.x,
          y: curve.y,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Rogers II Fit)`,
          line: {
            color: color,
            width: 3.5
          },
          hovertemplate: `<b>Stage ${cls} (Fit)</b><br>Density: %{x:.1f}<br>Pred. Consumed: %{y:.2f}<extra></extra>`
        });
      }
    });

    return traces;
  };

  // --------------------------------------------------------------------------
  // Chart 2: Proportion Consumed vs Density (Ne/N0 vs N0)
  // --------------------------------------------------------------------------
  const getProportionsTraces = (): any[] => {
    const traces: any[] = [];

    classes.forEach((cls, idx) => {
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      const symbol = CLASS_SYMBOLS[idx % CLASS_SYMBOLS.length];

      // Raw Proportions
      const raw = plotData.raw_points[cls];
      if (raw) {
        traces.push({
          x: raw.density,
          y: raw.prop_eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Observed)`,
          marker: {
            color: color,
            symbol: symbol,
            size: 8.5,
            opacity: 0.8,
            line: { color: isLight ? '#0f172a' : '#000', width: 1.2 }
          },
          hovertemplate: `<b>Stage ${cls}</b><br>Prey Density: %{x}<br>Proportion: %{y:.3f} (%{y*100:.1f}%)<extra></extra>`
        });
      }

      // Smooth Logistic Trend
      const trend = plotData.logistic_trends[cls];
      if (trend) {
        traces.push({
          x: trend.x,
          y: trend.y_prop,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Logistic Trend)`,
          line: {
            color: color,
            width: 2.8,
            dash: 'solid'
          },
          hovertemplate: `<b>Stage ${cls} Trend</b><br>Density: %{x:.1f}<br>Pred. Proportion: %{y:.3f}<extra></extra>`
        });
      }
    });

    return traces;
  };

  // --------------------------------------------------------------------------
  // Chart 3: Bootstrap Empirical 95% Confidence Bands
  // --------------------------------------------------------------------------
  const getBootstrapTraces = (): any[] => {
    const traces: any[] = [];

    classes.forEach((cls, idx) => {
      const color = CLASS_COLORS[idx % CLASS_COLORS.length];
      const band = plotData.bootstrap_bands[cls];
      const raw = plotData.raw_points[cls];

      if (band) {
        // Upper bound (invisible line)
        traces.push({
          x: band.x,
          y: band.upper,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Upper 97.5%)`,
          line: { width: 0, color: 'transparent' },
          showlegend: false,
          hoverinfo: 'skip'
        });

        // Lower bound with fill to upper
        traces.push({
          x: band.x,
          y: band.lower,
          mode: 'lines',
          type: 'scatter',
          fill: 'tonexty',
          fillcolor: isLight ? `${color}40` : `${color}25`,
          name: `${cls} (95% Boot Band)`,
          line: { width: 0, color: 'transparent' },
          hovertemplate: `<b>Stage ${cls} 95% CI</b><br>Density: %{x:.1f}<br>Lower CI: %{y:.2f}<extra></extra>`
        });

        // Median curve
        traces.push({
          x: band.x,
          y: band.median,
          mode: 'lines',
          type: 'scatter',
          name: `${cls} (Boot Median)`,
          line: { color: color, width: 3.2 },
          hovertemplate: `<b>Stage ${cls} Median</b><br>Density: %{x:.1f}<br>Median: %{y:.2f}<extra></extra>`
        });
      }

      // Raw points
      if (raw) {
        traces.push({
          x: raw.density,
          y: raw.eaten,
          mode: 'markers',
          type: 'scatter',
          name: `${cls} (Points)`,
          marker: {
            color: color,
            size: 6.5,
            opacity: 0.75
          },
          hovertemplate: `<b>Stage ${cls}</b><br>Density: %{x}<br>Eaten: %{y}<extra></extra>`
        });
      }
    });

    return traces;
  };

  // --------------------------------------------------------------------------
  // Chart 4: Multi-Model Comparison (for selected class)
  // --------------------------------------------------------------------------
  const getMultiModelTraces = (): any[] => {
    const traces: any[] = [];
    const raw = plotData.raw_points[selectedClassForModel];
    const modelCurves = plotData.multi_model_curves[selectedClassForModel];

    if (raw) {
      traces.push({
        x: raw.density,
        y: raw.eaten,
        mode: 'markers',
        type: 'scatter',
        name: `Observed Data (${selectedClassForModel})`,
        marker: {
          color: isLight ? '#020617' : '#ffffff',
          size: 8.5,
          opacity: 0.9,
          line: { color: isLight ? '#475569' : '#000', width: 1.5 }
        },
        hovertemplate: `<b>Observed</b><br>Density: %{x}<br>Eaten: %{y}<extra></extra>`
      });
    }

    if (modelCurves) {
      const modelConfigs: Record<string, { label: string; color: string; dash: any }> = isLight
        ? {
            rogersII: { label: "Rogers' Type II (Non-Replacement)", color: '#3730a3', dash: 'solid' },
            hollingsII: { label: "Holling's Type II (Replacement)", color: '#065f46', dash: 'dash' },
            typeI: { label: 'Type I (Linear)', color: '#9f1239', dash: 'dot' },
            hassIII: { label: "Hassell's Type III", color: '#6b21a8', dash: 'dashdot' },
            hassIIInr: { label: "Hassell's Type III (NR)", color: '#92400e', dash: 'solid' }
          }
        : {
            rogersII: { label: "Rogers' Type II (Non-Replacement)", color: '#818cf8', dash: 'solid' },
            hollingsII: { label: "Holling's Type II (Replacement)", color: '#34d399', dash: 'dash' },
            typeI: { label: 'Type I (Linear)', color: '#fb7185', dash: 'dot' },
            hassIII: { label: "Hassell's Type III", color: '#c084fc', dash: 'dashdot' },
            hassIIInr: { label: "Hassell's Type III (NR)", color: '#fbbf24', dash: 'solid' }
          };

      Object.keys(modelCurves).forEach((mKey) => {
        const mc = modelCurves[mKey];
        const conf = modelConfigs[mKey] || { label: mKey, color: isLight ? '#155e75' : '#06b6d4', dash: 'solid' };
        traces.push({
          x: mc.x,
          y: mc.y,
          mode: 'lines',
          type: 'scatter',
          name: `${conf.label} [AIC=${mc.aic.toFixed(1)}]`,
          line: {
            color: conf.color,
            width: mKey === 'rogersII' ? 3.8 : 2.5,
            dash: conf.dash
          },
          hovertemplate: `<b>${conf.label}</b><br>Density: %{x:.1f}<br>Pred: %{y:.2f}<br>AIC: ${mc.aic.toFixed(2)}<extra></extra>`
        });
      });
    }

    return traces;
  };

  // Adaptive Plotly Layout
  const baseLayout: any = {
    autosize: true,
    height: 540,
    margin: { l: 60, r: 30, t: 50, b: 60 },
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
    font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
    xaxis: {
      title: { text: 'Prey Density (N₀)', font: { size: 14.6, color: isLight ? '#020617' : '#f3f4f6', family: 'Inter, sans-serif' } },
      tickfont: { color: isLight ? '#020617' : '#9ca3af', size: 12.4 },
      gridcolor: isLight ? '#cbd5e1' : '#1f2937',
      zerolinecolor: isLight ? '#94a3b8' : '#374151',
      showline: true,
      linecolor: isLight ? '#94a3b8' : '#374151'
    },
    yaxis: {
      title: {
        text: activeChart === 'proportions' ? 'Proportion Consumed (Nₑ / N₀)' : 'Prey Consumed (Nₑ)',
        font: { size: 14.6, color: isLight ? '#020617' : '#f3f4f6', family: 'Inter, sans-serif' }
      },
      tickfont: { color: isLight ? '#020617' : '#9ca3af', size: 12.4 },
      gridcolor: isLight ? '#cbd5e1' : '#1f2937',
      zerolinecolor: isLight ? '#94a3b8' : '#374151',
      showline: true,
      linecolor: isLight ? '#94a3b8' : '#374151',
      range: activeChart === 'proportions' ? [0, 1.05] : undefined
    },
    legend: {
      orientation: 'h',
      y: -0.22,
      x: 0.5,
      xanchor: 'center',
      bgcolor: isLight ? 'rgba(255, 255, 255, 0.98)' : 'rgba(17, 24, 39, 0.85)',
      bordercolor: isLight ? '#94a3b8' : 'rgba(255, 255, 255, 0.1)',
      borderwidth: 1,
      font: { size: 12.4, color: isLight ? '#020617' : '#d1d5db' }
    },
    hovermode: 'closest'
  };

  let currentTraces: any[] = [];
  let chartTitle = '';

  if (activeChart === 'overlay') {
    currentTraces = getOverlayTraces();
    chartTitle = "Rogers' Type II Functional Response Curves (Multi-Class Overlay)";
  } else if (activeChart === 'proportions') {
    currentTraces = getProportionsTraces();
    chartTitle = 'Proportion of Prey Consumed vs Initial Density (Type II Monotonic Decline)';
  } else if (activeChart === 'bootstrap') {
    currentTraces = getBootstrapTraces();
    chartTitle = 'Empirical 95% Bootstrap Confidence Bands (drawpoly equivalent)';
  } else if (activeChart === 'multimodel') {
    currentTraces = getMultiModelTraces();
    chartTitle = `Comparative Functional Response Curves for Class: ${selectedClassForModel}`;
  }

  return (
    <div className="space-y-6">
      {/* Chart Selector Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[var(--bg-card)] p-2 rounded-2xl border border-[var(--border-color)]">
        <div className="flex flex-wrap gap-1.5 w-full sm:w-auto">
          {[
            { id: 'overlay', name: 'Rogers II Curves Overlay', icon: LineChart },
            { id: 'proportions', name: 'Proportions vs Density (Type II Trend)', icon: BarChart2 },
            { id: 'bootstrap', name: '95% Bootstrap CI Bands', icon: ShieldCheck },
            { id: 'multimodel', name: 'Multi-Model Comparison Suite', icon: Layers }
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveChart(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  activeChart === tab.id
                    ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.name}</span>
              </button>
            );
          })}
        </div>

        {/* Model comparator class dropdown if in multimodel tab */}
        {activeChart === 'multimodel' && classes.length > 1 && (
          <div className="flex items-center gap-2 px-2">
            <span className="text-xs text-[var(--text-muted)]">Select Stage:</span>
            <select
              value={selectedClassForModel}
              onChange={(e) => setSelectedClassForModel(e.target.value)}
              className="bg-[var(--bg-input)] border border-[var(--border-color)] text-xs text-[var(--text-main)] rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500"
            >
              {classes.map((c) => (
                <option key={c} value={c}>Stage {c}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Plotly Canvas Container */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] shadow-2xl">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-sm text-[var(--text-main)] flex items-center gap-2">
            <LineChart className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
            <span>{chartTitle}</span>
          </h3>
          <span className="text-xs text-[var(--text-muted)]">Interactive: Zoom, Pan, Hover, Legend Toggle</span>
        </div>

        <div className="w-full h-[540px]">
          <Plot
            data={currentTraces}
            layout={baseLayout}
            config={{
              responsive: true,
              displayModeBar: true,
              displaylogo: false,
              toImageButtonOptions: {
                format: 'png',
                filename: `functional_response_${activeChart}`,
                height: 700,
                width: 1000,
                scale: 3
              }
            }}
            style={{ width: '100%', height: '100%' }}
          />
        </div>
      </div>
    </div>
  );
};
