import React, { useState, useRef } from 'react';
import { UploadCloud, FileSpreadsheet, Sliders, Play } from 'lucide-react';
import { UploadResponse } from '../types';

interface FileUploaderProps {
  onFileUpload: (file: File) => void;
  uploadData: UploadResponse | null;
  onRunAnalysis: (config: {
    density_col: string;
    eaten_col: string;
    alive_col: string;
    class_col: string | null;
    time_T: number;
    n_boot: number;
    seed: number;
    selected_models: string[];
  }) => void;
  isLoading: boolean;
}

export const FileUploader: React.FC<FileUploaderProps> = ({
  onFileUpload,
  uploadData,
  onRunAnalysis,
  isLoading
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Column mapping states
  const [densityCol, setDensityCol] = useState(uploadData?.detection.density_col || 'density');
  const [eatenCol, setEatenCol] = useState(uploadData?.detection.eaten_col || 'eaten');
  const [aliveCol, setAliveCol] = useState(uploadData?.detection.alive_col || 'alive');
  const [classCol, setClassCol] = useState<string | null>(uploadData?.detection.class_col || null);

  // Advanced configurations
  const [timeT, setTimeT] = useState<number>(1.0);
  const [nBoot, setNBoot] = useState<number>(999);
  const [seed, setSeed] = useState<number>(123);
  const [showAdvanced, setShowAdvanced] = useState<boolean>(false);
  const [selectedModels, setSelectedModels] = useState<string[]>([
    'typeI', 'rogersII', 'hollingsII', 'hassIII', 'hassIIInr'
  ]);

  // Update when uploadData changes
  React.useEffect(() => {
    if (uploadData) {
      setDensityCol(uploadData.detection.density_col || uploadData.columns[0]);
      setEatenCol(uploadData.detection.eaten_col || uploadData.columns[1]);
      setAliveCol(uploadData.detection.alive_col || (uploadData.columns[2] || ''));
      setClassCol(uploadData.detection.class_col);
    }
  }, [uploadData]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFileUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileUpload(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onRunAnalysis({
      density_col: densityCol,
      eaten_col: eatenCol,
      alive_col: aliveCol,
      class_col: classCol,
      time_T: timeT,
      n_boot: nBoot,
      seed: seed,
      selected_models: selectedModels
    });
  };

  const toggleModel = (m: string) => {
    if (selectedModels.includes(m)) {
      if (selectedModels.length > 1) {
        setSelectedModels(selectedModels.filter(x => x !== m));
      }
    } else {
      setSelectedModels([...selectedModels, m]);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto my-6">
      {!uploadData ? (
        /* Upload Area */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer glass-card ${
            isDragging
              ? 'border-indigo-400 bg-indigo-950/30 dark:bg-indigo-950/40 glow-accent'
              : 'border-[var(--border-color)] hover:border-indigo-500/50 hover:bg-[var(--bg-subtle)]'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".csv,.xlsx,.xls"
            className="hidden"
          />
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center mx-auto mb-3.5 shadow-lg shadow-indigo-500/10">
            <UploadCloud className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-[var(--text-main)] mb-1">
            Upload Predation Dataset (Excel or CSV)
          </h3>
          <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto mb-4">
            Drag & drop your <span className="text-indigo-600 dark:text-indigo-300 font-semibold">.xlsx, .xls</span>, or <span className="text-indigo-600 dark:text-indigo-300 font-semibold">.csv</span> file here, or click to browse.
          </p>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-color)] text-xs text-[var(--text-muted)]">
            <span>Supports standard <code className="font-semibold text-indigo-600 dark:text-indigo-300">density</code>, <code className="font-semibold text-emerald-600 dark:text-emerald-300">eaten</code>, <code className="font-semibold text-purple-600 dark:text-purple-300">alive</code> + optional class columns (e.g. <code>Temp</code>, <code>Stage</code>)</span>
          </div>
        </div>
      ) : (
        /* Column Mapping & Configuration Card */
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 border border-[var(--border-color)] shadow-2xl">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-5 border-b border-[var(--border-color)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-main)] flex items-center gap-2">
                  <span>{uploadData.filename}</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold">
                    {uploadData.total_rows} rows loaded
                  </span>
                </h3>
                <p className="text-xs text-[var(--text-muted)]">Configure your experimental variables and models below</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer font-semibold"
            >
              Upload Different File
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".csv,.xlsx,.xls"
              className="hidden"
            />
          </div>

          {/* Column Selectors Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 my-6">
            {/* Density */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-main)] flex items-center justify-between">
                <span>Prey Density (N₀) <span className="text-rose-700 dark:text-rose-500">*</span></span>
              </label>
              <select
                value={densityCol}
                onChange={(e) => setDensityCol(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] font-medium focus:outline-none focus:border-indigo-500 transition-colors"
                required
              >
                {uploadData.columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="text-[11px] text-[var(--text-muted)]">Initial prey count</span>
            </div>

            {/* Eaten */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-main)] flex items-center justify-between">
                <span>Prey Eaten (Nₑ) <span className="text-rose-700 dark:text-rose-500">*</span></span>
              </label>
              <select
                value={eatenCol}
                onChange={(e) => setEatenCol(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] font-medium focus:outline-none focus:border-indigo-500 transition-colors"
                required
              >
                {uploadData.columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="text-[11px] text-[var(--text-muted)]">Number predated / eaten</span>
            </div>

            {/* Alive / Survived */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-main)] flex items-center justify-between">
                <span>Prey Alive / Survived</span>
              </label>
              <select
                value={aliveCol}
                onChange={(e) => setAliveCol(e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] font-medium focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="">[Auto-calculate: Density - Eaten]</option>
                {uploadData.columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="text-[11px] text-[var(--text-muted)]">Optional failure count</span>
            </div>

            {/* Class / Grouping Column */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[var(--text-main)] flex items-center justify-between">
                <span>Class / Treatment Column</span>
              </label>
              <select
                value={classCol || '__all__'}
                onChange={(e) => setClassCol(e.target.value === '__all__' ? null : e.target.value)}
                className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-xl px-3 py-2 text-sm text-[var(--text-main)] font-medium focus:outline-none focus:border-indigo-500 transition-colors"
              >
                <option value="__all__">None (Single Combined Group)</option>
                {uploadData.columns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <span className="text-[11px] text-[var(--text-muted)]">e.g. Temp, Stage, Species</span>
            </div>
          </div>

          {/* Advanced Settings Accordion */}
          <div className="border-t border-[var(--border-color)] pt-4">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="flex items-center gap-2 text-xs font-semibold text-[var(--text-muted)] hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors cursor-pointer mb-4"
            >
              <Sliders className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-500" />
              <span>{showAdvanced ? 'Hide Advanced Options' : 'Show Advanced Settings (Duration T, Bootstrap Replicates, Model Suite)'}</span>
            </button>

            {showAdvanced && (
              <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] mb-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[var(--text-main)] mb-1">
                      Experimental Time T (Days / Time units)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={timeT}
                      onChange={(e) => setTimeT(parseFloat(e.target.value) || 1.0)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-sm text-[var(--text-main)] font-medium"
                    />
                    <span className="text-[10px] text-[var(--text-muted)]">Default: 1.0 (e.g. 24h/24h = 1 day)</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--text-main)] mb-1">
                      Bootstrap Replicates (n_boot)
                    </label>
                    <input
                      type="number"
                      value={nBoot}
                      onChange={(e) => setNBoot(parseInt(e.target.value) || 999)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-sm text-[var(--text-main)] font-medium"
                    />
                    <span className="text-[10px] text-[var(--text-muted)]">Empirical 95% CIs (default: 999)</span>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[var(--text-main)] mb-1">
                      Random Seed
                    </label>
                    <input
                      type="number"
                      value={seed}
                      onChange={(e) => setSeed(parseInt(e.target.value) || 123)}
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] rounded-lg px-3 py-1.5 text-sm text-[var(--text-main)] font-medium"
                    />
                    <span className="text-[10px] text-[var(--text-muted)]">For reproducible bootstrapping</span>
                  </div>
                </div>

                {/* Model Suite Selection */}
                <div>
                  <label className="block text-xs font-bold text-[var(--text-main)] mb-2">
                    Models to Fit & Compare (Table 4 Model Selection)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'rogersII', name: "Rogers' Type II (Non-Replacement)" },
                      { id: 'hollingsII', name: "Holling's Type II (Replacement)" },
                      { id: 'typeI', name: "Type I (Linear)" },
                      { id: 'hassIII', name: "Hassell's Type III" },
                      { id: 'hassIIInr', name: "Hassell's Type III (Non-Replacement)" },
                    ].map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => toggleModel(m.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          selectedModels.includes(m.id)
                            ? 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/50 dark:bg-indigo-600/30'
                            : 'bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-main)]'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Action Submit */}
          <div className="flex items-center justify-end pt-4 border-t border-[var(--border-color)]">
            <button
              type="submit"
              disabled={isLoading}
              className="flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-indigo-600 via-indigo-500 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Fitting Models & Bootstrapping (n={nBoot})...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Run Functional Response Analysis</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
