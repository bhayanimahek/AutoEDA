import pandas as pd
from typing import Dict, List, Any

def detect_target(df: pd.DataFrame, col_profiles: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Detect the most likely target variable column in a DataFrame.
    
    Args:
        df: pandas DataFrame to analyze
        col_profiles: List of column profiles from profiler
        
    Returns:
        Dictionary containing suggested target, confidence, task type, and all scores
    """
    try:
        # Initialize scores for all columns
        scores = {}
        col_profile_map = {profile['name']: profile for profile in col_profiles}
        
        # Get column order for position scoring
        columns = list(df.columns)
        
        for col_name in columns:
            if col_name not in col_profile_map:
                continue
                
            profile = col_profile_map[col_name]
            score = 0
            
            # Name-based scoring (case-insensitive)
            name_lower = col_name.lower().strip()
            
            # Exact matches (+3)
            exact_matches = ["target", "label", "y", "output"]
            if name_lower in exact_matches:
                score += 3
            
            # Partial matches (+2)
            partial_matches = ["target", "label", "churn", "price", "survived", "outcome", 
                             "class", "default", "fraud", "salary", "revenue", "sales", "result"]
            if any(match in name_lower for match in partial_matches):
                score += 2
            
            # Prefix/pattern matches (+1)
            pattern_matches = ["flag", "status", "is_", "has_"]
            if any(name_lower.startswith(match) or match in name_lower for match in pattern_matches):
                score += 1
            
            # Position scoring
            col_index = columns.index(col_name)
            if col_index == len(columns) - 1:  # Last column
                score += 2
            elif col_index == len(columns) - 2:  # Second-to-last column
                score += 1
            
            # Type scoring
            classified_type = profile.get('classified_type', 'unknown')
            unique_count = profile.get('unique_count', 0)
            
            if classified_type in ["discrete_numeric", "categorical"] and unique_count == 2:
                score += 2  # Binary classification target
            elif classified_type == "continuous_numeric":
                score += 1  # Regression target
            elif classified_type == "high_cardinality":
                score -= 3  # IDs are never targets
            elif classified_type == "datetime":
                score -= 3  # Datetime are never targets
            elif classified_type == "constant":
                score -= 3  # Constant columns are never targets
            
            scores[col_name] = score
        
        # Find the column with highest score
        if not scores:
            return {
                "suggested_target": None,
                "confidence": "low",
                "task_type": "unknown",
                "all_scores": {}
            }
        
        suggested_target = max(scores.keys(), key=lambda x: scores[x])
        max_score = scores[suggested_target]
        
        # Handle unsupervised datasets: if NO column scores above 1
        if max_score <= 1:
            return {
                "suggested_target": None,
                "task_type": "unsupervised",
                "confidence": "none",
                "message": "No clear target column detected. This appears to be an unsupervised dataset. EDA will focus on clustering potential and feature distributions.",
                "all_scores": scores
            }
        
        # Determine confidence level
        if max_score >= 4:
            confidence = "high"
        elif max_score >= 2:
            confidence = "medium"
        else:
            confidence = "low"
        
        # Infer task type based on target characteristics
        task_type = infer_task_type(suggested_target, col_profile_map)
        
        return {
            "suggested_target": suggested_target,
            "confidence": confidence,
            "task_type": task_type,
            "all_scores": scores
        }
        
    except Exception as e:
        return {
            "suggested_target": None,
            "confidence": "low",
            "task_type": "unknown",
            "all_scores": {},
            "error": str(e)
        }

def infer_task_type(target_col: str, col_profile_map: Dict[str, Dict[str, Any]]) -> str:
    """
    Infer the machine learning task type based on target column characteristics.
    
    Args:
        target_col: Name of the target column
        col_profile_map: Dictionary mapping column names to their profiles
        
    Returns:
        One of: "binary_classification", "multiclass_classification", "regression", "unknown"
    """
    try:
        if target_col not in col_profile_map:
            return "unknown"
        
        profile = col_profile_map[target_col]
        classified_type = profile.get('classified_type', 'unknown')
        unique_count = profile.get('unique_count', 0)
        
        # Binary classification: exactly 2 unique values
        if unique_count == 2:
            return "binary_classification"
        
        # Multiclass classification: 3-20 unique values and categorical/discrete
        elif (3 <= unique_count <= 20 and 
              classified_type in ["categorical", "discrete_numeric"]):
            return "multiclass_classification"
        
        # Regression: continuous numeric
        elif classified_type == "continuous_numeric":
            return "regression"
        
        else:
            return "unknown"
            
    except Exception:
        return "unknown"
