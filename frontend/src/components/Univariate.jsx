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
      <div className="p-6 min-h-full flex items-center justify-center">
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
        if (type === 'continuous_numeric' || type === 'discrete_numeric' || type === 'binary_numeric') {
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
      binary_numeric: 'bg-green-100 text-green-800',
      categorical: 'bg-blue-100 text-blue-800',
      boolean: 'bg-blue-100 text-blue-800',
      datetime: 'bg-purple-100 text-purple-800',
      high_cardinality: 'bg-red-100 text-red-800',
      constant: 'bg-gray-100 text-gray-800',
      unknown: 'bg-gray-100 text-gray-800',
    };
    return colorMap[type] || colorMap.unknown;
  };

  const formatNumber = (value, digits = 3) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(digits);
  };

  const formatInt = (value) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    return n.toLocaleString();
  };

  const renderColumnList = () => {
    const sections = [
      { title: 'Numeric Columns', columns: groupedColumns.numeric, icon: '##' },
      { title: 'Categorical Columns', columns: groupedColumns.categorical, icon: '##' },
      { title: 'Boolean Columns', columns: groupedColumns.boolean, icon: '##' },
      { title: 'Datetime Columns', columns: groupedColumns.datetime, icon: '##' },
      { title: 'Other Columns', columns: groupedColumns.other, icon: '##' },
    ];

    return (
      <div className="space-y-4">
        {sections.map((section) => (
          section.columns.length > 0 && (
            <div key={section.title}>
              <h3 className="text-sm font-semibold text-slate-100 mb-2">
                {section.icon} {section.title}
              </h3>
              <div className="space-y-1">
                {section.columns.map((col) => (
                  <button
                    key={col.name}
                    onClick={() => setSelectedColumn(col)}
                    className={`
                      w-full text-left p-2 rounded-lg transition-colors duration-200 border
                      ${selectedColumn?.name === col.name
                        ? 'bg-blue-100 border-blue-300 text-blue-900'
                        : 'border-slate-700 hover:bg-slate-700 text-slate-200'
                      }
                    `}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-sm truncate">{col.name}</span>
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(col.classified_type)}`}>
                        {col.classified_type.replace('_', ' ')}
                      </span>
                    </div>
                    {col.missing_pct > 0 && (
                      <div className="text-xs text-orange-400 mt-1">
                        {Number(col.missing_pct || 0).toFixed(1)}% missing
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
        {stats && (
          <section className="bg-slate-800 rounded-lg p-4 border border-slate-700">
            <h4 className="text-white font-semibold mb-4">Statistics Table</h4>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                <p className="text-slate-300 text-sm font-medium mb-3">Central Tendency</p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between"><span className="text-slate-400">Mean</span><span className="text-white font-mono">{formatNumber(stats.mean)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Median</span><span className="text-white font-mono">{formatNumber(stats.median)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Mode</span><span className="text-white font-mono">{formatNumber(stats.mode)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Trimmed Mean (5%)</span><span className="text-white font-mono">{formatNumber(stats.trimmed_mean)}</span></div>
                </div>
              </div>
              <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-700">
                <p className="text-slate-300 text-sm font-medium mb-3">Spread & Shape</p>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between"><span className="text-slate-400">Std Dev</span><span className="text-white font-mono">{formatNumber(stats.std)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Variance</span><span className="text-white font-mono">{formatNumber(stats.variance)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">IQR</span><span className="text-white font-mono">{formatNumber(stats.iqr)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Skewness</span><span className="text-white font-mono">{formatNumber(stats.skewness)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">Kurtosis</span><span className="text-white font-mono">{formatNumber(stats.kurtosis)}</span></div>
                  <div className="flex items-center justify-between"><span className="text-slate-400">CV</span><span className="text-white font-mono">{formatNumber(stats.cv)}</span></div>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-slate-300 text-sm font-medium mb-2">Percentile Profile</p>
              <div className="bg-slate-900 rounded h-3 overflow-hidden flex border border-slate-700">
                <div className="bg-blue-900/60" style={{ width: '25%' }} />
                <div className="bg-blue-700/70" style={{ width: '25%' }} />
                <div className="bg-cyan-500/80" style={{ width: '25%' }} />
                <div className="bg-emerald-500/70" style={{ width: '25%' }} />
              </div>
              <div className="grid grid-cols-5 gap-2 mt-2 text-xs text-slate-400">
                <div>P5: <span className="text-slate-200 font-mono">{formatNumber(stats.p05)}</span></div>
                <div>P25: <span className="text-slate-200 font-mono">{formatNumber(stats.p25)}</span></div>
                <div>P50: <span className="text-slate-200 font-mono">{formatNumber(stats.median)}</span></div>
                <div>P75: <span className="text-slate-200 font-mono">{formatNumber(stats.p75)}</span></div>
                <div>P95: <span className="text-slate-200 font-mono">{formatNumber(stats.p95)}</span></div>
              </div>
            </div>
          </section>
        )}

        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderCategorical = (column) => {
    const stats = column.data.stats || {};
    const uniqueCount = Number(stats.unique_count) || 0;
    const entropy = Number(stats.entropy);
    const maxEntropy = uniqueCount > 1 ? Math.log(uniqueCount) : 0;
    const entropyHint = !Number.isFinite(entropy)
      ? 'Entropy unavailable'
      : entropy < 0.25 * maxEntropy
        ? 'Highly concentrated - one value dominates'
        : entropy > 0.75 * maxEntropy
          ? 'Well distributed - values are balanced'
          : 'Moderately distributed';

    return (
      <div className="space-y-6">
        {stats && (
          <section className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h4 className="text-white font-semibold mb-3">Categorical Summary</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700">
                <p className="text-slate-400">Total categories count</p>
                <p className="text-white font-semibold">{stats.unique_count ?? 0}</p>
              </div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700">
                <p className="text-slate-400">Top category</p>
                <p className="text-white font-semibold">{stats.mode || 'N/A'}</p>
                <p className="text-slate-300">{formatNumber(stats.mode_pct, 1)}%</p>
              </div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700">
                <p className="text-slate-400">Least common category</p>
                <p className="text-white font-semibold">{stats.least_common || 'N/A'}</p>
              </div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700 md:col-span-2">
                <p className="text-slate-400">Shannon Entropy</p>
                <p className="text-white font-semibold">{formatNumber(stats.entropy)}</p>
                <p className="text-slate-300 mt-1">{entropyHint}</p>
              </div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700">
                <p className="text-slate-400">Imbalance ratio</p>
                <p className="text-white font-semibold">{formatNumber(stats.imbalance_ratio)}</p>
              </div>
            </div>
          </section>
        )}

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
        {stats && (
          <section className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">True Count</div>
              <div className="text-lg font-semibold text-white">{stats.true_count || 0}</div>
              <div className="text-sm text-gray-400">{formatNumber(stats.true_pct, 1)}%</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">False Count</div>
              <div className="text-lg font-semibold text-white">{stats.false_count || 0}</div>
              <div className="text-sm text-gray-400">{formatNumber(100 - (Number(stats.true_pct) || 0), 1)}%</div>
            </div>
          </section>
        )}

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
        {stats && (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Min Date</div>
              <div className="text-lg font-semibold text-white">{stats.min?.split('T')[0] || stats.min_date?.split('T')[0]}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Max Date</div>
              <div className="text-lg font-semibold text-white">{stats.max?.split('T')[0] || stats.max_date?.split('T')[0]}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Range</div>
              <div className="text-lg font-semibold text-white">{stats.range_days} days</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Most Common Year</div>
              <div className="text-lg font-semibold text-white">{stats.most_common_year}</div>
            </div>
          </section>
        )}

        <ErrorBoundary>
          <ChartRenderer colName={column.name} colData={column.data} />
        </ErrorBoundary>
      </div>
    );
  };

  const renderOther = (column) => {
    return (
      <div className="space-y-6">
        {column.data?.stats && (
          <section className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Unique Count</div>
              <div className="text-lg font-semibold text-white">{column.data.stats.unique_count || 0}</div>
            </div>
            <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
              <div className="text-sm text-gray-400">Uniqueness Ratio</div>
              <div className="text-lg font-semibold text-white">{formatNumber(column.data.stats.uniqueness_ratio)}</div>
            </div>
          </section>
        )}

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
            <div className="text-6xl mb-4">##</div>
            <p>Select a column to view its analysis</p>
          </div>
        </div>
      );
    }

    const type = selectedColumn.classified_type;
    const colData = univariateData[selectedColumn.name] || {};
    const stats = colData.stats || {};
    const totalRows = Number(colData.total_count ?? edaData?.overview?.shape?.[0] ?? 0);
    const nonNullCount = Number(colData.non_null_count ?? totalRows - (colData.null_count || 0));
    const nullCount = Number(colData.null_count ?? 0);
    const nullPct = Number(colData.null_pct ?? selectedColumn.missing_pct ?? 0);
    const uniqueCount = Number(selectedColumn.unique_count ?? stats.unique_count ?? 0);
    const modeValue = stats.mode ?? 'N/A';
    const approxMemoryKB = ((uniqueCount * 8) / 1024).toFixed(2);

    return (
      <div className="space-y-6">
        {colData && (
          <section className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <h3 className="text-xl font-bold text-white mb-3">{selectedColumn.name}</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Data Type</p><p className="text-white font-semibold truncate">{selectedColumn.dtype || 'unknown'}</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Classified As</p><span className={`px-2 py-1 text-xs font-medium rounded-full ${getTypeColor(type)}`}>{type.replace('_', ' ')}</span></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Total Rows</p><p className="text-white font-semibold">{formatInt(totalRows)}</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Non-Null Count</p><p className="text-white font-semibold">{formatInt(nonNullCount)}</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Null Count + Null %</p><p className="text-white font-semibold">{formatInt(nullCount)} ({formatNumber(nullPct, 1)}%)</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Unique Values</p><p className="text-white font-semibold">{formatInt(uniqueCount)}</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Most Common Value</p><p className="text-white font-semibold truncate">{String(modeValue)}</p></div>
              <div className="bg-slate-900/50 rounded p-3 border border-slate-700"><p className="text-slate-400">Memory Usage (approx)</p><p className="text-white font-semibold">{approxMemoryKB} KB</p></div>
            </div>
          </section>
        )}

        {type === 'continuous_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'discrete_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'binary_numeric' && renderContinuousNumeric({ ...selectedColumn, data: colData })}
        {type === 'categorical' && renderCategorical({ ...selectedColumn, data: colData })}
        {type === 'boolean' && renderBoolean({ ...selectedColumn, data: colData })}
        {type === 'datetime' && renderDatetime({ ...selectedColumn, data: colData })}
        {(type === 'high_cardinality' || type === 'free_text') && renderOther({ ...selectedColumn, data: colData })}
        {type === 'constant' && <div className="bg-slate-800 p-6 rounded-lg text-center text-gray-400 border border-slate-700">Constant column - all values are identical</div>}
      </div>
    );
  };

  return (
    <div className="p-6 min-h-full">
      <div className="flex h-[calc(100vh-10rem)] bg-slate-900 rounded-lg border border-slate-700 overflow-hidden">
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
    </div>
  );
};

export default Univariate;
