import pandas as pd
import numpy as np
from typing import Dict, List, Any
from datetime import datetime
import calendar

def analyze_datetime_columns(df: pd.DataFrame, col_profiles: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    Perform comprehensive datetime analysis on datetime columns.
    
    Args:
        df: pandas DataFrame to analyze
        col_profiles: List of column profiles from profiler
        
    Returns:
        Dictionary containing datetime analysis results for each datetime column
    """
    try:
        datetime_columns = {}
        col_profile_map = {profile['name']: profile for profile in col_profiles}
        
        for col_name in df.columns:
            if col_name not in col_profile_map:
                continue
                
            profile = col_profile_map[col_name]
            classified_type = profile.get('classified_type', 'unknown')
            
            if classified_type == "datetime":
                datetime_columns[col_name] = _analyze_single_datetime_column(df[col_name])
        
        return {"datetime_columns": datetime_columns}
        
    except Exception as e:
        return {"datetime_columns": {}, "error": str(e)}

def _analyze_single_datetime_column(series: pd.Series) -> Dict[str, Any]:
    """Analyze a single datetime column."""
    try:
        # Convert to datetime and drop nulls
        dt_series = pd.to_datetime(series).dropna()
        
        if len(dt_series) == 0:
            return {"error": "No valid datetime values"}
        
        # Basic statistics
        stats = _compute_datetime_stats(dt_series)
        
        # Monthly trend
        monthly_trend = _compute_monthly_trend(dt_series)
        
        # Seasonal decomposition
        decomposition = _compute_seasonal_decomposition(dt_series)
        
        # Distribution analysis
        distributions = _compute_datetime_distributions(dt_series)
        
        return {
            "stats": stats,
            "monthly_trend": monthly_trend,
            "decomposition": decomposition,
            "distributions": distributions
        }
        
    except Exception as e:
        return {"error": f"Datetime analysis failed: {str(e)}"}

def _compute_datetime_stats(dt_series: pd.Series) -> Dict[str, Any]:
    """Compute basic datetime statistics."""
    try:
        min_date = dt_series.min()
        max_date = dt_series.max()
        range_days = (max_date - min_date).days
        
        # Most common time periods
        years = dt_series.dt.year.value_counts()
        months = dt_series.dt.month.value_counts()
        weekdays = dt_series.dt.dayofweek.value_counts()
        
        most_common_year = str(years.index[0]) if not years.empty else None
        most_common_month = calendar.month_name[months.index[0]] if not months.empty else None
        most_common_weekday = calendar.day_name[weekdays.index[0]] if not weekdays.empty else None
        
        return {
            "min_date": min_date.isoformat(),
            "max_date": max_date.isoformat(),
            "range_days": int(range_days),
            "most_common_year": most_common_year,
            "most_common_month": most_common_month,
            "most_common_weekday": most_common_weekday,
            "total_non_null": int(len(dt_series))
        }
        
    except Exception as e:
        return {"error": f"Stats computation failed: {str(e)}"}

def _compute_monthly_trend(dt_series: pd.Series) -> Dict[str, Any]:
    """Compute monthly time series trend."""
    try:
        # Resample by month and count records
        monthly_counts = dt_series.dt.to_period('M').value_counts().sort_index()
        
        return {
            "labels": [str(period) for period in monthly_counts.index],
            "counts": [int(count) for count in monthly_counts.values]
        }
        
    except Exception as e:
        return {"error": f"Monthly trend computation failed: {str(e)}"}

def _compute_seasonal_decomposition(dt_series: pd.Series) -> Dict[str, Any]:
    """Perform seasonal decomposition if enough data points."""
    try:
        # Need at least 24 monthly data points for decomposition
        monthly_data = dt_series.dt.to_period('M').value_counts().sort_index()
        
        if len(monthly_data) < 24:
            return {}
        
        # Convert to pandas Series with datetime index
        monthly_ts = pd.Series(
            monthly_data.values,
            index=monthly_data.index.to_timestamp()
        )
        
        # Perform seasonal decomposition
        from statsmodels.tsa.seasonal import seasonal_decompose
        
        decomposition = seasonal_decompose(monthly_ts, model='additive', period=12)
        
        # Convert to lists, dropping NaN values
        trend = decomposition.trend.dropna().tolist()
        seasonal = decomposition.seasonal.dropna().tolist()
        residual = decomposition.resid.dropna().tolist()
        
        return {
            "trend": [float(val) for val in trend],
            "seasonal": [float(val) for val in seasonal],
            "residual": [float(val) for val in residual]
        }
        
    except Exception:
        # Return empty dict if decomposition fails
        return {}

def _compute_datetime_distributions(dt_series: pd.Series) -> Dict[str, Any]:
    """Compute various datetime distributions."""
    try:
        # Year distribution (top 10)
        year_counts = dt_series.dt.year.value_counts().head(10)
        year_dist = {
            "labels": [str(year) for year in year_counts.index],
            "counts": [int(count) for count in year_counts.values]
        }
        
        # Month distribution (all 12 months)
        month_counts = dt_series.dt.month.value_counts().sort_index()
        all_months = list(range(1, 13))
        month_values = []
        for month in all_months:
            month_values.append(int(month_counts.get(month, 0)))
        
        month_dist = {
            "labels": [calendar.month_name[i] for i in all_months],
            "counts": month_values
        }
        
        # Weekday distribution (all 7 days)
        weekday_counts = dt_series.dt.dayofweek.value_counts().sort_index()
        all_weekdays = list(range(7))
        weekday_values = []
        for weekday in all_weekdays:
            weekday_values.append(int(weekday_counts.get(weekday, 0)))
        
        weekday_dist = {
            "labels": [calendar.day_name[i] for i in all_weekdays],
            "counts": weekday_values
        }
        
        # Hour distribution (if time component exists)
        hour_dist = {}
        if (dt_series.dt.hour != 0).any() or (dt_series.dt.minute != 0).any():
            hour_counts = dt_series.dt.hour.value_counts().sort_index()
            all_hours = list(range(24))
            hour_values = []
            for hour in all_hours:
                hour_values.append(int(hour_counts.get(hour, 0)))
            
            hour_dist = {
                "labels": [str(hour) for hour in all_hours],
                "counts": hour_values
            }
        else:
            hour_dist = {}
        
        return {
            "year": year_dist,
            "month": month_dist,
            "weekday": weekday_dist,
            "hour": hour_dist
        }
        
    except Exception as e:
        return {
            "year": {"error": str(e)},
            "month": {"error": str(e)},
            "weekday": {"error": str(e)},
            "hour": {"error": str(e)}
        }
