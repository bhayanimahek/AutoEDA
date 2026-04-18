import pandas as pd
import numpy as np
from scipy import stats
from typing import Dict, Any, List

def analyze_univariate(df: pd.DataFrame, col_profiles: List[Dict], target_col: str = None) -> Dict[str, Any]:
    result = {}
    
    for col_info in col_profiles:
        col = col_info["name"]
        ctype = col_info["classified_type"]
        
        if col not in df.columns:
            continue
        if ctype in ["id_column", "constant"]:
            result[col] = {"skip": True, "reason": ctype, "chart_type": "none", "chart_data": {}, "stats": {}}
            continue
        
        try:
            result[col] = _analyze_column(df, col, ctype, target_col)
        except Exception as e:
            result[col] = {
                "error": str(e)[:200], "chart_type": "none", "chart_data": {}, "stats": {}
            }
    
    return result


def _analyze_column(df: pd.DataFrame, col: str, ctype: str, target_col: str = None) -> Dict:
    series = df[col]
    non_null = series.dropna()
    n = len(non_null)
    
    base = {
        "classified_type": ctype,
        "total_count": len(series),
        "non_null_count": n,
        "null_count": int(series.isnull().sum()),
        "null_pct": round(series.isnull().mean() * 100, 2),
    }

    if n == 0:
        return {**base, "chart_type": "none", "chart_data": {}, "stats": {"note": "All values are null"}}

    # ── CONTINUOUS NUMERIC ────────────────────────────────────────────────────
    if ctype in ["continuous_numeric"]:
        vals = pd.to_numeric(non_null, errors="coerce").dropna()
        vals = vals.replace([np.inf, -np.inf], np.nan).dropna()
        if len(vals) == 0:
            return {**base, "chart_type": "none", "chart_data": {}, "stats": {}}

        q1, q3 = float(vals.quantile(0.25)), float(vals.quantile(0.75))
        iqr = q3 - q1
        lower_fence = q1 - 1.5 * iqr
        upper_fence = q3 + 1.5 * iqr
        outlier_count = int(((vals < lower_fence) | (vals > upper_fence)).sum())

        # Histogram bins
        counts, bin_edges = np.histogram(vals, bins=min(30, len(vals.unique())))
        
        # KDE for overlay
        kde_x, kde_y = _compute_kde(vals)
        violin_kde_x, violin_kde_y = _compute_kde_density(vals, points=50)
        cumulative_x, cumulative_y = _compute_cumulative_distribution(vals, points=100)
        
        skewness = float(vals.skew())
        kurt = float(vals.kurtosis())
        zscore_outliers = _compute_zscore_outliers(vals)
        
        # Normality test (Shapiro on small sample, D'Agostino on larger)
        normality = _test_normality(vals)
        
        # Target relationship
        target_rel = _compute_target_relationship(df, col, target_col, "numeric")
        
        stats_dict = {
            "mean": _safe_float(vals.mean()),
            "median": _safe_float(vals.median()),
            "mode": _safe_float(vals.mode().iloc[0]) if len(vals.mode()) > 0 else None,
            "trimmed_mean": _safe_float(stats.trim_mean(vals, 0.05)) if len(vals) > 2 else _safe_float(vals.mean()),
            "std": _safe_float(vals.std()),
            "variance": _safe_float(vals.var()),
            "min": _safe_float(vals.min()),
            "max": _safe_float(vals.max()),
            "range": _safe_float(vals.max() - vals.min()),
            "p05": _safe_float(vals.quantile(0.05)),
            "p25": _safe_float(vals.quantile(0.25)),
            "p50": _safe_float(vals.quantile(0.50)),
            "p75": _safe_float(vals.quantile(0.75)),
            "p95": _safe_float(vals.quantile(0.95)),
            "iqr": _safe_float(vals.quantile(0.75) - vals.quantile(0.25)),
            "skewness": round(float(vals.skew()), 4),
            "kurtosis": round(float(vals.kurtosis()), 4),
            "cv": round(float(vals.std() / vals.mean() * 100), 2) if vals.mean() != 0 else None,
            "sum": _safe_float(vals.sum()),
            "count": int(len(vals)),
            "iqr_outlier_count": outlier_count,
            "zscore_outliers": int((((vals - vals.mean()) / vals.std()).abs() > 3).sum()) if vals.std() > 0 else 0,
            "iqr_lower_fence": _safe_float(lower_fence),
            "iqr_upper_fence": _safe_float(upper_fence),
            "skew_interpretation": (
                "Strongly right-skewed" if skewness > 1 else
                "Moderately right-skewed" if skewness > 0.5 else
                "Strongly left-skewed" if skewness < -1 else
                "Moderately left-skewed" if skewness < -0.5 else
                "Approximately symmetric"
            ),
            "transform_suggestion": (
                "Consider log transform" if skewness > 1 else
                "Consider sqrt transform" if skewness > 0.5 else
                "No transform needed" if abs(skewness) <= 0.5 else
                "Consider reflect + log transform"
            ),
            "normality": normality
        }
        
        # Box plot data
        box_data = {
            "min": _safe_float(vals.min()),
            "q1": _safe_float(q1),
            "median": _safe_float(vals.median()),
            "q3": _safe_float(q3),
            "max": _safe_float(vals.max()),
            "outliers": vals[(vals < lower_fence) | (vals > upper_fence)].sample(
                min(50, outlier_count), random_state=42
            ).tolist() if outlier_count > 0 else []
        }
        
        return {
            **base,
            "stats": stats_dict,
            "chart_type": "histogram_with_kde",
            "chart_data": {
                "histogram": {
                    "bin_edges": [round(float(x), 4) for x in bin_edges],
                    "counts": [int(x) for x in counts]
                },
                "kde": {"x": kde_x, "y": kde_y},
                "box": box_data,
                "violin_data": {
                    "q1": _safe_float(q1),
                    "q3": _safe_float(q3),
                    "median": _safe_float(vals.median()),
                    "mean": _safe_float(vals.mean()),
                    "std": _safe_float(vals.std()),
                    "kde_x": violin_kde_x,
                    "kde_y": violin_kde_y
                },
                "cumulative": {
                    "x": cumulative_x,
                    "y": cumulative_y
                },
                "zscore_outliers": zscore_outliers
            },
            "target_relationship": target_rel
        }

    # ── DISCRETE NUMERIC ─────────────────────────────────────────────────────
    elif ctype in ["discrete_numeric", "binary_numeric"]:
        vals = pd.to_numeric(non_null, errors="coerce").dropna()
        vc = vals.value_counts().sort_index()
        
        target_rel = _compute_target_relationship(df, col, target_col, "numeric")
        
        return {
            **base,
            "stats": {
                "mean": _safe_float(vals.mean()),
                "median": _safe_float(vals.median()),
                "mode": _safe_float(vals.mode().iloc[0]) if len(vals.mode()) > 0 else None,
                "unique_count": int(vals.nunique()),
                "unique_values": sorted([_safe_float(x) for x in vals.unique().tolist()])[:20]
            },
            "chart_type": "bar",
            "chart_data": {
                "labels": [str(x) for x in vc.index.tolist()],
                "counts": [int(x) for x in vc.values.tolist()]
            },
            "target_relationship": target_rel
        }

    # ── CATEGORICAL ───────────────────────────────────────────────────────────
    elif ctype in ["categorical", "boolean"]:
        vc = non_null.astype(str).value_counts()
        top20 = vc.head(20)
        others_count = int(vc.iloc[20:].sum()) if len(vc) > 20 else 0
        
        entropy_val = float(stats.entropy(vc.values / vc.sum())) if len(vc) > 0 else 0
        balance = (
            "Well balanced" if entropy_val > 0.9 * np.log(len(vc)) else
            "Moderately imbalanced" if entropy_val > 0.5 * np.log(max(len(vc), 2)) else
            "Highly imbalanced"
        ) if len(vc) > 1 else "Single value"
        
        target_rel = _compute_target_relationship(df, col, target_col, "categorical")
        
        return {
            **base,
            "stats": {
                "unique_count": int(non_null.nunique()),
                "mode": str(vc.index[0]) if len(vc) > 0 else None,
                "mode_count": int(vc.iloc[0]) if len(vc) > 0 else 0,
                "least_common": str(vc.index[-1]) if len(vc) > 0 else None,
                "least_common_count": int(vc.iloc[-1]) if len(vc) > 0 else 0,
                "mode_pct": round(float(vc.iloc[0] / len(non_null) * 100), 2) if len(non_null) > 0 else 0,
                "entropy": round(entropy_val, 3),
                "imbalance_ratio": round(float(vc.iloc[0] / vc.iloc[-1]), 3) if len(vc) > 1 and vc.iloc[-1] > 0 else None,
                "balance_assessment": balance
            },
            "chart_type": "horizontal_bar",
            "chart_data": {
                "labels": [str(x) for x in top20.index.tolist()],
                "counts": [int(x) for x in top20.values.tolist()],
                "others_count": others_count,
                "pcts": [round(float(x / len(non_null) * 100), 1) for x in top20.values.tolist()],
                "cumulative_pct": _compute_categorical_cumulative_pct(top20.values.tolist()),
                "entropy": round(entropy_val, 3)
            },
            "target_relationship": target_rel
        }

    # ── DATETIME ──────────────────────────────────────────────────────────────
    elif ctype == "datetime":
        dt_series = pd.to_datetime(non_null, errors="coerce").dropna()
        if len(dt_series) == 0:
            return {**base, "chart_type": "none", "chart_data": {}, "stats": {}}
        
        monthly = dt_series.dt.to_period("M").value_counts().sort_index()
        year_counts = dt_series.dt.year.value_counts().sort_index()
        month_labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        month_counts = dt_series.dt.month.value_counts().sort_index()
        weekday_labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
        weekday_counts = dt_series.dt.weekday.value_counts().sort_index()

        month_count_values = [int(month_counts.get(i + 1, 0)) for i in range(12)]
        weekday_count_values = [int(weekday_counts.get(i, 0)) for i in range(7)]

        has_time_component = bool(
            (dt_series.dt.hour != 0).any() or
            (dt_series.dt.minute != 0).any() or
            (dt_series.dt.second != 0).any()
        )
        hour_chart = {}
        if has_time_component:
            hour_counts = dt_series.dt.hour.value_counts().sort_index()
            hour_chart = {
                "hour_counts": {
                    "labels": [str(int(hour)) for hour in hour_counts.index.tolist()],
                    "counts": [int(count) for count in hour_counts.values.tolist()]
                }
            }
        
        return {
            **base,
            "stats": {
                "min": str(dt_series.min()),
                "max": str(dt_series.max()),
                "range_days": int((dt_series.max() - dt_series.min()).days),
                "most_common_year": str(dt_series.dt.year.mode().iloc[0]),
                "most_common_month": dt_series.dt.month_name().mode().iloc[0],
                "most_common_weekday": dt_series.dt.day_name().mode().iloc[0]
            },
            "chart_type": "line",
            "chart_data": {
                "labels": [str(p) for p in monthly.index.tolist()],
                "counts": [int(x) for x in monthly.values.tolist()],
                "year_counts": {
                    "labels": [str(int(y)) for y in year_counts.index.tolist()],
                    "counts": [int(x) for x in year_counts.values.tolist()]
                },
                "month_counts": {
                    "labels": month_labels,
                    "counts": month_count_values
                },
                "weekday_counts": {
                    "labels": weekday_labels,
                    "counts": weekday_count_values
                },
                **hour_chart
            }
        }

    # ── HIGH CARDINALITY / FREE TEXT ─────────────────────────────────────────
    elif ctype in ["high_cardinality", "free_text"]:
        vc = non_null.astype(str).value_counts().head(10)
        return {
            **base,
            "stats": {
                "unique_count": int(non_null.nunique()),
                "uniqueness_ratio": round(float(non_null.nunique() / len(non_null)), 3) if len(non_null) > 0 else 0,
                "top_values": dict(zip(vc.index.tolist(), vc.values.tolist()))
            },
            "chart_type": "top_values_bar",
            "chart_data": {
                "labels": [str(x) for x in vc.index.tolist()],
                "counts": [int(x) for x in vc.values.tolist()]
            }
        }

    return {**base, "chart_type": "none", "chart_data": {}, "stats": {}}


def _compute_kde(vals: pd.Series, points: int = 100):
    """Compute KDE curve for histogram overlay."""
    try:
        from scipy.stats import gaussian_kde
        vals_clean = vals.dropna()
        if len(vals_clean) < 5 or vals_clean.std() == 0:
            return [], []
        kde = gaussian_kde(vals_clean)
        x_range = np.linspace(float(vals_clean.min()), float(vals_clean.max()), points)
        y_vals = kde(x_range)
        # Scale KDE to match histogram counts
        bin_width = (float(vals_clean.max()) - float(vals_clean.min())) / 30
        scale = len(vals_clean) * bin_width
        return [round(float(x), 4) for x in x_range], [round(float(y * scale), 4) for y in y_vals]
    except:
        return [], []


def _compute_kde_density(vals: pd.Series, points: int = 50):
    """Compute raw KDE density values for violin-style summaries."""
    try:
        from scipy.stats import gaussian_kde
        vals_clean = vals.dropna()
        if len(vals_clean) < 5 or vals_clean.std() == 0:
            return [], []
        kde = gaussian_kde(vals_clean)
        x_range = np.linspace(float(vals_clean.min()), float(vals_clean.max()), points)
        y_vals = kde(x_range)
        return [round(float(x), 4) for x in x_range], [round(float(y), 6) for y in y_vals]
    except:
        return [], []


def _compute_cumulative_distribution(vals: pd.Series, points: int = 100):
    """Return sampled sorted values and cumulative percentage (0-1)."""
    try:
        clean = vals.dropna().sort_values()
        if len(clean) == 0:
            return [], []

        if len(clean) <= points:
            sampled = clean.to_numpy()
            x_vals = [round(float(v), 4) for v in sampled]
            y_vals = [round(float((i + 1) / len(sampled)), 4) for i in range(len(sampled))]
            return x_vals, y_vals

        idx = np.linspace(0, len(clean) - 1, points).astype(int)
        sampled = clean.iloc[idx].to_numpy()
        x_vals = [round(float(v), 4) for v in sampled]
        y_vals = [round(float((i + 1) / len(clean)), 4) for i in idx]
        return x_vals, y_vals
    except:
        return [], []


def _compute_zscore_outliers(vals: pd.Series, threshold: float = 3.0) -> int:
    """Count outliers using absolute z-score threshold."""
    try:
        clean = vals.dropna().astype(float)
        if len(clean) < 3 or clean.std() == 0:
            return 0
        z = (clean - clean.mean()) / clean.std(ddof=0)
        return int((np.abs(z) > threshold).sum())
    except:
        return 0


def _compute_categorical_cumulative_pct(counts: List[int]) -> List[float]:
    """Compute cumulative percentage list for top categorical values."""
    try:
        if not counts:
            return []
        total = float(sum(counts))
        if total <= 0:
            return [0.0 for _ in counts]
        running = 0.0
        output = []
        for c in counts:
            running += float(c)
            output.append(round((running / total) * 100, 2))
        return output
    except:
        return []


def _test_normality(vals: pd.Series) -> Dict:
    """Test normality with appropriate test based on sample size."""
    try:
        clean = vals.dropna()
        if len(clean) < 8:
            return {"test": "none", "is_normal": None, "note": "Too few samples"}
        if len(clean) <= 5000:
            sample = clean.sample(min(200, len(clean)), random_state=42)
            stat, p = stats.shapiro(sample)
            return {"test": "shapiro-wilk", "statistic": round(float(stat), 4),
                    "p_value": round(float(p), 4), "is_normal": bool(p > 0.05)}
        else:
            stat, p = stats.normaltest(clean)
            return {"test": "dagostino-pearson", "statistic": round(float(stat), 4),
                    "p_value": round(float(p), 4), "is_normal": bool(p > 0.05)}
    except:
        return {"test": "failed", "is_normal": None}


def _compute_target_relationship(df: pd.DataFrame, col: str, target_col: str, col_type: str) -> Dict:
    """Compute how this column relates to the target variable."""
    if not target_col or target_col not in df.columns or target_col == col:
        return {}
    try:
        target = df[target_col].dropna()
        feature = df[col].dropna()
        common_idx = target.index.intersection(feature.index)
        if len(common_idx) < 10:
            return {}
        
        t = target.loc[common_idx]
        f = feature.loc[common_idx]
        
        if col_type == "numeric":
            # Point-biserial if target is binary, else Pearson
            if t.nunique() == 2:
                corr, p = stats.pointbiserialr(pd.to_numeric(t, errors="coerce").fillna(0), 
                                               pd.to_numeric(f, errors="coerce").fillna(0))
                return {"method": "point_biserial", "correlation": round(float(corr), 3), 
                        "p_value": round(float(p), 4), "significant": bool(p < 0.05)}
            else:
                corr, p = stats.pearsonr(pd.to_numeric(f, errors="coerce").fillna(f.median()),
                                          pd.to_numeric(t, errors="coerce").fillna(t.median()))
                return {"method": "pearson", "correlation": round(float(corr), 3),
                        "p_value": round(float(p), 4), "significant": bool(p < 0.05)}
        else:
            # Cramér's V for categorical
            from multivariate import _cramers_v
            v = _cramers_v(f.astype(str), t.astype(str))
            return {"method": "cramers_v", "correlation": v, "significant": v > 0.1}
    except:
        return {}


def _safe_float(val) -> Any:
    try:
        f = float(val)
        if np.isnan(f) or np.isinf(f):
            return None
        return round(f, 4)
    except:
        return None
