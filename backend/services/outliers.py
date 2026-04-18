import pandas as pd
import numpy as np
from typing import Dict, List, Any
from sklearn.impute import SimpleImputer

def detect_outliers(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Detect outliers using optimized PyOD Isolation Forest algorithm.
    
    Args:
        df: pandas DataFrame to analyze
        
    Returns:
        Dictionary containing outlier detection results and visualization data
    """
    try:
        # Select numeric columns and drop columns that are all-null
        numeric_df = df.select_dtypes(include="number").dropna(axis=1, how="all")
        if len(numeric_df.columns) < 2:
            return {"error": "Need at least 2 numeric columns", "outlier_count": 0}
        
        # Select top 15 cols by variance
        if len(numeric_df.columns) > 15:
            top_cols = numeric_df.var().nlargest(15).index.tolist()
            numeric_df = numeric_df[top_cols]
        
        # Sample for large datasets (cap at 5000 rows)
        sample_df = numeric_df.sample(min(5000, len(numeric_df)), random_state=42)
        
        # Impute missing values with median
        imputer = SimpleImputer(strategy="median")
        X = imputer.fit_transform(sample_df)
        
        # Run optimized PyOD Isolation Forest
        from pyod.models.iforest import IForest
        
        model = IForest(n_estimators=50, max_samples=min(256, len(X)), 
                        contamination=0.05, random_state=42)
        model.fit(X)
        
        # Get predictions and scores
        labels = model.labels_  # 0=normal, 1=outlier
        scores = model.decision_scores_
        
        # Normalize scores to 0-1 range
        min_score = np.min(scores)
        max_score = np.max(scores)
        if max_score != min_score:
            normalized_scores = (scores - min_score) / (max_score - min_score)
        else:
            normalized_scores = np.zeros_like(scores)
        
        # Get outlier indices (cap at 200)
        outlier_indices = np.where(labels == 1)[0]
        if len(outlier_indices) > 200:
            outlier_indices = outlier_indices[:200]
        
        # Get top 10 most anomalous rows (use original df indices)
        # Map sample indices back to original dataframe
        sample_original_indices = sample_df.index.tolist()
        top_sample_indices = np.argsort(scores)[-10:][::-1]
        top_original_indices = [sample_original_indices[i] for i in top_sample_indices]
        top_outlier_rows = df.iloc[top_original_indices].to_dict(orient="records")
        
        # Convert NaN to None in top outlier rows
        for row in top_outlier_rows:
            for key, value in row.items():
                if pd.isna(value):
                    row[key] = None
        
        # Create scatter plot data
        scatter_plot_data = {}
        if len(numeric_df.columns) >= 2:
            x_col = numeric_df.columns[0]
            y_col = numeric_df.columns[1]
            
            # Use sample data for visualization
            x_values = sample_df[x_col].fillna(0).tolist()
            y_values = sample_df[y_col].fillna(0).tolist()
            sample_labels = labels.tolist()
            outlier_mask = [bool(label == 1) for label in sample_labels]
            
            scatter_plot_data = {
                "x_col": x_col,
                "y_col": y_col,
                "x_values": x_values,
                "y_values": y_values,
                "labels": sample_labels,
                "outlier_mask": outlier_mask
            }
        
        # Calculate outlier percentage based on original dataset size
        outlier_count = int(np.sum(labels))
        outlier_pct = float((outlier_count / len(df)) * 100) if len(df) > 0 else 0.0
        
        return {
            "numeric_columns_used": numeric_df.columns.tolist(),
            "numeric_columns_analyzed": int(len(numeric_df.columns)),
            "outlier_count": outlier_count,
            "outlier_pct": outlier_pct,
            "total_rows": int(len(df)),
            "outlier_indices": outlier_indices.tolist(),
            "anomaly_scores_normalized": normalized_scores.tolist(),
            "top_outlier_rows": top_outlier_rows,
            "scatter_plot_data": scatter_plot_data
        }
        
    except Exception as e:
        return {
            "error": f"Outlier detection failed: {str(e)}",
            "outlier_count": 0,
            "numeric_columns_used": [],
            "numeric_columns_analyzed": 0,
            "outlier_pct": 0.0,
            "total_rows": int(len(df)),
            "outlier_indices": [],
            "anomaly_scores_normalized": [],
            "top_outlier_rows": [],
            "scatter_plot_data": {}
        }
