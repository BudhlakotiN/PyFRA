import React from 'react';
import { X, BookOpen, Sigma, Target, Layers, GitBranch, Sliders, Thermometer, Award, CheckSquare, ShieldAlert } from 'lucide-react';

interface DocModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const DocModal: React.FC<DocModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="glass-card rounded-2xl max-w-4xl w-full border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-main)] p-7 shadow-2xl relative max-h-[90vh] overflow-y-auto my-auto space-y-6">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 flex items-center justify-center">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[var(--text-main)]">Mathematical Models & Scientific Methodology Reference</h3>
            <p className="text-xs text-[var(--text-muted)]">Complete reference for all functional response and advanced ecological analyses</p>
          </div>
        </div>

        <div className="space-y-4 text-xs text-[var(--text-main)]">
          {/* Section 1 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <Sigma className="w-4 h-4" />
              <span>1. Logistic Regression & Response Type Determination (Table 1)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Fits polynomial logistic regression to distinguish Type II (monotonically declining proportion eaten) from Type III (sigmoidal/accelerating then declining) functional responses:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              logit(P) = ln(P / (1 - P)) = β₀ + β₁·N₀ + β₂·N₀²
            </div>
            <ul className="list-disc list-inside space-y-1 text-[var(--text-muted)] pl-1">
              <li><strong className="text-[var(--text-main)]">Type II:</strong> Significantly negative linear coefficient (<code>β₁ &lt; 0, P &lt; 0.05</code>).</li>
              <li><strong className="text-[var(--text-main)]">Type III:</strong> Significantly positive linear coefficient (<code>β₁ &gt; 0, P &lt; 0.05</code>) and negative quadratic coefficient (<code>β₂ &lt; 0, P &lt; 0.05</code>).</li>
            </ul>
          </div>

          {/* Section 2 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <Target className="w-4 h-4" />
              <span>2. Rogers' Type II Random Predator Equation (Table 2)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              When prey are not replaced during the trial, Rogers' non-replacement equation accounts for prey depletion using the Lambert <em>W₀</em> function:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
              Nₑ = N₀ - [ W₀( a · T_h · N₀ · exp( -a · (T - T_h · N₀) ) ) ] / ( a · T_h )
            </div>
            <ul className="list-disc list-inside space-y-1 text-[var(--text-muted)] pl-1">
              <li><strong className="text-[var(--text-main)]">a:</strong> Instantaneous search / attack rate (per day or hour).</li>
              <li><strong className="text-[var(--text-main)]">T_h:</strong> Handling time per prey item.</li>
              <li><strong className="text-[var(--text-main)]">T / T_h:</strong> Maximum daily consumption capacity.</li>
            </ul>
          </div>

          {/* Section 3 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <GitBranch className="w-4 h-4" />
              <span>3. Global Extra Sum-of-Squares F-Test & Likelihood Ratio Test (Xue et al., 2025)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Evaluates whether attack rates (<em>a</em>) or handling times (<em>T<sub>h</sub></em>) differ globally across all species or temperature treatments simultaneously by comparing a pooled single-curve model against separate unpooled curves:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-purple-700 dark:text-purple-300">
              F = [ (SS_pooled - SS_unpooled) / (df_pooled - df_unpooled) ] / [ SS_unpooled / df_unpooled ]
            </div>
            <p className="text-[var(--text-muted)]">
              A significant F-statistic (P &lt; 0.05) rejects the shared pooled curve in favor of group-specific functional response dynamics.
            </p>
          </div>

          {/* Section 4 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <Sliders className="w-4 h-4" />
              <span>4. Factorial Interaction GLM Analysis (Feng et al., 2018; Michaelides et al., 2017)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Fits Binomial Logistic GLM with interaction terms to evaluate main and interaction effects across factors:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              logit(P) = β₀ + β₁·density + β₂·treatment + β₃·(density × treatment)
            </div>
            <p className="text-[var(--text-muted)]">
              Generates a Type III Analysis of Deviance table testing whether temperature or species alter density-dependent consumption slopes.
            </p>
          </div>

          {/* Section 5 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <Thermometer className="w-4 h-4" />
              <span>5. Thermal Performance Curve (TPC) & Topt Modeling (Wang et al., 2019)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              When temperature is tested across ≥ 3 levels, non-linear thermal performance functions model how attack rate and feeding rate respond to temperature gradients to determine optimal thermal biocontrol windows:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-blue-700 dark:text-blue-300">
              y(T) = c₀ + c₁·T + c₂·T²  →  T_opt = -c₁ / (2·c₂)
            </div>
          </div>

          {/* Section 6 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <Award className="w-4 h-4" />
              <span>6. Functional Response Ratio (FRR = a / Th) Efficiency Index (Xue et al., 2025)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Computes the standardized ratio of attack rate to handling time, providing an integrated biocontrol performance index:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-amber-700 dark:text-amber-300">
              FRR = a / T_h  (Variance approximated via Delta Method)
            </div>
          </div>

          {/* Section 7 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <CheckSquare className="w-4 h-4" />
              <span>7. Observed vs Theoretical Chi-Square (χ²) Goodness-of-Fit (Wang et al., 2019)</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Validates model adequacy by testing deviation between empirical observations and Rogers Type II predictions at each density step:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-teal-700 dark:text-teal-300">
              χ² = ∑ [ (N_e,observed - N_e,expected)² / N_e,expected ]
            </div>
          </div>

          {/* Section 8 */}
          <div className="bg-[var(--bg-subtle)] rounded-xl p-4 border border-[var(--border-color)] space-y-2">
            <h4 className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5 text-sm">
              <ShieldAlert className="w-4 h-4" />
              <span>8. Binomial Overdispersion & Diagnostic Audits</span>
            </h4>
            <p className="text-[var(--text-muted)]">
              Tests the binomial variance assumption (<em>Var(Ne) = N₀ P (1 - P)</em>) and computes the dispersion index:
            </p>
            <div className="bg-[var(--bg-input)] border border-[var(--border-color)] p-2.5 rounded-lg font-mono text-[11px] font-bold text-rose-700 dark:text-rose-300">
              φ = s² / [ N₀ · P̄ · (1 - P̄) ]
            </div>
            <p className="text-[var(--text-muted)]">
              Values φ &gt; 1.2 indicate overdispersion, alerting researchers to fit Quasibinomial GLMs or incorporate random predator arena effects.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-[var(--border-color)] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors cursor-pointer shadow-md shadow-indigo-600/20"
          >
            Close Reference
          </button>
        </div>
      </div>
    </div>
  );
};
