import pandas as pd
import numpy as np
from typing import Dict, List, Any

def check_data_validity(df: pd.DataFrame, col_profiles: list) -> dict:
    """
    Perform comprehensive data validity checks on the DataFrame.
    
    Args:
        df: pandas DataFrame to check
        col_profiles: List of column profiles from profiler
        
    Returns:
        Dictionary containing validity checks, summary, and quality score
    """
    checks = []
    
    for col in col_profiles:
        name = col["name"]
        series = df[name].dropna()
        ctype = col["classified_type"]
        
        # Skip ID columns from validity checks
        if ctype == "id_column":
            continue
            
        # 1. Negative value check for columns that should be positive
        if ctype == "continuous_numeric" or ctype == "discrete_numeric":
            if any(kw in name.lower() for kw in ["age","price","cost","count","amount","salary","revenue","quantity","weight","height"]):
                neg_count = int((series < 0).sum())
                if neg_count > 0:
                    checks.append({
                        "column": name, "severity": "high",
                        "issue": f"{neg_count} negative values in '{name}' which should logically be positive",
                        "action": "Review and remove or correct negative values"
                    })
        
        # 2. Suspicious value ranges
        if name.lower() in ["age", "person_age", "customer_age"]:
            outlier_ages = int(((series < 0) | (series > 120)).sum())
            if outlier_ages > 0:
                checks.append({"column": name, "severity": "high",
                    "issue": f"{outlier_ages} age values outside 0-120 range", "action": "Cap or remove"})
        
        if any(kw in name.lower() for kw in ["percentage", "pct", "rate", "ratio"]):
            if len(series) > 0 and series.max() > 1 and series.max() <= 100:
                checks.append({"column": name, "severity": "low",
                    "issue": f"Percentage column has values 0-100 (not 0-1). May need normalization.",
                    "action": "Divide by 100 if model expects 0-1 range"})
        
        # 3. Constant or near-constant columns (>99% same value)
        if ctype != "constant" and len(series) > 0:
            top_val_pct = series.value_counts(normalize=True).iloc[0]
            if top_val_pct > 0.99:
                checks.append({"column": name, "severity": "medium",
                    "issue": f"Near-constant column: {top_val_pct*100:.1f}% of values are '{series.value_counts().index[0]}'",
                    "action": "Drop this column - it provides no signal for modeling"})
        
        # 4. Mixed type detection (numeric column stored as string due to dirty data)
        if ctype in ["categorical", "high_cardinality"] and len(series) > 0:
            # Check if most values look numeric
            str_series = series.astype(str)
            numeric_looking = str_series.str.match(r'^-?\d+\.?\d*$', na=False).mean()
            if numeric_looking > 0.8:
                checks.append({"column": name, "severity": "high",
                    "issue": f"Column '{name}' looks numeric but is stored as text. Likely has some dirty values preventing numeric parsing.",
                    "action": "Use pd.to_numeric(df[col], errors='coerce') then inspect the NaN positions"})
        
        # 5. Date stored as string
        if ctype in ["categorical"] and any(kw in name.lower() for kw in ["date","time","created","updated"]):
            checks.append({"column": name, "severity": "medium",
                "issue": f"'{name}' looks like a date column but is stored as text",
                "action": "Convert with pd.to_datetime(df[col], errors='coerce')"})
        
        # 6. Binary numeric stored as object/string
        if ctype == "binary_numeric" and df[name].dtype == 'object':
            checks.append({"column": name, "severity": "medium",
                "issue": f"Binary column '{name}' is stored as text instead of numeric",
                "action": "Convert to boolean or 0/1 numeric type"})
    
    # 7. Row-level checks
    dupe_count = int(df.duplicated().sum())
    if dupe_count > 0:
        checks.append({"column": "ALL", "severity": "medium",
            "issue": f"{dupe_count} fully duplicate rows detected",
            "action": "Run df.drop_duplicates() before modeling"})
    
    # 8. Duplicate column name detection (case insensitive)
    col_names_lower = [col.lower() for col in df.columns]
    duplicate_names = [name for name in set(col_names_lower) if col_names_lower.count(name) > 1]
    if duplicate_names:
        checks.append({"column": "ALL", "severity": "high",
            "issue": f"Duplicate column names detected (case-insensitive): {', '.join(duplicate_names)}",
            "action": "Rename columns to have unique names"})
    
    # 9. Check for columns with too many missing values
    for col in col_profiles:
        if col["missing_pct"] > 50:
            checks.append({"column": col["name"], "severity": "medium",
                "issue": f"Column '{col['name']}' has {col['missing_pct']:.1f}% missing values",
                "action": "Consider imputation or drop column if missingness is too high"})

    # 10. Corrupted numeric data (numeric-looking text with bad tokens)
    for col in df.columns:
        if df[col].dtype == object:
            sample = df[col].dropna().head(100)
            if len(sample) == 0:
                continue
            numeric_looking = sample.apply(lambda x: str(x).replace('.', '', 1).replace('-', '', 1).isdigit())
            ratio = float(numeric_looking.mean()) if len(numeric_looking) > 0 else 0.0
            if ratio > 0.7 and ratio < 1.0:
                bad_vals = sample[~numeric_looking].head(3).tolist()
                checks.append({
                    "column": col, "severity": "high",
                    "issue": f"Mixed types detected — column looks numeric but contains non-numeric values: {bad_vals}",
                    "action": f"pd.to_numeric(df['{col}'], errors='coerce') — this will NaN-ify bad values"
                })

    # 11. Whitespace-only values
    for col in df.select_dtypes(include='object').columns:
        ws_count = int((df[col].astype(str).str.strip() == '').sum())
        if ws_count > 0:
            checks.append({
                "column": col, "severity": "medium",
                "issue": f"{ws_count} whitespace-only or empty string values",
                "action": f"df['{col}'].replace(r'^\\\\s*$', np.nan, regex=True, inplace=True)"
            })

    # 12. Inconsistent casing (categorical)
    for col in df.select_dtypes(include='object').columns:
        vals = df[col].dropna().astype(str)
        if len(vals) == 0:
            continue
        unique_raw = int(vals.nunique())
        unique_lower = int(vals.str.lower().nunique())
        if unique_lower < unique_raw and (unique_raw - unique_lower) > 1:
            checks.append({
                "column": col, "severity": "low",
                "issue": f"Inconsistent casing — '{col}' has {unique_raw} unique values but only {unique_lower} case-insensitively unique",
                "action": f"df['{col}'] = df['{col}'].str.lower().str.strip()"
            })

    # 13. Suspicious standard deviation / zero variance
    for col in df.select_dtypes(include='number').columns:
        non_null = df[col].dropna()
        if len(non_null) > 1 and non_null.std() == 0 and non_null.nunique() == 1:
            checks.append({
                "column": col, "severity": "medium",
                "issue": f"Zero variance — all non-null values in '{col}' are identical ({non_null.iloc[0]})",
                "action": "Drop this column — it provides no information for modeling"
            })
    
    # Severity summary
    high = sum(1 for c in checks if c["severity"] == "high")
    medium = sum(1 for c in checks if c["severity"] == "medium")
    low = sum(1 for c in checks if c["severity"] == "low")
    
    # Calculate quality score (0-100)
    quality_score = max(0, 100 - (high*15) - (medium*5) - (low*2))
    
    return {
        "checks": checks,
        "summary": {"high": high, "medium": medium, "low": low, "total": len(checks)},
        "overall_quality_score": quality_score
    }
