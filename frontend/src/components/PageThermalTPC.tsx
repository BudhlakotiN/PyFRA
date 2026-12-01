import React, { useState } from 'react';
import Plot from 'react-plotly.js';
import axios from 'axios';
import { Thermometer, Play, AlertCircle, Info, Sparkles } from 'lucide-react';
import { ThermalTPCResponse, AnalysisResponse, UploadResponse } from '../types';

interface PageThermalTPCProps {
  data?: ThermalTPCResponse;
  uploadData: UploadResponse | null;
  analysis: AnalysisResponse | null;
  onAnalysisUpdated: (updated: Partial<AnalysisResponse>) => void;
  theme?: 'dark' | 'light';
}

export const PageThermalTPC: React.FC<PageThermalTPCProps> = ({
  data,
  uploadData,
  analysis,
  onAnalysisUpdated,
  theme = 'dark'
}) => {
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isLight = theme === 'light';

  const handleRunTPC = async () => {
    if (!analysis || !analysis.table2_parameters || analysis.table2_parameters.length < 3) {
      setError("Thermal modeling requires Rogers II parameter estimates for at least 3 temperature groups.");
      return;
    }

    setIsRunning(true);
    setError(null);
    try {
      const res = await axios.post<ThermalTPCResponse>('/api/analysis/thermal-tpc', {
        table2_params: analysis.table2_parameters
      });
      onAnalysisUpdated({ thermal_tpc: res.data });
    } catch (err: any) {
      setError(err.response?.data?.detail || "Failed to execute Thermal TPC modeling.");
    } finally {
      setIsRunning(false);
    }
  };

  const currentData = data || analysis?.thermal_tpc;

  if (!currentData || !currentData.supported) {
    return (
      <div className="space-y-6">
        <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
                <Thermometer className="w-4 h-4" />
                <span>Thermal Performance Curves (Wang et al., 2019)</span>
              </div>
              <h2 className="text-xl font-extrabold text-[var(--text-main)]">
                Thermal Performance Curve (TPC) & T_opt Modeling
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
                When numeric temperature levels (≥ 3 levels) are tested, this models how attack rate (<em>a</em>) and maximum feeding capacity (<em>1/T<sub>h</sub></em>) respond across thermal gradients to pinpoint optimum temperatures (<em>T<sub>opt</sub></em>).
              </p>
            </div>
            <button
              onClick={handleRunTPC}
              disabled={isRunning || !analysis?.table2_parameters || analysis.table2_parameters.length < 3}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-xs bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-3.5 h-3.5 ${isRunning ? 'animate-spin' : ''}`} />
              <span>{isRunning ? 'Fitting TPC...' : 'Run Thermal TPC'}</span>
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
            {currentData?.reason || "Requires dataset with ≥ 3 numeric temperature levels (e.g., 20°C, 25°C, 30°C, 35°C)."}
          </h3>
          <p className="text-xs text-[var(--text-muted)] max-w-lg mx-auto">
            Once Rogers II parameters are computed across temperatures, click <strong>Run Thermal TPC</strong>.
          </p>
        </div>
      </div>
    );
  }

  // Plot 1: Attack Rate a(T) vs Temp
  const tGrid = currentData.plot_data?.t_grid || [];
  const curveA = currentData.plot_data?.curve_a || [];
  const curveFeed = currentData.plot_data?.curve_feed || [];
  const dataPts = currentData.data_points || [];

  const traceA_fit = {
    x: tGrid,
    y: curveA,
    mode: 'lines',
    type: 'scatter',
    name: 'Fitted TPC a(T)',
    line: { color: isLight ? '#2563eb' : '#60a5fa', width: 3.5 }
  };

  const traceA_pts = {
    x: dataPts.map(d => d.temp),
    y: dataPts.map(d => d.a),
    mode: 'markers',
    type: 'scatter',
    name: 'Estimated a (MLE)',
    error_y: {
      type: 'data',
      array: dataPts.map(d => d.a_se * 1.96),
      visible: true,
      color: isLight ? '#1e3a8a' : '#93c5fd'
    },
    marker: {
      color: isLight ? '#1d4ed8' : '#3b82f6',
      size: 9,
      line: { color: isLight ? '#ffffff' : '#000000', width: 1.5 }
    }
  };

  // Plot 2: Feeding Capacity 1/Th(T) vs Temp
  const traceFeed_fit = {
    x: tGrid,
    y: curveFeed,
    mode: 'lines',
    type: 'scatter',
    name: 'Fitted TPC Feed(T)',
    line: { color: isLight ? '#059669' : '#34d399', width: 3.5 }
  };

  const traceFeed_pts = {
    x: dataPts.map(d => d.temp),
    y: dataPts.map(d => d.feed_rate),
    mode: 'markers',
    type: 'scatter',
    name: 'Max Feeding (1/Th)',
    marker: {
      color: isLight ? '#047857' : '#10b981',
      size: 9,
      line: { color: isLight ? '#ffffff' : '#000000', width: 1.5 }
    }
  };

  const tOptA = currentData.t_opt_a ?? 0;
  const tOptFeed = currentData.t_opt_feed ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card rounded-2xl p-6 border border-[var(--border-color)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-500 text-xs font-bold uppercase tracking-wider mb-1">
              <Thermometer className="w-4 h-4" />
              <span>Thermal Performance Curves (Wang et al., 2019)</span>
            </div>
            <h2 className="text-xl font-extrabold text-[var(--text-main)]">
              Thermal Performance Curve (TPC) & T_opt Modeling
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-1 max-w-3xl">
              Evaluates non-linear thermal response functions to identify optimal temperatures (<em>T<sub>opt</sub></em>) for biocontrol predation efficiency.
            </p>
          </div>
          <button
            onClick={handleRunTPC}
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
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Optimal Temp: Attack Rate</span>
          <div className="text-2xl font-black text-blue-700 dark:text-blue-500 mt-2 font-mono">
            {tOptA.toFixed(1)}°C
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Max Attack Rate a_max = {currentData.a_max?.toFixed(4)}
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Fit Quality: R² (a)</span>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-500 mt-2 font-mono">
            {currentData.r2_a?.toFixed(3)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Thermal model variance explained
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Optimal Temp: Feeding Rate</span>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-500 mt-2 font-mono">
            {tOptFeed.toFixed(1)}°C
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Max Capacity = {currentData.feed_max?.toFixed(1)} prey/day
          </span>
        </div>

        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Fit Quality: R² (Feeding)</span>
          <div className="text-2xl font-black text-teal-700 dark:text-teal-500 mt-2 font-mono">
            {currentData.r2_feed?.toFixed(3)}
          </div>
          <span className="text-[11px] text-[var(--text-muted)]">
            Handling capacity variance explained
          </span>
        </div>
      </div>

      {/* Biological Interpretation */}
      <div className="glass-card rounded-2xl p-4 border border-indigo-500/30 bg-indigo-500/5 text-xs text-[var(--text-main)] flex items-start gap-3">
        <Info className="w-4 h-4 text-indigo-700 dark:text-indigo-500 shrink-0 mt-0.5" />
        <div>
          <strong className="font-bold text-indigo-700 dark:text-indigo-400">Ecological Finding: </strong>
          <span>{currentData.interpretation}</span>
        </div>
      </div>

      {/* Temperature Parameters Table */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)] space-y-4">
        <h3 className="text-sm font-bold text-[var(--text-main)]">Temperature Parameter Breakdown</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)] font-bold">
                <th className="py-2.5 px-3">Temperature (°C)</th>
                <th className="py-2.5 px-3">Observed Attack Rate (a)</th>
                <th className="py-2.5 px-3">Fitted a(T)</th>
                <th className="py-2.5 px-3">Handling Capacity (1/Th)</th>
                <th className="py-2.5 px-3">Fitted Feed(T)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {dataPts.map((p, i) => (
                <tr key={i}>
                  <td className="py-3 px-3 font-bold font-mono text-[var(--text-main)]">{p.temp.toFixed(1)}°C</td>
                  <td className="py-3 px-3 font-mono">{p.a.toFixed(4)} (±{p.a_se.toFixed(4)})</td>
                  <td className="py-3 px-3 font-mono text-blue-700 dark:text-blue-400 font-semibold">{p.fitted_a.toFixed(4)}</td>
                  <td className="py-3 px-3 font-mono">{p.feed_rate.toFixed(2)} prey/day</td>
                  <td className="py-3 px-3 font-mono text-emerald-700 dark:text-emerald-400 font-semibold">{p.fitted_feed.toFixed(2)} prey/day</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* DEDICATED GRAPHS: Side-by-Side Dual Thermal Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Graph 1: Attack Rate a(T) */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Attack Rate a(T) vs Temperature</span>
            </h3>
            <span className="text-xs font-mono font-bold text-blue-700 dark:text-blue-400">
              T_opt = {tOptA.toFixed(1)}°C
            </span>
          </div>
          <Plot
            data={[traceA_fit, traceA_pts]}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              shapes: [
                {
                  type: 'line',
                  x0: tOptA,
                  x1: tOptA,
                  y0: 0,
                  y1: currentData.a_max ? currentData.a_max * 1.08 : 1,
                  line: { color: isLight ? '#1e40af' : '#60a5fa', width: 2, dash: 'dot' }
                }
              ],
              annotations: [
                {
                  x: tOptA,
                  y: currentData.a_max || 0,
                  text: `T_opt=${tOptA.toFixed(1)}°C`,
                  showarrow: true,
                  arrowhead: 2,
                  ax: 30,
                  ay: -30,
                  font: { size: 12.4, color: isLight ? '#1e40af' : '#93c5fd' }
                }
              ],
              xaxis: {
                title: { text: 'Temperature (°C)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Attack Rate (a)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.22, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>

        {/* Graph 2: Feeding Capacity 1/Th(T) */}
        <div className="glass-card rounded-2xl p-5 border border-[var(--border-color)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[var(--text-main)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>Max Feeding Capacity (1/Th) vs Temperature</span>
            </h3>
            <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
              T_opt = {tOptFeed.toFixed(1)}°C
            </span>
          </div>
          <Plot
            data={[traceFeed_fit, traceFeed_pts]}
            layout={{
              autosize: true,
              height: 400,
              margin: { l: 55, r: 25, t: 30, b: 55 },
              paper_bgcolor: 'rgba(0,0,0,0)',
              plot_bgcolor: isLight ? '#ffffff' : 'rgba(11, 15, 25, 0.6)',
              font: { family: 'Inter, system-ui, sans-serif', color: isLight ? '#020617' : '#9ca3af', size: 13.5 },
              shapes: [
                {
                  type: 'line',
                  x0: tOptFeed,
                  x1: tOptFeed,
                  y0: 0,
                  y1: currentData.feed_max ? currentData.feed_max * 1.08 : 50,
                  line: { color: isLight ? '#047857' : '#34d399', width: 2, dash: 'dot' }
                }
              ],
              annotations: [
                {
                  x: tOptFeed,
                  y: currentData.feed_max || 0,
                  text: `T_opt=${tOptFeed.toFixed(1)}°C`,
                  showarrow: true,
                  arrowhead: 2,
                  ax: 30,
                  ay: -30,
                  font: { size: 12.4, color: isLight ? '#047857' : '#a7f3d0' }
                }
              ],
              xaxis: {
                title: { text: 'Temperature (°C)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              yaxis: {
                title: { text: 'Maximum Feeding Capacity T/Th (prey/day)' },
                gridcolor: isLight ? '#cbd5e1' : '#1f2937'
              },
              legend: { orientation: 'h', y: -0.22, x: 0.5, xanchor: 'center' }
            }}
            useResizeHandler
            className="w-full"
          />
        </div>
      </div>
    </div>
  );
};

