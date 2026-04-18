import numpy as np
import pandas as pd
from typing import Any

def convert_numpy_types(obj: Any) -> Any:
    """
    Recursively convert NumPy types to native Python types for JSON serialization.
    """
    if isinstance(obj, np.integer):
        return int(obj)
    elif isinstance(obj, np.floating):
        return float(obj)
    elif isinstance(obj, np.bool_):
        return bool(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, dict):
        return {key: convert_numpy_types(value) for key, value in obj.items()}
    elif isinstance(obj, list):
        return [convert_numpy_types(item) for item in obj]
    elif isinstance(obj, tuple):
        return tuple(convert_numpy_types(item) for item in obj)
    elif isinstance(obj, pd.Series):
        return convert_numpy_types(obj.tolist())
    elif hasattr(obj, '__dict__'):
        # Handle custom objects by converting their attributes
        return convert_numpy_types(vars(obj))
    else:
        return obj

def make_json_serializable(data: Any) -> Any:
    """
    Make data JSON serializable by converting all NumPy/pandas types.
    """
    return convert_numpy_types(data)
