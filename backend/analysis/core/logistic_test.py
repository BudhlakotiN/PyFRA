"""
Logistic regression tests (linear & polynomial GLM) for Type II vs Type III determination.
"""

import numpy as np
import statsmodels.api as sm


class FRTestResult:
    """Container holding results from logistic regression functional response test."""

    def __init__(self, modT2, modT3, response_type, description):
        self.modT2 = modT2
        self.modT3 = modT3
        self.response_type = response_type
        self.description = description

    def summary(self):
        t2_coef = self.modT2.params
        t2_bse = self.modT2.bse
        t2_p = self.modT2.pvalues
        has_lin = len(t2_coef) > 1
        has_poly = self.modT3 is not None and len(self.modT3.params) > 2

        r2_mcfadden = (
            1.0 - (self.modT2.deviance / self.modT2.null_deviance)
            if self.modT2.null_deviance > 0
            else 0.0
        )

        return {
            "response_type": self.response_type,
            "description": self.description,
            "mcfadden_r2": r2_mcfadden,
            "linear_intercept": t2_coef[0],
            "linear_intercept_se": t2_bse[0],
            "linear_intercept_p": t2_p[0],
            "linear_coef": t2_coef[1] if has_lin else np.nan,
            "linear_coef_se": t2_bse[1] if has_lin else np.nan,
            "linear_coef_p": t2_p[1] if has_lin else np.nan,
            "poly_linear_coef": self.modT3.params[1] if has_poly else np.nan,
            "poly_linear_p": self.modT3.pvalues[1] if has_poly else np.nan,
            "poly_quad_coef": self.modT3.params[2] if has_poly else np.nan,
            "poly_quad_p": self.modT3.pvalues[2] if has_poly else np.nan,
        }

    def __repr__(self):
        s = "FUNCTIONAL RESPONSE TEST\n\n"
        s += f"Determined Type: {self.response_type}\n"
        s += f"Description:     {self.description}\n\n"
        s += "Type-II Logistic Regression [eaten/alive ~ density]:\n"
        s += self.modT2.summary().as_text()
        if self.modT3 is not None:
            s += "\n\nType-III Polynomial Logistic Regression [eaten/alive ~ density + density^2]:\n"
            s += self.modT3.summary().as_text()
        else:
            s += "\n\nType-III Polynomial Logistic Regression: Not fitted (fewer than 3 unique densities).\n"
        return s


def frair_test(data, density_col="density", eaten_col="eaten", alive_col="alive"):
    """
    Perform logistic regression tests to determine whether predation follows
    a Type II (declining proportion) or Type III (accelerating then declining) response.
    Mirrors R frair::frair_test.
    """
    density = np.asarray(data[density_col], dtype=float)
    eaten = np.asarray(data[eaten_col], dtype=float)
    if alive_col in data.columns:
        alive = np.asarray(data[alive_col], dtype=float)
    else:
        alive = density - eaten

    if len(density) == 0:
        raise ValueError("Cannot run frair_test on an empty dataset.")

    y_mat = np.column_stack([eaten, alive])
    n_unique_dens = len(np.unique(density))

    if n_unique_dens < 2:
        X_const = np.ones((len(density), 1), dtype=float)
        modT2 = sm.GLM(y_mat, X_const, family=sm.families.Binomial()).fit()
        modT3 = None
        response_type = "Indeterminate (Constant Density)"
        description = (
            f"Only {n_unique_dens} unique prey density present in this group; "
            "at least 2 distinct densities are required to fit the linear logistic slope."
        )
        return FRTestResult(modT2, modT3, response_type, description)

    X_lin = np.column_stack([np.ones_like(density), density])
    modT2 = sm.GLM(y_mat, X_lin, family=sm.families.Binomial()).fit()

    b1_lin = modT2.params[1]
    p_lin = modT2.pvalues[1]

    if n_unique_dens >= 3:
        X_poly = np.column_stack([np.ones_like(density), density, density**2])
        modT3 = sm.GLM(y_mat, X_poly, family=sm.families.Binomial()).fit()
        b1_poly = modT3.params[1]
        p1_poly = modT3.pvalues[1]
        b2_poly = modT3.params[2]
        p2_poly = modT3.pvalues[2]
    else:
        modT3 = None
        b1_poly = np.nan
        p1_poly = np.nan
        b2_poly = np.nan
        p2_poly = np.nan

    if b1_lin < 0 and p_lin < 0.05:
        response_type = "Type II"
        description = "Significantly negative linear coefficient (P < 0.05): Proportion eaten decreases monotonically with prey density."
    elif modT3 is not None and b1_poly > 0 and p1_poly < 0.05 and b2_poly < 0 and p2_poly < 0.05:
        response_type = "Type III"
        description = "Significantly positive linear and negative quadratic coefficients (P < 0.05): Proportion eaten is dome-shaped (accelerating then declining)."
    else:
        response_type = "Indeterminate / Type II (Linear negative trend)"
        description = f"Linear coefficient: {b1_lin:.4f} (p={p_lin:.4f})."

    return FRTestResult(modT2, modT3, response_type, description)
