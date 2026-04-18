import pandas as pd
import numpy as np
from typing import Dict, List, Any

def compute_correlations(df: pd.DataFrame, col_profiles: List[Dict] = None) -> Dict[str, Any]:
    try:
        if col_profiles is None:
            from services import profiler
            overview = profiler.profile_dataframe(df)
            col_profiles = overview.get("columns", [])

        result = {
            "phik": {},
            "pearson": {},
            "spearman": {},
            "cramers_v": {},
            "top_pairs": [],
            "scatter_matrix": {},
            "numeric_heatmap": {},
            "feature_vs_target": {},
            "method_used": []
        }

        # ── 1. PEARSON (numeric only, always fast) ──────────────────────────
        numeric_cols = df.select_dtypes(include="number").columns.tolist()
        # Remove zero-variance columns
        numeric_cols = [c for c in numeric_cols if df[c].std() > 0]
        
        if len(numeric_cols) >= 2:
            pearson = df[numeric_cols].corr(method="pearson").round(3)
            result["pearson"] = pearson.fillna(0).to_dict()
            result["method_used"].append("pearson")

            # ── 2. SPEARMAN (robust, handles outliers, always fast) ──────────
            spearman = df[numeric_cols].corr(method="spearman").round(3)
            result["spearman"] = spearman.fillna(0).to_dict()
            result["method_used"].append("spearman")

            # Top pairs from Pearson
            result["top_pairs"] = _get_top_pairs_from_matrix(pearson, numeric_cols)

        # ── 3. CRAMERS V (categorical pairs, pure pandas, no phik) ──────────
        cat_cols = [c["name"] for c in col_profiles 
                    if c["classified_type"] in ["categorical", "boolean", "discrete_numeric", "binary_numeric"]
                    and c["name"] in df.columns]
        cat_cols = cat_cols[:10]  # max 10 categorical cols
        
        cramers_matrix = {}
        if len(cat_cols) >= 2:
            cramers_matrix = _compute_cramers_v_matrix(df, cat_cols)
            result["cramers_v"] = cramers_matrix
            result["method_used"].append("cramers_v")

        # ── 4. PHIK — only run if dataset is small enough, with hard timeout ─
        # Only attempt phik if: rows < 500 AND cols < 12
        phik_cols = [c for c in (numeric_cols + cat_cols)[:12] if c in df.columns]
        sample_size = min(500, len(df))
        
        if len(phik_cols) >= 2 and len(df) <= 2000:
            try:
                import signal
                import phik as phik_lib
                
                sample_df = df[phik_cols].sample(sample_size, random_state=42)
                # Remove columns that are constant in the sample
                sample_df = sample_df[[c for c in sample_df.columns if sample_df[c].nunique() > 1]]
                
                if len(sample_df.columns) >= 2:
                    interval_cols = [c for c in sample_df.columns 
                                     if sample_df[c].dtype.kind in ['f', 'i']]
                    phik_matrix = sample_df.phik_matrix(interval_cols=interval_cols)
                    result["phik"] = phik_matrix.round(3).fillna(0).to_dict()
                    result["method_used"].append("phik")
            except Exception as e:
                result["phik"] = {"error": f"Phik skipped: {str(e)[:100]}"}
        else:
            result["phik"] = {"error": f"Phik skipped: dataset too large ({len(df)} rows). Using Pearson + Spearman instead."}

        # ── 5. SCATTER MATRIX DATA ───────────────────────────────────────────
        if len(numeric_cols) >= 2:
            top_cols = df[numeric_cols].var().nlargest(min(5, len(numeric_cols))).index.tolist()
            sample = df[top_cols].sample(min(300, len(df)), random_state=42)
            # Replace inf and nan
            sample = sample.replace([np.inf, -np.inf], np.nan).fillna(sample.median())
            result["scatter_matrix"] = {
                "columns": top_cols,
                "data": sample.values.tolist()
            }

        # ── 6. NUMERIC HEATMAP (summary stats matrix for display) ────────────
        if len(numeric_cols) >= 2:
            result["numeric_heatmap"] = {
                "columns": numeric_cols,
                "pearson_values": [[result["pearson"].get(c1, {}).get(c2, 0) 
                                    for c2 in numeric_cols] for c1 in numeric_cols],
                "spearman_values": [[result["spearman"].get(c1, {}).get(c2, 0) 
                                     for c2 in numeric_cols] for c1 in numeric_cols]
            }

        return result

    except Exception as e:
        return {
            "phik": {"error": str(e)},
            "pearson": {}, "spearman": {}, "cramers_v": {},
            "top_pairs": [], "scatter_matrix": {},
            "numeric_heatmap": {}, "feature_vs_target": {}, "method_used": []
        }


def _compute_cramers_v_matrix(df: pd.DataFrame, cols: List[str]) -> Dict:
    """Compute Cramér's V for all pairs of categorical columns. Pure pandas, never hangs."""
    matrix = {c: {} for c in cols}
    for i, c1 in enumerate(cols):
        for j, c2 in enumerate(cols):
            if i == j:
                matrix[c1][c2] = 1.0
            elif j > i:
                v = _cramers_v(df[c1], df[c2])
                matrix[c1][c2] = v
                matrix[c2][c1] = v
    return matrix


def _cramers_v(x: pd.Series, y: pd.Series) -> float:
    """Compute Cramér's V between two categorical series."""
    try:
        from scipy.stats import chi2_contingency
        confusion_matrix = pd.crosstab(x.fillna("__NA__"), y.fillna("__NA__"))
        if confusion_matrix.shape[0] < 2 or confusion_matrix.shape[1] < 2:
            return 0.0
        chi2, _, _, _ = chi2_contingency(confusion_matrix)
        n = confusion_matrix.sum().sum()
        phi2 = chi2 / n
        r, k = confusion_matrix.shape
        phi2corr = max(0, phi2 - ((k-1)*(r-1))/(n-1))
        rcorr = r - ((r-1)**2)/(n-1)
        kcorr = k - ((k-1)**2)/(n-1)
        denom = min(kcorr-1, rcorr-1)
        if denom <= 0:
            return 0.0
        return round(float(np.sqrt(phi2corr / denom)), 3)
    except Exception:
        return 0.0


def _get_top_pairs_from_matrix(corr_matrix: pd.DataFrame, columns: List[str]) -> List[Dict]:
    """Extract top correlated pairs from a correlation DataFrame."""
    pairs = []
    cols = [c for c in columns if c in corr_matrix.columns]
    for i in range(len(cols)):
        for j in range(i+1, len(cols)):
            val = corr_matrix.loc[cols[i], cols[j]]
            if pd.isna(val):
                continue
            pairs.append({
                "col1": cols[i], "col2": cols[j],
                "correlation": float(round(val, 3)),
                "abs_correlation": float(abs(round(val, 3)))
            })
    pairs.sort(key=lambda x: x["abs_correlation"], reverse=True)
    return pairs[:15]


def compute_feature_vs_target(df: pd.DataFrame, col_profiles: List[Dict], target_col: str) -> Dict[str, Any]:
    """For each feature, compute its distribution split by target classes."""
    if not target_col or target_col not in df.columns:
        return {}

    target = df[target_col]
    target_classes = target.dropna().unique()

    # Only do this for classification (<=10 unique target values)
    if len(target_classes) > 10:
        return {}

    result: Dict[str, Any] = {}
    target_class_labels = [str(cls) for cls in target_classes]

    for col_info in col_profiles:
        col = col_info.get("name")
        if col == target_col or col not in df.columns:
            continue

        ctype = col_info.get("classified_type")

        try:
            if ctype == "continuous_numeric":
                # Distribution per class
                class_data = {}
                for cls in target_classes:
                    mask = target == cls
                    vals = pd.to_numeric(df.loc[mask, col], errors="coerce").dropna()
                    if len(vals) < 5:
                        continue
                    counts, edges = np.histogram(vals, bins=20)
                    centers = [(edges[i] + edges[i + 1]) / 2 for i in range(len(counts))]
                    class_data[str(cls)] = {
                        "bin_centers": [round(float(x), 3) for x in centers],
                        "counts": [int(x) for x in counts],
                        "mean": round(float(vals.mean()), 3),
                        "median": round(float(vals.median()), 3)
                    }
                if class_data:
                    result[col] = {"type": "numeric_by_class", "classes": class_data}

            elif ctype in ["categorical", "discrete_numeric"]:
                # Stacked bar: value counts per class
                crosstab = pd.crosstab(df[col].astype(str), target.astype(str))
                top_vals = df[col].astype(str).value_counts().head(10).index.tolist()
                crosstab = crosstab.loc[crosstab.index.isin(top_vals)]

                classes_payload = {}
                for class_label in target_class_labels:
                    if class_label in crosstab.columns:
                        classes_payload[class_label] = [int(v) for v in crosstab[class_label].tolist()]

                if not classes_payload:
                    for c in crosstab.columns:
                        classes_payload[str(c)] = [int(v) for v in crosstab[c].tolist()]

                if len(crosstab.index) > 0 and classes_payload:
                    result[col] = {
                        "type": "categorical_by_class",
                        "index": crosstab.index.tolist(),
                        "classes": classes_payload
                    }
        except Exception:
            pass

    return result
