"""
Log-likelihood and numerical Hessian utilities for Binomial MLE functional response fitting.
"""

import numpy as np
from scipy.special import gammaln


def binomial_nll(X, Y, pred):
    """
    Negative Log-Likelihood under Binomial(size=X, prob=pred/X).
    """
    X = np.asarray(X, dtype=float)
    Y = np.asarray(Y, dtype=float)
    pred = np.asarray(pred, dtype=float)

    with np.errstate(divide="ignore", invalid="ignore"):
        p = pred / X

    # Boundary / validity checks
    if np.any(np.isnan(p)) or np.any(np.iscomplex(p)) or np.any(p <= 0.0) or np.any(p >= 1.0):
        return 1e12

    # Binomial log-likelihood: log C(X, Y) + Y*log(p) + (X - Y)*log(1 - p)
    log_comb = gammaln(X + 1.0) - gammaln(Y + 1.0) - gammaln(X - Y + 1.0)
    ll = np.sum(log_comb + Y * np.log(p) + (X - Y) * np.log(1.0 - p))
    return -ll


def compute_numerical_hessian(func, x0, epsilon=1e-5, *args):
    """
    Calculate the numerical Hessian matrix of func at x0 using central differences.
    """
    n = len(x0)
    hessian = np.zeros((n, n))
    f0 = func(x0, *args)
    h = np.array([max(abs(x0[i]) * epsilon, 1e-6) for i in range(n)])

    for i in range(n):
        for j in range(i, n):
            if i == j:
                xp = np.array(x0, dtype=float)
                xm = np.array(x0, dtype=float)
                xp[i] += h[i]
                xm[i] -= h[i]
                fp = func(xp, *args)
                fm = func(xm, *args)
                hessian[i, i] = (fp - 2.0 * f0 + fm) / (h[i] ** 2)
            else:
                x_pp = np.array(x0, dtype=float)
                x_pm = np.array(x0, dtype=float)
                x_mp = np.array(x0, dtype=float)
                x_mm = np.array(x0, dtype=float)

                x_pp[i] += h[i]
                x_pp[j] += h[j]
                x_pm[i] += h[i]
                x_pm[j] -= h[j]
                x_mp[i] -= h[i]
                x_mp[j] += h[j]
                x_mm[i] -= h[i]
                x_mm[j] -= h[j]

                f_pp = func(x_pp, *args)
                f_pm = func(x_pm, *args)
                f_mp = func(x_mp, *args)
                f_mm = func(x_mm, *args)

                val = (f_pp - f_pm - f_mp + f_mm) / (4.0 * h[i] * h[j])
                hessian[i, j] = val
                hessian[j, i] = val

    return hessian
