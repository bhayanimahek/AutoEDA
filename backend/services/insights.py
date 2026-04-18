import anthropic
import os
from dotenv import load_dotenv
from typing import Dict, Any

# Load environment variables
load_dotenv()

def generate_insights(eda_summary: Dict[str, Any]) -> str:
    """
    Generate comprehensive EDA insights using Claude AI.
    
    Args:
        eda_summary: Complete EDA analysis results
        
    Returns:
        String containing AI-generated insights
    """
    try:
        # Get API key from environment
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if not api_key:
            return "Error: ANTHROPIC_API_KEY not found in environment variables."
        
        # Initialize Claude client
        client = anthropic.Anthropic(api_key=api_key)
        
        # Build comprehensive prompt
        prompt = _build_insights_prompt(eda_summary)
        
        # Call Claude API
        response = client.messages.create(
            model="claude-3-5-sonnet-20241022",  # Using available model
            max_tokens=1500,
            messages=[
                {
                    "role": "user",
                    "content": prompt
                }
            ]
        )
        
        return response.content[0].text
        
    except Exception as e:
        return f"Error generating insights: {str(e)}"

def _build_insights_prompt(eda_summary: Dict[str, Any]) -> str:
    """Build a comprehensive prompt for Claude based on EDA summary."""
    
    # Extract key information
    overview = eda_summary.get("overview", {})
    target_info = eda_summary.get("target", {})
    missing = eda_summary.get("missing", {})
    correlations = eda_summary.get("correlations", {})
    outliers = eda_summary.get("outliers", {})
    univariate = eda_summary.get("univariate", {})
    
    # Build dataset overview
    shape = overview.get("shape", [0, 0])
    total_missing_pct = missing.get("total_missing_pct", 0)
    
    # Summarize column types
    columns = overview.get("columns", [])
    type_summary = {}
    for col in columns:
        col_type = col.get("classified_type", "unknown")
        type_summary[col_type] = type_summary.get(col_type, 0) + 1
    
    # Get top missing columns
    missing_cols = missing.get("per_column", {})
    top_missing = sorted(missing_cols.items(), key=lambda x: x[1].get("pct", 0), reverse=True)[:5]
    
    # Get target info
    suggested_target = target_info.get("suggested_target", "None")
    task_type = target_info.get("task_type", "unknown")
    confidence = target_info.get("confidence", "low")
    
    # Get top correlations
    top_pairs = correlations.get("top_pairs", [])[:5]
    
    # Get outlier info
    outlier_count = outliers.get("outlier_count", 0)
    outlier_pct = outliers.get("outlier_pct", 0)
    
    # Get key univariate findings
    skewed_cols = []
    high_cardinality_cols = []
    constant_cols = []
    
    for col_name, col_data in univariate.items():
        if "stats" in col_data:
            stats = col_data["stats"]
            if "skewness" in stats and abs(stats["skewness"]) > 1:
                skewed_cols.append(f"{col_name} (skewness: {stats['skewness']:.2f})")
        
        col_profile = next((c for c in columns if c["name"] == col_name), {})
        col_type = col_profile.get("classified_type", "")
        if col_type == "high_cardinality":
            high_cardinality_cols.append(col_name)
        elif col_type == "constant":
            constant_cols.append(col_name)
    
    prompt = f"""
Based on the following exploratory data analysis results, provide comprehensive insights for this dataset:

## Dataset Overview
- Shape: {shape[0]} rows × {shape[1]} columns
- Total missing values: {total_missing_pct:.1f}%
- Column types: {dict(type_summary)}

## Target Variable
- Suggested target: {suggested_target}
- Task type: {task_type}
- Confidence: {confidence}

## Top Missing Value Columns
{chr(10).join([f"- {col}: {data['pct']:.1f}% missing" for col, data in top_missing]) if top_missing else "No significant missing values"}

## Top Correlated Pairs
{chr(10).join([f"- {pair['col1']} & {pair['col2']}: {pair['correlation']:.3f}" for pair in top_pairs]) if top_pairs else "No significant correlations found"}

## Outliers
- Outlier count: {outlier_count} ({outlier_pct:.1f}% of data)

## Key Univariate Findings
**Highly skewed columns:**
{chr(10).join([f"- {col}" for col in skewed_cols]) if skewed_cols else "No highly skewed columns"}

**High cardinality columns:**
{chr(10).join([f"- {col}" for col in high_cardinality_cols]) if high_cardinality_cols else "No high cardinality columns"}

**Constant columns:**
{chr(10).join([f"- {col}" for col in constant_cols]) if constant_cols else "No constant columns"}

Please provide exactly 4 sections of insights:

1. ## Data Quality Issues
   Identify the top issues that should be addressed before modeling, focusing on missing values, outliers, data quality problems, and potential data entry errors.

2. ## Key Patterns
   Highlight the most important statistical findings, interesting correlations, data distributions, and patterns that emerge from the analysis.

3. ## Modeling Recommendations
   Suggest appropriate machine learning algorithms based on the target variable and data characteristics, potential challenges to watch out for, and preprocessing recommendations.

4. ## Feature Engineering Tips
   Provide specific, actionable suggestions for creating new features, transforming existing variables, or feature selection strategies. Reference actual column names where relevant.

Keep each section concise but comprehensive, focusing on actionable insights that would help a data scientist proceed with this dataset.
"""
    
    return prompt
