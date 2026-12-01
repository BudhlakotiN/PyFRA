# PyFrair • Functional Response Web Application & Python Engine

A modern full-stack web application and scientific engine for **Predation Functional Response Analysis**, fully replicating and extending the R `frair` / `bbmle` packages and [FunctionalResponseAnalysis (1).R](<file:///d:/neerajsir_project/frair_package/FunctionalResponseAnalysis%20(1).R>).

---

## 🌟 Highlights

- **Backend**: **FastAPI** + **NumPy / SciPy / Statsmodels**
  - Maximum Likelihood Estimation (MLE) under Binomial error
  - Lambert $W_0$ non-replacement Rogers' equation
  - Logistic regression tests (Linear & Polynomial GLM) for Type II vs Type III determination
  - Pairwise statistical comparisons (`frair_compare` equivalent)
  - Non-parametric bootstrapping ($n_{boot} = 999$)
  - Model selection across Type I, Holling II, Rogers II, Hassell III, and Hassell III-NR
  - Automated formatted Word ([`.docx`](file:///d:/neerajsir_project/frair_package/results/ResultsFinal_Python.docx)) and CSV export
- **Frontend**: **React + Vite + TypeScript + Tailwind CSS**
  - Ultra-modern scientific glassmorphism UI with dark theme
  - Drag-and-drop ingestion of **Excel (`.xlsx`, `.xls`)** and **CSV (`.csv`)** files
  - Automatic column detection for `density`, `eaten`, `alive` and arbitrary class/grouping columns (e.g. `Temp`, `Stage`, `Species`, `Treatment`)
  - Interactive **Plotly.js** charts (Zoom, Pan, Hover tooltips, Curve toggling, High-DPI export)
  - Tabbed workspace for Overview, Table 1, Table 2, Table 3, Table 4, and Interactive Plots
  - 1-Click Sample Dataset Demo (`CombinedData.csv`)

---

## 🚀 Quick Start & How to Run

### Option 1: One-Click Web Application (Recommended)

Run the single launcher script which starts the FastAPI backend, serves the built React frontend, and opens the browser:

```bash
python run_app.py
```

Or on Windows, simply double click [`start_web_app.bat`](file:///d:/neerajsir_project/frair_package/start_web_app.bat).

Then navigate to: **`http://127.0.0.1:8000`** in your browser.

---

### Option 2: Run Frontend Development Server (Live Reload)

If modifying the React frontend:

```bash
# In terminal 1 (Backend):
uvicorn backend.main:app --reload --port 8000

# In terminal 2 (Frontend):
cd frontend
npm run dev
```

Open **`http://localhost:5173`**.

---

### Option 3: Command-Line Analysis (Headless / Python CLI)

To run the automated analysis on a CSV file and output all tables and plots directly to disk:

```bash
python FunctionalResponseAnalysis.py --data CombinedData.csv --out-dir results --nboot 999
```

---

## 📊 Summary of Analysis Modules & Output Tables

1. **Table 1: Logistic Regression (`frair_test`)**:

   - First-order ($\text{logit}(p) = \beta_0 + \beta_1 N_0$) & polynomial GLMs.
   - Determines **Type II** (significantly negative slope $\beta_1 < 0, P < 0.05$) vs **Type III** (positive linear $\beta_1 > 0$, negative quadratic $\beta_2 < 0$).
   - McFadden's pseudo-$R^2 = 1 - \frac{\text{Deviance}}{\text{Null Deviance}}$.
2. **Table 2: Rogers' Type II Parameter Estimation**:

   - Attack rate $a$ ($day^{-1}$ or $h^{-1}$)
   - Handling time $T_h$ ($days$ or $hours$)
   - Maximum potential feeding capacity ($T/T_h$ prey consumed per day)
   - Clearance rate ratio ($a/T_h$)
   - Asymptotic Wald & Empirical 95% Bootstrap Percentile Confidence Intervals
3. **Table 3: Pairwise Difference Hypothesis Testing (`frair_compare`)**:

   - Joint MLE fitting estimating $D_a = a_1 - a_2$ and $D_{T_h} = T_{h,1} - T_{h,2}$.
   - Approximate standard errors derived from numerical inverse Hessian matrix ($\mathbf{V} = \mathbf{H}^{-1}$).
   - Wald $z$-test and two-tailed $P$-values.
4. **Table 4: Multi-Model Selection (AIC Ranking)**:

   - Evaluates:
     - **Type I**: $N_e = a N_0 T$
     - **Holling's Type II**: $N_e = \frac{a N_0 T}{1 + a N_0 T_h}$
     - **Rogers' Type II**: $N_e = N_0 - \frac{W_0(a T_h N_0 e^{-a (T - T_h N_0)})}{a T_h}$
     - **Hassell's Type III**: $N_e = \frac{a N_0 T}{1 + a N_0 T_h}$ where $a = \frac{b N_0}{1 + c N_0}$
     - **Hassell's Type III (Non-Replacement)**: $N_e = N_0 - \frac{W_0(a T_h N_0 e^{-a (T - T_h N_0)})}{a T_h}$
   - Reports Log-Likelihood, $\text{AIC} = 2K - 2\ln L$, $\Delta\text{AIC}$, and Akaike weights $w_i$.

---

## 📁 Repository Structure

```
frair_package/
├── backend/
│   └── main.py                     # FastAPI backend REST API
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Header.tsx          # Top navbar & sample loader
│   │   │   ├── FileUploader.tsx    # Drag-and-drop upload & column mapper
│   │   │   ├── OverviewTab.tsx     # Dataset overview & filterable table
│   │   │   ├── Table1Logistic.tsx  # Logistic regression view
│   │   │   ├── Table2Parameters.tsx# Rogers II MLE & CIs view
│   │   │   ├── Table3Pairwise.tsx  # Pairwise differences view
│   │   │   ├── Table4ModelSelection.tsx # AIC model selection view
│   │   │   ├── InteractiveChartsTab.tsx # 4 Plotly.js charts
│   │   │   ├── ExportModal.tsx     # Word docx and CSV exporter
│   │   │   └── DocModal.tsx        # Mathematical reference modal
│   │   ├── types/index.ts          # TypeScript type definitions
│   │   ├── App.tsx                 # Main React application
│   │   └── index.css               # Glassmorphism design system
│   ├── vite.config.ts              # Vite configuration with proxy
│   └── package.json
├── functional_response.py          # Core scientific functional response library
├── FunctionalResponseAnalysis.py   # CLI analysis pipeline script
├── compare_r_and_python.py         # Side-by-side R vs Python verification
├── run_app.py                      # Single-command web app launcher
├── start_web_app.bat               # Windows batch launcher
├── CombinedData.csv                # Sample predation dataset
└── results/                        # Output figures, tables, and Word docx
```
