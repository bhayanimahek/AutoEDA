import pandas as pd
import numpy as np
from typing import Dict, Any

def analyze_missing(df: pd.DataFrame, col_profiles: list = None) -> Dict[str, Any]:
    try:
        missing_mask = df.isnull()
        total_cells = df.shape[0] * df.shape[1]
        total_missing = int(missing_mask.sum().sum())

        # ── Per-column analysis ──────────────────────────────────────────────
        per_column = {}
        bar_chart_data = {"labels": [], "counts": [], "pcts": [], "colors": []}

        for col in df.columns:
            miss_count = int(missing_mask[col].sum())
            miss_pct = round(float(miss_count / len(df) * 100), 2)

            if miss_count == 0:
                continue

            # Determine classified type
            ctype = "unknown"
            if col_profiles:
                for cp in col_profiles:
                    if cp["name"] == col:
                        ctype = cp["classified_type"]
                        break

            # Imputation recommendation
            recommendation = _get_recommendation(df[col], ctype, miss_pct)

            # MCAR hint: check if missingness correlates with other columns
            mcar_hint = _check_mcar_hint(df, col)

            per_column[col] = {
                "count": miss_count,
                "pct": miss_pct,
                "classified_type": ctype,
                "recommendation": recommendation,
                "mcar_hint": mcar_hint
            }

            bar_chart_data["labels"].append(col)
            bar_chart_data["counts"].append(miss_count)
            bar_chart_data["pcts"].append(miss_pct)
            bar_chart_data["colors"].append(
                "#ef4444" if miss_pct > 40 else
                "#f97316" if miss_pct > 20 else
                "#eab308" if miss_pct > 5 else "#22c55e"
            )

        # ── Heatmap (first 150 rows, all columns) ───────────────────────────
        heatmap_rows = min(150, len(df))
        heatmap_sample = missing_mask.head(heatmap_rows)
        
        # Only include columns that have at least one missing in the sample
        cols_with_missing_in_sample = [c for c in df.columns 
                                        if heatmap_sample[c].sum() > 0]
        
        heatmap = {
            "columns": list(df.columns),  # all columns for x-axis
            "columns_with_missing": cols_with_missing_in_sample,
            "data": heatmap_sample.astype(int).values.tolist(),
            "row_count": heatmap_rows
        }

        # ── Pattern analysis ─────────────────────────────────────────────────
        missing_per_row = missing_mask.sum(axis=1)
        pattern_counts = {}
        for i in range(min(6, df.shape[1] + 1)):
            key = f"{i}_missing" if i < 5 else "5plus_missing"
            if i < 5:
                pattern_counts[key] = int((missing_per_row == i).sum())
            else:
                pattern_counts[key] = int((missing_per_row >= 5).sum())

        # ── Summary ──────────────────────────────────────────────────────────
        return {
            "total_missing_cells": total_missing,
            "total_missing_pct": round(total_missing / total_cells * 100, 2) if total_cells > 0 else 0,
            "rows_with_any_missing": int(missing_mask.any(axis=1).sum()),
            "rows_with_all_missing": int(missing_mask.all(axis=1).sum()),
            "columns_with_missing": len(per_column),
            "per_column": per_column,
            "bar_chart": bar_chart_data,
            "heatmap": heatmap,
            "pattern_counts": pattern_counts
        }

    except Exception as e:
        return {
            "error": str(e),
            "total_missing_cells": 0,
            "total_missing_pct": 0,
            "rows_with_any_missing": 0,
            "rows_with_all_missing": 0,
            "columns_with_missing": 0,
            "per_column": {},
            "bar_chart": {"labels": [], "counts": [], "pcts": [], "colors": []},
            "heatmap": {"columns": [], "data": [], "row_count": 0},
            "pattern_counts": {}
        }


def _get_recommendation(series: pd.Series, ctype: str, miss_pct: float) -> str:
    if miss_pct > 70:
        return "⛔ Drop column — over 70% missing, unlikely to add signal"
    if miss_pct > 40:
        return "⚠️ Consider dropping — high missingness. If keeping, use indicator variable + imputation"
    if ctype == "continuous_numeric":
        try:
            skew = abs(float(series.dropna().skew()))
            if skew > 1:
                return f"📊 Impute with median (skewed distribution, skew={skew:.1f})"
            return "📊 Impute with mean (approximately normal distribution)"
        except:
            return "📊 Impute with median"
    if ctype in ["categorical", "discrete_numeric", "boolean", "binary_numeric"]:
        return "📊 Impute with mode (most frequent value)"
    if ctype == "datetime":
        return "📅 Forward fill, or add binary indicator column for missingness"
    return "🔍 Review manually"


def _check_mcar_hint(df: pd.DataFrame, col: str) -> str:
    """Quick heuristic: is missingness random or patterned?"""
    try:
        miss_indicator = df[col].isnull().astype(int)
        if miss_indicator.sum() < 5:
            return "too_few_to_determine"
        # Check correlation of missingness with numeric columns
        numeric_cols = df.select_dtypes(include="number").columns.tolist()
        numeric_cols = [c for c in numeric_cols if c != col][:5]
        if not numeric_cols:
            return "cannot_determine"
        correlations = []
        for nc in numeric_cols:
            try:
                corr = abs(miss_indicator.corr(df[nc].fillna(df[nc].median())))
                if not pd.isna(corr):
                    correlations.append(corr)
            except:
                pass
        if not correlations:
            return "cannot_determine"
        avg_corr = np.mean(correlations)
        if avg_corr > 0.3:
            return "MAR — missingness correlates with other columns (not random)"
        return "likely_MCAR — missingness appears random"
    except:
        return "cannot_determine"
