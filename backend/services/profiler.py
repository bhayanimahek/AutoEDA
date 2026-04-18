import pandas as pd
import numpy as np
from typing import Dict, List, Any
from .utils import make_json_serializable

def classify_column(series: pd.Series, col_name: str = "") -> Dict[str, Any]:
    """
    Classify a pandas Series into one of the predefined categories with enhanced detection.
    
    Args:
        series: pandas Series to classify
        col_name: column name for additional detection logic
        
    Returns:
        Dictionary with classified_type and additional flags
    """
    try:
        # Handle empty series
        if len(series) == 0:
            return {"classified_type": "unknown"}
        
        # Get non-null values for analysis
        non_null_series = series.dropna()
        
        # If all values are the same (considering nulls)
        if len(non_null_series.unique()) <= 1:
            return {"classified_type": "constant"}
        
        result = {"classified_type": "unknown"}
        
        # 1. ID column detection
        is_id_column = False
        id_patterns = ["id", "_id", "ID", "index", "Index"]
        if any(pattern in col_name for pattern in id_patterns):
            is_id_column = True
        elif pd.api.types.is_numeric_dtype(series) and len(non_null_series) > 0:
            uniqueness_ratio = non_null_series.nunique() / len(non_null_series)
            if uniqueness_ratio > 0.95:
                is_id_column = True
        
        if is_id_column:
            return {"classified_type": "id_column"}
        
        # Check boolean dtype
        if pd.api.types.is_bool_dtype(series):
            result["classified_type"] = "boolean"
        
        # Check datetime dtype
        elif pd.api.types.is_datetime64_any_dtype(series):
            result["classified_type"] = "datetime"
        
        # Check numeric dtypes
        elif pd.api.types.is_numeric_dtype(series):
            unique_count = len(non_null_series.unique())
            unique_values = set(non_null_series.unique())
            
            # 2. Binary numeric detection
            if unique_values.issubset({0, 1, 0.0, 1.0}) and len(unique_values) == 2:
                result["classified_type"] = "binary_numeric"
            elif unique_count <= 10:
                result["classified_type"] = "discrete_numeric"
            else:
                result["classified_type"] = "continuous_numeric"
            
            # 3. Percentage/ratio detection
            if (non_null_series.min() >= 0 and non_null_series.max() <= 1 and 
                non_null_series.min() > 0 and non_null_series.max() < 1):
                result["likely_percentage"] = True
            
            # 4. Currency detection
            currency_patterns = ["price", "cost", "revenue", "salary", "amount", "fee", "pay"]
            if any(pattern in col_name.lower() for pattern in currency_patterns):
                result["likely_currency"] = True
        
        # Check object/string dtypes
        elif pd.api.types.is_object_dtype(series) or pd.api.types.is_string_dtype(series):
            unique_count = len(non_null_series.unique())
            total_rows = len(series)
            
            # 5. Free text detection
            if len(non_null_series) > 0:
                avg_string_length = non_null_series.astype(str).str.len().mean()
                if avg_string_length > 50:
                    result["classified_type"] = "free_text"
                elif unique_count == 1:
                    result["classified_type"] = "constant"
                elif unique_count <= 50:
                    result["classified_type"] = "categorical"
                elif unique_count / total_rows > 0.9:
                    result["classified_type"] = "high_cardinality"
                else:
                    result["classified_type"] = "categorical"
            else:
                result["classified_type"] = "unknown"
        
        return result
        
    except Exception:
        return {"classified_type": "unknown"}

def profile_dataframe(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Generate a comprehensive profile of the DataFrame.
    
    Args:
        df: pandas DataFrame to profile
        
    Returns:
        Dictionary containing shape, duplicates, memory usage, missing values, and column profiles
    """
    try:
        # Basic DataFrame info
        rows, cols = df.shape
        duplicate_rows = df.duplicated().sum()
        memory_mb = round(df.memory_usage(deep=True).sum() / (1024 * 1024), 2)
        
        # Missing value statistics
        total_missing = df.isnull().sum().sum()
        total_cells = rows * cols
        total_missing_pct = round((total_missing / total_cells) * 100, 2) if total_cells > 0 else 0.0
        
        # Column profiles
        column_profiles = []
        for col in df.columns:
            series = df[col]
            
            # Basic column info
            dtype = str(series.dtype)
            classification_result = classify_column(series, col)
            classified_type = classification_result["classified_type"]
            missing_count = series.isnull().sum()
            missing_pct = round((missing_count / len(series)) * 100, 2) if len(series) > 0 else 0.0
            unique_count = series.nunique()
            
            # Sample values (first 5 non-null values as strings)
            non_null_values = series.dropna().head(5)
            sample_values = [str(val) for val in non_null_values.tolist()]
            
            column_profile = {
                "name": col,
                "dtype": dtype,
                "classified_type": classified_type,
                "missing_count": int(missing_count),
                "missing_pct": float(missing_pct),
                "unique_count": int(unique_count),
                "sample_values": sample_values
            }
            
            # Add additional flags from classification
            for key, value in classification_result.items():
                if key != "classified_type":
                    column_profile[key] = value
            
            column_profiles.append(column_profile)

        sample = df.head(8).copy()
        for col in sample.columns:
            sample[col] = sample[col].astype(str).replace('nan', '').replace('None', '').replace('<NA>', '')

        numeric_cols = df.select_dtypes(include='number').columns.tolist()
        describe_dict = {}
        if numeric_cols:
            desc = df[numeric_cols].describe().round(4)
            describe_dict = desc.to_dict()

        info_rows = []
        type_map = {c["name"]: c.get("classified_type", "unknown") for c in column_profiles}
        for col in df.columns:
            non_null = int(df[col].notna().sum())
            info_rows.append({
                "column": col,
                "non_null_count": non_null,
                "null_count": int(len(df) - non_null),
                "null_pct": round(((len(df) - non_null) / len(df) * 100), 2) if len(df) > 0 else 0.0,
                "dtype": str(df[col].dtype),
                "unique_count": int(df[col].nunique()),
                "sample_values": [str(x) for x in df[col].dropna().head(3).tolist()],
                "classified_type": type_map.get(col, "unknown"),
            })

        dup_count = int(df.duplicated().sum())
        dup_rows = df[df.duplicated(keep=False)].head(5).astype(str).to_dict(orient='records') if dup_count > 0 else []
        
        profile = {
            "shape": [rows, cols],
            "duplicate_rows": int(duplicate_rows),
            "memory_mb": float(memory_mb),
            "total_missing": int(total_missing),
            "total_missing_pct": float(total_missing_pct),
            "columns": column_profiles,
            "sample_rows": sample.to_dict(orient='records'),
            "column_names": df.columns.tolist(),
            "describe": describe_dict,
            "info_rows": info_rows,
            "duplicate_count": dup_count,
            "duplicate_sample": dup_rows
        }
        
        return make_json_serializable(profile)
        
    except Exception as e:
        # Return a minimal profile if something goes wrong
        return {
            "shape": [len(df), len(df.columns)] if hasattr(df, 'shape') else [0, 0],
            "duplicate_rows": 0,
            "memory_mb": 0.0,
            "total_missing": 0,
            "total_missing_pct": 0.0,
            "columns": [],
            "sample_rows": [],
            "column_names": [],
            "describe": {},
            "info_rows": [],
            "duplicate_count": 0,
            "duplicate_sample": [],
            "error": str(e)
        }
