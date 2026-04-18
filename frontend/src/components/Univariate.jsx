import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { Info } from 'lucide-react';
import ChartRenderer from './charts/ChartRenderer';
import ErrorBoundary from './ErrorBoundary';

const Univariate = ({ edaData }) => {
  const [selectedColumn, setSelectedColumn] = useState(null);
  const univariateData = edaData?.univariate || {};
  const overviewColumns = edaData?.overview?.columns || [];

  // Check for error or empty data
  if (!univariateData || univariateData.error) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center bg-yellow-50 border border-yellow-200 rounded-lg p-8 max-w-md">
          <Info className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-yellow-800 mb-2">
            Univariate Analysis Unavailable
          </h3>
          <p className="text-yellow-700">
            {univariateData?.error || 'No univariate analysis data available. Please upload a dataset to see column-wise statistics.'}
          </p>
        </div>
      </div>
    );
  }

  // Group columns by type
  const groupedColumns = useMemo(() => {
    const groups = {
      numeric: [],
      categorical: [],
      boolean: [],
      datetime: [],
      other: [],
    };

    overviewColumns.forEach((col) => {
      const type = col.classified_type;
      const univariateInfo = univariateData[col.name];
      
      if (univariateInfo && !univariateInfo.error) {
        if (type === 'continuous_numeric' || type === 'discrete_numeric') {
          groups.numeric.push({ ...col, data: univariateInfo });
        } else if (type === 'categorical') {
          groups.categorical.push({ ...col, data: univariateInfo });
        } else if (type === 'boolean') {
          groups.boolean.push({ ...col, data: univariateInfo });
        } else if (type === 'datetime') {
          groups.datetime.push({ ...col, data: univariateInfo });
        } else {
          groups.other.push({ ...col, data: univariateInfo });
        }
      }
    });

    return groups;
  }, [overviewColumns, univariateData]);

  // Set default selected column on mount
  useEffect(() => {
    const allColumns = [
      ...groupedColumns.numeric,
      ...groupedColumns.categorical,
      ...groupedColumns.boolean,
      ...groupedColumns.datetime,
      ...groupedColumns.other,
    ];

    if (allColumns.length > 0 && !selectedColumn) {
      setSelectedColumn(allColumns[0]);
    }
  }, [groupedColumns, selectedColumn]);

  const getTypeColor = (type) => {
    const colorMap = {
      continuous_numeric: 'bg-green-100 text-green-800',
      discrete_numeric: 'bg-green-100 text-green-800',
      categorical: 'bg-blue-100 text-blue-800',
      boolean: 'bg-blue-100 text-blue-800',
      datetime: 'bg-purple-100 text-purple-800',
      high_cardinality: 'bg-red-100 text-red-800',
      constant: 'bg-gray-100 text-gray-800',
      unknown: 'bg-gray-100 text-gray-800',
    };
    return colorMap[type] || colorMap.unknown;
  };

  const renderColumnList = () => {
    const sections = [
      { title: 'Numeric Columns', columns: groupedColumns.numeric, icon: '  \ud83d\udcca ' },
      { title: 'Categorical Columns', columns: groupedColumns.categorical, icon: '  \ud83d\udcca ' },
      { title: 'Boolean Columns', columns: groupedColumns.boolean, icon: '  \ud83d\udcca ' },
      { title: 'Datetime Columns', columns: groupedColumns.datetime, icon: '  \ud83d\udcca ' },
      { title: 'Other Columns', columns: groupedColumns.other, icon: '  \ud83d\udcca ' },
    ];

    return (
      <div className="space-y-4">
        {sections.map((section) => (
          section.columns.length > 0 && (
            <div key={section.title}>
              <h3 className="text-sm font-semibold text-gray-900 mb-2">
                {section.icon} {section.title}
              </h3>
              <div className="space-y-1">
                {section.columns.map((col) => (
                  <button
                    key={col.name}
                    onClick={() => setSelectedColumn(col)}
                    className={`
                      w-full text-left p-2 rounded-lg transition-colors duration-200
                      ${selectedColumn?.name === col.name
                        ? 'bg-blue-100 border-blue-300 text-blue-900'
                        : 'hover:bg-gray-100 text-gray-700'
                      }
                    `}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-sm">{col.name}</span>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(col.classified_type)}`}>
                        {col.classified_type.replace('_', ' ')}
                      </span>
                    </div>
                    {col.missing_pct > 0 && (
                      <div className="text-xs text-orange-600 mt-1">
                        {col.missing_pct.toFixed(1)}% missing
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )
        ))}
      </div>
    );
  };

  const renderContinuousNumeric = (column) => {
    const stats = column.data.stats || {};
    
    return (
      <div className="space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Mean</div>
            <div className="text-lg font-semibold text-white">{stats.mean?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Median</div>
            <div className="text-lg font-semibold text-white">{stats.median?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Std Dev</div>
            <div className="text-lg font-semibold text-white">{stats.std?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Min</div>
            <div className="text-lg font-semibold text-white">{stats.min?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Max</div>
            <div className="text-lg font-semibold text-white">{stats.max?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">P25</div>
            <div className="text-lg font-semibold text-white">{stats.p25?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">P75</div>
            <div className="text-lg font-semibold text-white">{stats.p75?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Skewness</div>
            <div className="text-lg font-semibold text-white">{stats.skewness?.toFixed(3)}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Kurtosis</div>
            <div className="text-lg font-semibold text-white">{stats.kurtosis?.toFixed(3)}</div>
          </div>
        </div>

        {/* Additional Stats */}
        {stats.normality && (
          <div className="bg-slate-800 p-4 rounded-lg">
            <h4 className="text-white font-semibold mb-2">Normality Test</h4>
            <div className="flex items-center space-x-4">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                stats.normality.is_normal
                  ? 'bg-green-100 text-green-800'
                  : 'bg-orange-100 text-orange-800'
              }`}>
                {stats.normality.is_normal ? 'Normal Distribution' : 'Not Normal'}
              </span>
              <span className="text-gray-400 text-sm">
                p-value: {stats.normality.p_value?.toFixed(4)}
              </span>
            </div>
          </div>
        )}

        {/* Outlier Info */}
        {stats.iqr_outlier_count !== undefined && (
          <div className="bg-slate-800 p-4 rounded-lg">
            <h4 className="text-white font-semibold mb-2">IQR Outlier Detection</h4>
            <div className="text-gray-300">
              <div>Outliers: {stats.iqr_outlier_count}</div>
              <div>Lower Fence: {stats.iqr_lower_fence?.toFixed(3)}</div>
              <div>Upper Fence: {stats.iqr_upper_fence?.toFixed(3)}</div>
            </div>
          </div>
        )}

        {/* Chart */}
        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderCategorical = (column) => {
    const stats = column.data.stats || {};
    
    return (
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Mode</div>
            <div className="text-lg font-semibold text-white">{stats.mode || 'N/A'}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Unique Count</div>
            <div className="text-lg font-semibold text-white">{stats.unique_count || 0}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Mode %</div>
            <div className="text-lg font-semibold text-white">{stats.mode_pct?.toFixed(1)}%</div>
          </div>
        </div>

        {/* Balance Assessment */}
        {stats.balance_assessment && (
          <div className="bg-slate-800 p-4 rounded-lg">
            <h4 className="text-white font-semibold mb-2">Balance Assessment</h4>
            <div className="text-gray-300">{stats.balance_assessment}</div>
          </div>
        )}

        {/* Chart */}
        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderBoolean = (column) => {
    const stats = column.data.stats || {};
    
    return (
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">True Count</div>
            <div className="text-lg font-semibold text-white">{stats.true_count || 0}</div>
            <div className="text-sm text-gray-400">{stats.true_pct?.toFixed(1)}%</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">False Count</div>
            <div className="text-lg font-semibold text-white">{stats.false_count || 0}</div>
            <div className="text-sm text-gray-400">{(100 - stats.true_pct)?.toFixed(1)}%</div>
          </div>
        </div>

        {/* Chart */}
        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderDatetime = (column) => {
    const stats = column.data.stats || {};
    
    return (
      <div className="space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Min Date</div>
            <div className="text-lg font-semibold text-white">{stats.min?.split('T')[0] || stats.min_date?.split('T')[0]}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Max Date</div>
            <div className="text-lg font-semibold text-white">{stats.max?.split('T')[0] || stats.max_date?.split('T')[0]}</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Range</div>
            <div className="text-lg font-semibold text-white">{stats.range_days} days</div>
          </div>
          <div className="bg-slate-800 p-4 rounded-lg">
            <div className="text-sm text-gray-400">Most Common Year</div>
            <div className="text-lg font-semibold text-white">{stats.most_common_year}</div>
          </div>
        </div>

        {/* Additional Stats */}
        {stats.most_common_month && (
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg">
              <div className="text-sm text-gray-400">Most Common Month</div>
              <div className="text-lg font-semibold text-white">{stats.most_common_month}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg">
              <div className="text-sm text-gray-400">Most Common Weekday</div>
              <div className="text-lg font-semibold text-white">{stats.most_common_weekday}</div>
            </div>
          </div>
        )}

        {/* Chart */}
        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderOther = (column) => {
    return (
      <div className="space-y-6">
        {/* Stats */}
        {column.data.stats && (
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg">
              <div className="text-sm text-gray-400">Unique Count</div>
              <div className="text-lg font-semibold text-white">{column.data.stats.unique_count || 0}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg">
              <div className="text-sm text-gray-400">Uniqueness Ratio</div>
              <div className="text-lg font-semibold text-white">{column.data.stats.uniqueness_ratio?.toFixed(3) || 0}</div>
            </div>
          </div>
        )}

        {/* Chart */}
        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderRightPanel = () => {
    if (!selectedColumn) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="text-gray-500 text-center">
            <div className="text-6xl mb-4">  \ud83d\udcca </div>
            <p>Select a column to view its analysis</p>
          </div>
        </div>
      );
    }

    const type = selectedColumn.classified_type;
    const colData = univariateData[selectedColumn.name] || {};
    
    return (
      <div className="space-y-6">
        <div className="bg-slate-800 p-4 rounded-lg">
          <h3 className="text-xl font-bold text-white mb-2">{selectedColumn.name}</h3>
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${getTypeColor(type)}`}>
            {type.replace('_', ' ')}
          </span>
        </div>

        {type === 'continuous_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'discrete_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'binary_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'categorical' && renderCategorical({ ...selectedColumn, data: colData })}
        {type === 'boolean' && renderBoolean({ ...selectedColumn, data: colData })}
        {type === 'datetime' && renderDatetime({ ...selectedColumn, data: colData })}
        {(type === 'high_cardinality' || type === 'free_text') && renderOther({ ...selectedColumn, data: colData })}
        {type === 'constant' && <div className="bg-slate-800 p-6 rounded-lg text-center text-gray-400">Constant column — all values are identical</div>}
      </div>
    );
  };

  return (
    <div className="flex h-full bg-slate-900">
      {/* Left Panel - Column List */}
      <div className="w-1/3 border-r border-slate-700 overflow-y-auto p-4">
        <h2 className="text-lg font-semibold text-white mb-4">Columns</h2>
        {renderColumnList()}
      </div>

      {/* Right Panel - Analysis */}
      <div className="w-2/3 overflow-y-auto p-4">
        {renderRightPanel()}
      </div>
    </div>
  );
};

export default Univariate;
