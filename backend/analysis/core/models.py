"""
Core predation functional response equations (Type I, Holling II, Rogers II, Hassell III, Hassell III-NR).
"""

import numpy as np
from scipy.special import lambertw


def typeI_fun(X, a, T=1.0):
    """
    Type I functional response (linear without prey depletion).
    Ne = a * X * T
    """
    return a * np.asarray(X, dtype=float) * T


def hollingsII_fun(X, a, h, T=1.0):
    """
    Holling's Type II functional response (with replacement of prey).
    Ne = (a * X * T) / (1 + a * X * h)
    """
    X = np.asarray(X, dtype=float)
    return (a * X * T) / (1.0 + a * X * h)


def rogersII_fun(X, a, h, T=1.0):
    """
    Rogers' Type II functional response (random predator equation for non-replacement of prey).
    Ne = X - W0(a * h * X * exp(-a * (T - h * X))) / (a * h)
    Uses the principal branch (k=0) of the Lambert W function.
    """
    X = np.asarray(X, dtype=float)
    arg = a * h * X * np.exp(-a * (T - h * X))
    w = np.real(lambertw(arg, k=0))
    return X - w / (a * h)


def hassIII_fun(X, b, c, h, T=1.0):
    """
    Hassell's Type III functional response (with replacement).
    a = (b * X) / (1 + c * X)
    Ne = (a * X * T) / (1 + a * X * h)
    """
    X = np.asarray(X, dtype=float)
    a = (b * X) / (1.0 + c * X)
    return (a * X * T) / (1.0 + a * X * h)


def hassIIInr_fun(X, b, c, h, T=1.0):
    """
    Hassell's Type III functional response (non-replacement of prey).
    a = (b * X) / (1 + c * X)
    Ne = X - W0(a * h * X * exp(-a * (T - h * X))) / (a * h)
    """
    X = np.asarray(X, dtype=float)
    a = (b * X) / (1.0 + c * X)
    arg = a * h * X * np.exp(-a * (T - h * X))
    w = np.real(lambertw(arg, k=0))
    return X - w / (a * h)


def rogersII_diff_fun(X, grp, a, h, Da, Dh, T=1.0):
    """
    Rogers' Type II function with difference parameters for two groups (0 and 1).
    Group 0: a, h
    Group 1: a - Da, h - Dh
    """
    X = np.asarray(X, dtype=float)
    grp = np.asarray(grp, dtype=float)
    a_eff = a - Da * grp
    h_eff = h - Dh * grp
    arg = a_eff * h_eff * X * np.exp(-a_eff * (T - h_eff * X))
    w = np.real(lambertw(arg, k=0))
    return X - w / (a_eff * h_eff)
