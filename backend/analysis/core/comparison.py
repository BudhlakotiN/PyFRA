"""
Pairwise parameter difference hypothesis testing across two fitted groups (frair_compare).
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
    rogersII_diff_fun,
    typeI_fun,
)


class FRCompareResult:
    """Container holding results from pairwise model comparisons."""

    def __init__(
        self,
        fit1,
        fit2,
        label1,
        label2,
        delta_params,
        delta_names,
        se_deltas,
        z_deltas,
        p_deltas,
        joint_nll,
    ):
        self.fit1 = fit1
        self.fit2 = fit2
        self.label1 = label1
        self.label2 = label2
        self.delta_params = dict(zip(delta_names, delta_params))
        self.delta_names = delta_names
        self.delta_values = delta_params
        self.se_deltas = dict(zip(delta_names, se_deltas))
        self.se_values = se_deltas
        self.z_deltas = dict(zip(delta_names, z_deltas))
        self.p_deltas = dict(zip(delta_names, p_deltas))
        self.joint_nll = joint_nll

    def summary_table(self):
        rows = []
        for name in self.delta_names:
            rows.append(
                {
                    "Comparison": f"{self.label1} vs {self.label2}",
                    "Parameter": name,
                    "Estimate": self.delta_params[name],
                    "Std_Error": self.se_deltas[name],
                    "z_value": self.z_deltas[name],
                    "p_value": self.p_deltas[name],
                }
            )
        return pd.DataFrame(rows)

    def __repr__(self):
        s = f"FUNCTIONAL RESPONSE COEFFICIENT TEST ({self.label1} vs {self.label2})\n"
        s += f"{'='*60}\n"
        s += f"Test: {self.label1} - {self.label2}\n\n"
        s += f"{'Parameter':<10} {'Estimate':>12} {'Std. Error':>12} {'z value':>10} {'Pr(>|z|)':>12}\n"
        s += f"{'-'*60}\n"
        for name in self.delta_names:
            est = self.delta_params[name]
            se = self.se_deltas[name]
            z = self.z_deltas[name]
            p = self.p_deltas[name]
            s += f"{name:<10} {est:>12.5f} {se:>12.5f} {z:>10.4f} {p:>12.4e}\n"
        return s


def frair_compare(fit1, fit2, label1="Group 1", label2="Group 2"):
    """
    Simultaneously refit the functional response model across two datasets
    to test the null hypothesis that parameter differences equal zero.
    Mirrors R frair::frair_compare.
    """
    if fit1.model_name != fit2.model_name:
        raise ValueError(
            f"Both fits must have same model response (got '{fit1.model_name}' and '{fit2.model_name}')."
        )

    X1, Y1 = fit1.X, fit1.Y
    X2, Y2 = fit2.X, fit2.Y
    T = fit1.T

    X_comb = np.concatenate([X1, X2])
    Y_comb = np.concatenate([Y1, Y2])
    grp = np.concatenate([np.zeros(len(X1)), np.ones(len(X2))])

    if fit1.model_name == "rogersII":
        delta_names = ["Da", "Dh"]
        full_param_names = ["a", "h", "Da", "Dh"]
        start = [
            (fit1.params["a"] + fit2.params["a"]) / 2.0,
            (fit1.params["h"] + fit2.params["h"]) / 2.0,
            0.0,
            0.0,
        ]

        def joint_nll(params):
            a, h, Da, Dh = params
            a_eff = a - Da * grp
            h_eff = h - Dh * grp
            if np.any(a_eff <= 0) or np.any(h_eff <= 0):
                return 1e12
            pred = rogersII_diff_fun(X_comb, grp, a, h, Da, Dh, T)
            return binomial_nll(X_comb, Y_comb, pred)

    elif fit1.model_name == "hollingsII":
        delta_names = ["Da", "Dh"]
        full_param_names = ["a", "h", "Da", "Dh"]
        start = [
            (fit1.params["a"] + fit2.params["a"]) / 2.0,
            (fit1.params["h"] + fit2.params["h"]) / 2.0,
            0.0,
            0.0,
        ]

        def joint_nll(params):
            a, h, Da, Dh = params
            a_eff = a - Da * grp
            h_eff = h - Dh * grp
            if np.any(a_eff <= 0) or np.any(h_eff <= 0):
                return 1e12
            pred = hollingsII_fun(X_comb, a_eff, h_eff, T)
            return binomial_nll(X_comb, Y_comb, pred)

    elif fit1.model_name == "typeI":
        delta_names = ["Da"]
        full_param_names = ["a", "Da"]
        start = [(fit1.params["a"] + fit2.params["a"]) / 2.0, 0.0]

        def joint_nll(params):
            a, Da = params
            a_eff = a - Da * grp
            if np.any(a_eff <= 0):
                return 1e12
            pred = typeI_fun(X_comb, a_eff, T)
            return binomial_nll(X_comb, Y_comb, pred)

    elif fit1.model_name in ("hassIII", "hassIIInr"):
        delta_names = ["Db", "Dc", "Dh"]
        full_param_names = ["b", "c", "h", "Db", "Dc", "Dh"]
        start = [
            (fit1.params["b"] + fit2.params["b"]) / 2.0,
            (fit1.params["c"] + fit2.params["c"]) / 2.0,
            (fit1.params["h"] + fit2.params["h"]) / 2.0,
            0.0,
            0.0,
            0.0,
        ]
        model_fun = hassIII_fun if fit1.model_name == "hassIII" else hassIIInr_fun

        def joint_nll(params):
            b, c, h, Db, Dc, Dh = params
            b_eff = b - Db * grp
            c_eff = c - Dc * grp
            h_eff = h - Dh * grp
            if np.any(b_eff <= 0) or np.any(c_eff < 0) or np.any(h_eff <= 0):
                return 1e12
            pred = model_fun(X_comb, b_eff, c_eff, h_eff, T)
            return binomial_nll(X_comb, Y_comb, pred)

    else:
        raise NotImplementedError(
            f"Pairwise comparison for model '{fit1.model_name}' is not yet implemented."
        )

    res = minimize(
        joint_nll,
        start,
        method="Nelder-Mead",
        options={"maxiter": 20000, "xatol": 1e-9, "fatol": 1e-9},
    )

    H = compute_numerical_hessian(joint_nll, res.x, 1e-5)
    try:
        cov_matrix = np.linalg.inv(H)
        se_all = np.sqrt(np.maximum(np.diag(cov_matrix), 0.0))
    except Exception:
        se_all = np.full(len(full_param_names), np.nan)

    delta_indices = [full_param_names.index(d) for d in delta_names]
    delta_estimates = res.x[delta_indices]
    se_deltas = se_all[delta_indices]

    with np.errstate(divide="ignore", invalid="ignore"):
        z_deltas = delta_estimates / se_deltas
        p_deltas = 2.0 * (1.0 - norm.cdf(np.abs(z_deltas)))

    return FRCompareResult(
        fit1=fit1,
        fit2=fit2,
        label1=label1,
        label2=label2,
        delta_params=delta_estimates,
        delta_names=delta_names,
        se_deltas=se_deltas,
        z_deltas=z_deltas,
        p_deltas=p_deltas,
        joint_nll=res.fun,
    )
