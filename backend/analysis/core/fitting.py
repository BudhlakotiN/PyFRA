"""
Non-linear Maximum Likelihood Estimation (MLE) fitting and AIC model selection.
"""

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.stats import norm

from backend.analysis.core.likelihood import binomial_nll, compute_numerical_hessian
from backend.analysis.core.models import (
    hassIII_fun,
    hassIIInr_fun,
    hollingsII_fun,
    rogersII_fun,
    typeI_fun,
)

MODEL_SPECS = {
    "typeI": {
        "param_names": ["a"],
        "default_start": [0.5],
        "func": typeI_fun,
        "is_valid": lambda p: p[0] > 0,
    },
    "rogersII": {
        "param_names": ["a", "h"],
        "default_start": [0.5, 0.08],
        "func": rogersII_fun,
        "is_valid": lambda p: p[0] > 0 and p[1] > 0,
    },
    "hollingsII": {
        "param_names": ["a", "h"],
        "default_start": [0.5, 0.08],
        "func": hollingsII_fun,
        "is_valid": lambda p: p[0] > 0 and p[1] > 0,
    },
    "hassIII": {
        "param_names": ["b", "c", "h"],
        "default_start": [0.05, 0.1, 0.1],
        "func": hassIII_fun,
        "is_valid": lambda p: p[0] > 0 and p[1] >= 0 and p[2] > 0,
    },
    "hassIIInr": {
        "param_names": ["b", "c", "h"],
        "default_start": [0.05, 0.1, 0.1],
        "func": hassIIInr_fun,
        "is_valid": lambda p: p[0] > 0 and p[1] >= 0 and p[2] > 0,
    },
}


class FRFitResult:
    """Container class for functional response curve fit results."""

    def __init__(
        self,
        model_name,
        params,
        param_names,
        se,
        z_values,
        p_values,
        cov_matrix,
        nll,
        aic,
        bic,
        df_model,
        nobs,
        X,
        Y,
        T,
        raw_opt_res,
    ):
        self.model_name = model_name
        self.params = dict(zip(param_names, params))
        self.param_names = param_names
        self.param_values = params
        self.se = dict(zip(param_names, se))
        self.se_values = se
        self.z_values = dict(zip(param_names, z_values))
        self.p_values = dict(zip(param_names, p_values))
        self.cov_matrix = cov_matrix
        self.nll = nll
        self.minus2ll = 2.0 * nll
        self.aic = aic
        self.bic = bic
        self.df_model = df_model
        self.nobs = nobs
        self.X = X
        self.Y = Y
        self.T = T
        self.raw_opt_res = raw_opt_res

    def predict(self, X_eval=None):
        """Evaluate the fitted functional response curve at X_eval."""
        if X_eval is None:
            X_eval = self.X
        X_eval = np.asarray(X_eval, dtype=float)

        spec = MODEL_SPECS.get(self.model_name)
        if spec is None:
            raise ValueError(f"Unknown model: {self.model_name}")
        args = [self.params[p] for p in spec["param_names"]]
        return spec["func"](X_eval, *args, self.T)

    def confint_wald(self, level=0.95):
        """Wald asymptotic (normal theory) confidence intervals."""
        z_crit = norm.ppf(1.0 - (1.0 - level) / 2.0)
        cis = {}
        for p in self.param_names:
            est = self.params[p]
            se = self.se[p]
            cis[p] = (est - z_crit * se, est + z_crit * se)
        return cis

    def biological_metrics(self):
        """Calculate derived biological metrics (handling capacity, clearance rate)."""
        metrics = {}
        if "h" in self.params:
            h = self.params["h"]
            metrics["handling_time"] = h
            metrics["max_feeding_rate_per_day"] = self.T / h if h > 0 else np.nan
        if "a" in self.params and "h" in self.params:
            a = self.params["a"]
            h = self.params["h"]
            metrics["attack_rate"] = a
            metrics["clearance_rate_ratio"] = a / h if h > 0 else np.nan
        return metrics

    def summary_table(self):
        rows = []
        cis = self.confint_wald(0.95)
        for p in self.param_names:
            rows.append(
                {
                    "Parameter": p,
                    "Estimate": self.params[p],
                    "Std_Error": self.se[p],
                    "z_value": self.z_values[p],
                    "p_value": self.p_values[p],
                    "Lower_95_CI": cis[p][0],
                    "Upper_95_CI": cis[p][1],
                }
            )
        return pd.DataFrame(rows)

    def __repr__(self):
        s = f"FUNCTIONAL RESPONSE FIT ({self.model_name.upper()})\n"
        s += f"{'='*55}\n"
        s += f"N observations: {self.nobs} | -2 log L: {self.minus2ll:.4f} | AIC: {self.aic:.4f}\n\n"
        s += f"{'Parameter':<10} {'Estimate':>10} {'Std. Error':>12} {'z value':>10} {'Pr(>|z|)':>12}\n"
        s += f"{'-'*55}\n"
        for p in self.param_names:
            est = self.params[p]
            se = self.se[p]
            z = self.z_values[p]
            pv = self.p_values[p]
            s += f"{p:<10} {est:>10.5f} {se:>12.5f} {z:>10.4f} {pv:>12.4e}\n"
        return s


def frair_fit(
    data,
    response="rogersII",
    density_col="density",
    eaten_col="eaten",
    start=None,
    fixed=None,
    method="Nelder-Mead",
):
    """
    Fit a functional response model using Binomial Maximum Likelihood Estimation.
    """
    spec = MODEL_SPECS.get(response)
    if spec is None:
        raise ValueError(
            f"Unknown response model: '{response}'. Choose from {list(MODEL_SPECS.keys())}"
        )

    X = np.asarray(data[density_col], dtype=float)
    Y = np.asarray(data[eaten_col], dtype=float)
    nobs = len(X)

    fixed_dict = {"T": 1.0}
    if fixed is not None:
        fixed_dict.update(fixed)
    T = fixed_dict.get("T", 1.0)

    param_names = spec["param_names"]
    default_start = spec["default_start"]
    model_func = spec["func"]
    is_valid = spec["is_valid"]

    def nll_func(params):
        if not is_valid(params):
            return 1e12
        return binomial_nll(X, Y, model_func(X, *params, T))

    init_vals = [
        start[p] if (start is not None and p in start) else default_start[idx]
        for idx, p in enumerate(param_names)
    ]

    res = minimize(
        nll_func,
        init_vals,
        method=method,
        options={"maxiter": 15000, "xatol": 1e-9, "fatol": 1e-9},
    )

    opt_params = res.x
    nll = res.fun
    k = len(opt_params)
    aic = 2.0 * k + 2.0 * nll
    bic = k * np.log(nobs) + 2.0 * nll

    H = compute_numerical_hessian(nll_func, opt_params, 1e-5)
    try:
        cov_matrix = np.linalg.inv(H)
        se = np.sqrt(np.maximum(np.diag(cov_matrix), 0.0))
    except Exception:
        cov_matrix = np.full((k, k), np.nan)
        se = np.full(k, np.nan)

    with np.errstate(divide="ignore", invalid="ignore"):
        z_values = opt_params / se
        p_values = 2.0 * (1.0 - norm.cdf(np.abs(z_values)))

    return FRFitResult(
        model_name=response,
        params=opt_params,
        param_names=param_names,
        se=se,
        z_values=z_values,
        p_values=p_values,
        cov_matrix=cov_matrix,
        nll=nll,
        aic=aic,
        bic=bic,
        df_model=k,
        nobs=nobs,
        X=X,
        Y=Y,
        T=T,
        raw_opt_res=res,
    )


def model_selection_table(data, density_col="density", eaten_col="eaten", T=1.0):
    """
    Fit Type I, Rogers II, Holling II, Hassell III, and Hassell III-NR models,
    and construct a ranked model selection table based on AIC and Akaike weights.
    """
    models = ["typeI", "rogersII", "hollingsII", "hassIII", "hassIIInr"]
    results = []

    for m in models:
        try:
            fit = frair_fit(
                data, response=m, density_col=density_col, eaten_col=eaten_col, fixed={"T": T}
            )
            results.append(
                {
                    "Model": m,
                    "K_params": fit.df_model,
                    "Minus2LogL": fit.minus2ll,
                    "AIC": fit.aic,
                    "BIC": fit.bic,
                    "Fit_Obj": fit,
                }
            )
        except Exception:
            pass

    df_ms = pd.DataFrame(results)
    min_aic = df_ms["AIC"].min()
    df_ms["Delta_AIC"] = df_ms["AIC"] - min_aic

    rel_lik = np.exp(-0.5 * df_ms["Delta_AIC"])
    df_ms["Akaike_Weight"] = rel_lik / rel_lik.sum()

    df_ms = df_ms.sort_values(by="AIC").reset_index(drop=True)
    df_ms["Rank"] = np.arange(1, len(df_ms) + 1)
    return df_ms
