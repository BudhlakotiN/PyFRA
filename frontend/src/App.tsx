import { useState, useEffect } from 'react';
import axios from 'axios';
import confetti from 'canvas-confetti';
import {
  Activity,
  Table as TableIcon,
  Target,
  GitCompare,
  Layers,
  Download,
  AlertTriangle,
  GitBranch,
  Sliders,
  Thermometer,
  Award,
  CheckSquare,
  ShieldAlert
} from 'lucide-react';

import { Header } from './components/Header';
import { FileUploader } from './components/FileUploader';
import { OverviewTab } from './components/OverviewTab';
import { PageDescriptive } from './components/PageDescriptive';
import { PageDiagnostics } from './components/PageDiagnostics';
import { Table1Logistic } from './components/Table1Logistic';
import { Table2Parameters } from './components/Table2Parameters';
import { Table3Pairwise } from './components/Table3Pairwise';
import { Table4ModelSelection } from './components/Table4ModelSelection';
import { PageGlobalFTest } from './components/PageGlobalFTest';
import { PageFactorialGLM } from './components/PageFactorialGLM';
import { PageThermalTPC } from './components/PageThermalTPC';
import { PageFRREfficiency } from './components/PageFRREfficiency';
import { PageGoodnessOfFit } from './components/PageGoodnessOfFit';
import { ExportModal } from './components/ExportModal';
import { DocModal } from './components/DocModal';
import { UploadResponse, AnalysisResponse } from './types';

type PageId =
  | 'overview'
  | 'descriptive'
  | 'diagnostics'
  | 'logistic'
  | 'rogers'
  | 'pairwise'
  | 'models'
  | 'global_f'
  | 'factorial_glm'
  | 'thermal_tpc'
  | 'frr'
  | 'goodness_of_fit';

interface NavItem {
  id: PageId;
  name: string;
  category: 'profiling' | 'functional_response' | 'advanced';
  icon: any;
  badge?: string;
}

const NAV_ITEMS: NavItem[] = [
  // 1. Data Profiling & Quality
  { id: 'overview', name: 'Overview & Balance', category: 'profiling', icon: TableIcon },
  { id: 'descriptive', name: 'Descriptive Stats', category: 'profiling', icon: TableIcon },
  { id: 'diagnostics', name: 'Diagnostics & Overdispersion', category: 'profiling', icon: ShieldAlert, badge: 'φ Index' },

  // 2. Functional Response Core
  { id: 'logistic', name: 'Table 1: Logistic Regression', category: 'functional_response', icon: Activity },
  { id: 'rogers', name: 'Table 2: Model Parameters (MLE)', category: 'functional_response', icon: Target },
  { id: 'pairwise', name: 'Table 3: Pairwise Tests', category: 'functional_response', icon: GitCompare },
  { id: 'models', name: 'Table 4: Model Selection', category: 'functional_response', icon: Layers },

  // 3. Advanced Research Analyses (advAnalysis.txt)
  { id: 'global_f', name: 'Global F-Test / LRT', category: 'advanced', icon: GitBranch, badge: 'Xue 2025' },
  { id: 'factorial_glm', name: 'Factorial GLM', category: 'advanced', icon: Sliders, badge: 'Feng 2018' },
  { id: 'thermal_tpc', name: 'Thermal TPC & Topt', category: 'advanced', icon: Thermometer, badge: 'Wang 2019' },
  { id: 'frr', name: 'FRR Efficiency Index', category: 'advanced', icon: Award, badge: 'Xue 2025' },
  { id: 'goodness_of_fit', name: 'χ² Goodness-of-Fit', category: 'advanced', icon: CheckSquare, badge: 'Wang 2019' }
];

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('pyfrair_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [uploadData, setUploadData] = useState<UploadResponse | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [activePage, setActivePage] = useState<PageId>('rogers');
  const [activeCategory, setActiveCategory] = useState<'profiling' | 'functional_response' | 'advanced'>('functional_response');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isDocModalOpen, setIsDocModalOpen] = useState<boolean>(false);

  // Sync theme with HTML root class & localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
    localStorage.setItem('pyfrair_theme', theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // 1-Click Sample Dataset Loader
  const handleLoadSample = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await axios.get<UploadResponse>('/api/sample-data');
      setUploadData(res.data);
      // Automatically trigger analysis on sample data
      await handleRunAnalysis({
        density_col: res.data.detection.density_col || 'density',
        eaten_col: res.data.detection.eaten_col || 'eaten',
        alive_col: res.data.detection.alive_col || 'alive',
        class_col: res.data.detection.class_col || 'Temp',
        time_T: 1.0,
        n_boot: 999,
        seed: 123,
        selected_models: ['typeI', 'rogersII', 'hollingsII', 'hassIII', 'hassIIInr']
      }, res.data.raw_data);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || "Failed to load sample dataset.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await axios.post<UploadResponse>('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadData(res.data);
      setAnalysis(null);
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || "Failed to upload and parse file.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRunAnalysis = async (
    config: {
      density_col: string;
      eaten_col: string;
      alive_col: string;
      class_col: string | null;
      time_T: number;
      n_boot: number;
      seed: number;
      selected_models: string[];
    },
    customRawData?: any[]
  ) => {
    const rawData = customRawData || uploadData?.raw_data;
    if (!rawData) {
      setErrorMessage("No dataset available to analyze.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await axios.post<AnalysisResponse>('/api/analyze', {
        data: rawData,
        ...config
      });

      setAnalysis(res.data);
      setActiveCategory('functional_response');
      setActivePage('rogers'); // Jump to Table 2 (Rogers parameters) on success

      // Trigger celebratory confetti
      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.7 }
      });
    } catch (err: any) {
      setErrorMessage(err.response?.data?.detail || "Analysis failed. Please check your column mappings.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalysisUpdated = (partial: Partial<AnalysisResponse>) => {
    setAnalysis(prev => prev ? { ...prev, ...partial } : null);
  };

  const handleReset = () => {
    setUploadData(null);
    setAnalysis(null);
    setErrorMessage(null);
    setActiveCategory('functional_response');
    setActivePage('rogers');
  };

  const handleCategoryChange = (cat: 'profiling' | 'functional_response' | 'advanced') => {
    setActiveCategory(cat);
    const itemsInCat = NAV_ITEMS.filter(item => item.category === cat);
    if (itemsInCat.length > 0 && !itemsInCat.some(item => item.id === activePage)) {
      setActivePage(itemsInCat[0].id);
    }
  };

  const visibleNavItems = NAV_ITEMS.filter(item => item.category === activeCategory);

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)] flex flex-col selection:bg-indigo-500 selection:text-white transition-colors duration-300">
      {/* Top Header */}
      <Header
        onLoadSample={handleLoadSample}
        isLoading={isLoading}
        hasData={!!uploadData}
        onReset={handleReset}
        onOpenDocModal={() => setIsDocModalOpen(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Error Alert */}
        {errorMessage && (
          <div className="glass-card rounded-2xl p-4 border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs flex items-center justify-between gap-3 animate-shake">
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-700 dark:text-rose-400 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-rose-700 dark:text-rose-400 hover:text-rose-900 dark:hover:text-white font-bold px-2 py-1"
            >
              ✕
            </button>
          </div>
        )}

        {/* Uploader & Variable Mapper */}
        <FileUploader
          onFileUpload={handleFileUpload}
          uploadData={uploadData}
          onRunAnalysis={(cfg) => handleRunAnalysis(cfg)}
          isLoading={isLoading}
        />

        {/* Results Workspace */}
        {analysis && uploadData && (
          <div className="space-y-6 animate-fadeIn">
            {/* Top Workspace Controls: Category Filter + Export Button */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-[var(--bg-card)] p-3 rounded-2xl border border-[var(--border-color)] backdrop-blur-md sticky top-16 z-30 shadow-xl">
              {/* Category Segmented Control */}
              <div className="flex items-center gap-1.5 p-1 bg-[var(--bg-subtle)] rounded-xl border border-[var(--border-color)] w-full md:w-auto overflow-x-auto">
                <button
                  onClick={() => handleCategoryChange('profiling')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeCategory === 'profiling'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                >
                  Data Profiling
                </button>
                <button
                  onClick={() => handleCategoryChange('functional_response')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeCategory === 'functional_response'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                >
                  Functional Response (Core)
                </button>
                <button
                  onClick={() => handleCategoryChange('advanced')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${activeCategory === 'advanced'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-main)]'
                    }`}
                >
                  Advanced Ecological Analyses
                </button>
              </div>

              {/* Export Trigger */}
              <button
                onClick={() => setIsExportModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/25 hover:border-emerald-400 transition-all cursor-pointer shadow-sm w-full md:w-auto justify-center whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>Export Word (.docx) & CSVs</span>
              </button>
            </div>

            {/* Analysis Pages Navigation Bar (Click on any analysis page to view and run it with its dedicated graphs) */}
            <div className="bg-[var(--bg-card)] p-2 rounded-2xl border border-[var(--border-color)]">
              <div className="flex flex-wrap gap-1.5">
                {visibleNavItems.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activePage === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActivePage(tab.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer relative ${isActive
                          ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-600/30'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-subtle)]'
                        }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.name}</span>
                      {tab.badge && (
                        <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-extrabold uppercase tracking-wider ${isActive
                            ? 'bg-white/20 text-white'
                            : 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-400'
                          }`}>
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Analysis Pages (Each page runs that analysis and presents results with its own dedicated graphs & plots) */}
            <div className="transition-all duration-300">
              {activePage === 'overview' && (
                <OverviewTab analysis={analysis} uploadData={uploadData} />
              )}
              {activePage === 'descriptive' && (
                <PageDescriptive
                  data={analysis.basic_descriptive}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'diagnostics' && (
                <PageDiagnostics
                  data={analysis.advanced_diagnostics}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'logistic' && (
                <Table1Logistic
                  data={analysis.table1_logistic}
                  plotData={analysis.plot_data}
                  classes={analysis.classes}
                  theme={theme}
                />
              )}
              {activePage === 'rogers' && (
                <Table2Parameters
                  data={analysis.table2_parameters}
                  allModels={analysis.table2_all_models}
                  plotData={analysis.plot_data}
                  classes={analysis.classes}
                  theme={theme}
                />
              )}
              {activePage === 'pairwise' && (
                <Table3Pairwise
                  data={analysis.table3_pairwise}
                  allModels={analysis.table3_all_models}
                  theme={theme}
                />
              )}
              {activePage === 'models' && (
                <Table4ModelSelection
                  data={analysis.table4_models}
                  classes={analysis.classes}
                  plotData={analysis.plot_data}
                  theme={theme}
                />
              )}
              {activePage === 'global_f' && (
                <PageGlobalFTest
                  data={analysis.global_f_test}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'factorial_glm' && (
                <PageFactorialGLM
                  data={analysis.factorial_glm}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'thermal_tpc' && (
                <PageThermalTPC
                  data={analysis.thermal_tpc}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'frr' && (
                <PageFRREfficiency
                  data={analysis.frr_analysis}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
              {activePage === 'goodness_of_fit' && (
                <PageGoodnessOfFit
                  data={analysis.goodness_of_fit}
                  uploadData={uploadData}
                  analysis={analysis}
                  onAnalysisUpdated={handleAnalysisUpdated}
                  theme={theme}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-color)] bg-[var(--bg-card)] py-6 text-center text-xs text-[var(--text-muted)] mt-auto">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>PyFrair Web • Functional Response Analysis Platform • v2.0</span>
        </div>
      </footer>

      {/* Modals */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        analysis={analysis!}
      />

      <DocModal
        isOpen={isDocModalOpen}
        onClose={() => setIsDocModalOpen(false)}
      />
    </div>
  );
}

export default App;
