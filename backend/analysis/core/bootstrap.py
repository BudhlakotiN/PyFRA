"""
Non-parametric bootstrapping and empirical confidence intervals (frair_boot).
"""

import numpy as np
import pandas as pd
from scipy.optimize import minimize

from backend.analysis.core.fitting import MODEL_SPECS
from backend.analysis.core.likelihood import binomial_nll


class FRBootResult:
    """Container holding results from non-parametric bootstrapping."""

    def __init__(self, original_fit, boot_matrix, param_names, n_boot, seed=None):
        self.original_fit = original_fit
        self.boot_matrix = boot_matrix
        self.param_names = param_names
        self.n_boot = n_boot
        self.seed = seed
        self.boot_df = pd.DataFrame(boot_matrix, columns=param_names)

    def confint(self, level=0.95):
        """Calculate empirical percentile confidence intervals."""
        alpha = (1.0 - level) / 2.0
        low_pct = alpha * 100.0
        high_pct = (1.0 - alpha) * 100.0

        cis = {}
        for p in self.param_names:
            vals = self.boot_df[p].dropna().values
            if len(vals) == 0:
                cis[p] = (np.nan, np.nan)
            else:
                cis[p] = (np.percentile(vals, low_pct), np.percentile(vals, high_pct))
        return cis

    def summary_table(self, level=0.95):
        cis = self.confint(level)
        rows = []
        for p in self.param_names:
            vals = self.boot_df[p].dropna().values
            rows.append(
                {
                    "Parameter": p,
                    "Original": self.original_fit.params[p],
                    "Boot_Mean": np.mean(vals) if len(vals) > 0 else np.nan,
                    "Boot_SE": np.std(vals, ddof=1) if len(vals) > 1 else np.nan,
                    "Boot_Bias": (np.mean(vals) - self.original_fit.params[p])
                    if len(vals) > 0
                    else np.nan,
                    "Lower_CI": cis[p][0],
                    "Upper_CI": cis[p][1],
                }
            )
        return pd.DataFrame(rows)

    def __repr__(self):
        s = f"BOOTSTRAP FUNCTIONAL RESPONSE SUMMARY (nboot = {self.n_boot})\n"
        s += f"{'='*65}\n"
        s += f"{'Parameter':<10} {'Original':>10} {'Boot Mean':>12} {'Boot SE':>10} {'95% CI (Lower, Upper)':>22}\n"
        s += f"{'-'*65}\n"
        cis = self.confint(0.95)
        for p in self.param_names:
            vals = self.boot_df[p].dropna().values
            orig = self.original_fit.params[p]
            bm = np.mean(vals)
            bse = np.std(vals, ddof=1)
            ci_str = f"[{cis[p][0]:.4f}, {cis[p][1]:.4f}]"
            s += f"{p:<10} {orig:>10.4f} {bm:>12.4f} {bse:>10.4f} {ci_str:>22}\n"
        return s


def frair_boot(frfit, nboot=999, seed=123):
    """
    Perform non-parametric bootstrap resampling on the dataset and refit the model.
    Mirrors R frair::frair_boot.
    """
    if seed is not None:
        np.random.seed(seed)

    X = frfit.X
    Y = frfit.Y
    n = len(X)
    T = frfit.T
    model_name = frfit.model_name
    if model_name not in ("rogersII", "hollingsII", "typeI"):
        raise NotImplementedError(f"Bootstrapping for '{model_name}' not implemented.")

    spec = MODEL_SPECS[model_name]
    model_func = spec["func"]
    is_valid = spec["is_valid"]
    param_names = frfit.param_names
    init_start = [frfit.params[p] for p in param_names]

    boot_rows = []
    for _ in range(nboot):
        idx = np.random.choice(n, size=n, replace=True)
        X_b = X[idx]
        Y_b = Y[idx]

        def boot_nll(params):
            if not is_valid(params):
                return 1e12
            return binomial_nll(X_b, Y_b, model_func(X_b, *params, T))

        res_b = minimize(
            boot_nll,
            init_start,
            method="Nelder-Mead",
            options={"maxiter": 3000, "xatol": 1e-6, "fatol": 1e-6},
        )

        if res_b.success and np.all(res_b.x > 0) and res_b.fun < 1e9:
            boot_rows.append(res_b.x)
        else:
            boot_rows.append(np.full(len(param_names), np.nan))

    return FRBootResult(
        original_fit=frfit,
        boot_matrix=np.array(boot_rows),
        param_names=param_names,
        n_boot=nboot,
        seed=seed,
    )
