import pandas as pd
import io
import re
from typing import Optional

def load_file(filename: str, contents: bytes) -> pd.DataFrame:
    """
    Load a file into a pandas DataFrame with automatic preprocessing.
    
    Args:
        filename: Name of the file with extension
        contents: File contents as bytes
        
    Returns:
        Cleaned pandas DataFrame
        
    Raises:
        ValueError: If file extension is not supported
    """
    # Determine file extension
    filename_lower = filename.lower()
    
    try:
        # Load based on file extension
        if filename_lower.endswith('.csv'):
            df = _load_csv(contents)
        elif filename_lower.endswith(('.xlsx', '.xls')):
            df = _load_excel(contents)
        else:
            raise ValueError(f"Unsupported file extension: {filename}. Supported formats: .csv, .xlsx, .xls")
        
        # Clean column names
        df.columns = df.columns.str.strip()
        
        # Improve dtype inference
        df = df.convert_dtypes()
        
        # Try to parse datetime columns
        df = _parse_datetime_columns(df)
        
        return df
    
    except ValueError:
        raise
    except Exception as e:
        raise ValueError(f"Error loading file '{filename}': {str(e)}")

def _load_csv(contents: bytes) -> pd.DataFrame:
    """Load CSV with encoding fallback."""
    try:
        # Try UTF-8 first
        return pd.read_csv(io.BytesIO(contents), encoding='utf-8')
    except UnicodeDecodeError:
        try:
            # Fallback to latin-1
            return pd.read_csv(io.BytesIO(contents), encoding='latin-1')
        except Exception as e:
            raise ValueError(f"Failed to read CSV file with both UTF-8 and latin-1 encoding: {str(e)}")
    except Exception as e:
        raise ValueError(f"Failed to read CSV file: {str(e)}")

def _load_excel(contents: bytes) -> pd.DataFrame:
    """Load Excel file with openpyxl engine."""
    try:
        return pd.read_excel(io.BytesIO(contents), engine='openpyxl')
    except Exception as e:
        raise ValueError(f"Failed to read Excel file: {str(e)}")

def _parse_datetime_columns(df: pd.DataFrame) -> pd.DataFrame:
    """Detect and parse datetime columns automatically."""
    datetime_keywords = ['date', 'time', 'created', 'updated', 'timestamp']
    
    for col in df.columns:
        # Check if column name contains datetime keywords
        col_lower = col.lower()
        if any(keyword in col_lower for keyword in datetime_keywords):
            # Try to parse as datetime
            try:
                parsed_series = pd.to_datetime(df[col], errors='coerce')
                
                # Check if more than 80% of values parsed successfully
                non_null_count = parsed_series.notna().sum()
                total_count = len(parsed_series)
                success_rate = non_null_count / total_count if total_count > 0 else 0
                
                if success_rate > 0.8:
                    df[col] = parsed_series
            except Exception:
                # If parsing fails, keep original column
                continue
    
    return df
