import React, { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
} from '@tanstack/react-table';
import {
  Database,
  Columns,
  Copy,
  HardDrive,
  AlertTriangle,
  Target,
  Search,
  ArrowUpDown,
  Info,
  TrendingUp,
  TrendingDown,
  Minus,
  CheckCircle,
  XCircle,
  AlertCircle,
} from 'lucide-react';

const Overview = ({ edaData }) => {
  const [searchTerm, setSearchTerm] = useState('');

  // Check for error or empty data
  if (!edaData || edaData.error) {
    return (
      <div className="p-6 min-h-full">
        <div className="flex items-center justify-center min-h-full">
          <div className="text-center bg-yellow-50 border border-yellow-200 rounded-lg p-8 max-w-md">
            <Info className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-yellow-800 mb-2">
              Overview Data Unavailable
            </h3>
            <p className="text-yellow-700">
              {edaData?.error || 'No overview data available. Please upload a dataset to see the analysis.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const overview = edaData?.overview || {};
  const targetInfo = edaData?.target || {};
  const validityInfo = edaData?.validity || {};
  const columns = overview?.columns || [];

  // Calculate quality signals
  const highMissingColumns = columns.filter(c => (c.missing_pct || 0) > 50);
  const idColumns = columns.filter(c => c.classified_type === 'id_column');
  const duplicateRows = overview?.duplicate_rows || 0;
  const taskType = targetInfo?.task_type || 'unsupervised';

  // Quality signal banners
  const qualitySignals = [];
  if (highMissingColumns.length > 0) {
    qualitySignals.push({
      type: 'error',
      message: `⚠️ ${highMissingColumns.length} column(s) have over 50% missing values`,
    });
  }
  if (duplicateRows > 0) {
    qualitySignals.push({
      type: 'warning',
      message: `🔁 ${duplicateRows.toLocaleString()} duplicate rows detected`,
    });
  }
  if (idColumns.length > 0) {
    qualitySignals.push({
      type: 'info',
      message: `ℹ️ ${idColumns.map(c => c.name).join(', ')} appear to be ID columns and are excluded from analysis`,
    });
  }
  if (taskType === 'unsupervised') {
    qualitySignals.push({
      type: 'purple',
      message: '🔍 No clear target detected — showing unsupervised EDA',
    });
  }

  // Stat cards data
  const getStatStatus = (value, thresholds) => {
    if (thresholds.good !== undefined && value <= thresholds.good) return 'good';
    if (thresholds.warning !== undefined && value <= thresholds.warning) return 'warning';
    return 'bad';
  };

  const statCardsRow1 = [
    {
      title: 'Rows',
      value: overview?.shape?.[0]?.toLocaleString() || '0',
      icon: Database,
      status: 'good',
      statusIcon: CheckCircle,
    },
    {
      title: 'Columns',
      value: overview?.shape?.[1] || '0',
      icon: Columns,
      status: 'good',
      statusIcon: CheckCircle,
    },
    {
      title: 'Duplicate Rows',
      value: duplicateRows?.toLocaleString() || '0',
      icon: Copy,
      status: duplicateRows > 0 ? 'warning' : 'good',
      statusIcon: duplicateRows > 0 ? AlertCircle : CheckCircle,
    },
    {
      title: 'Memory MB',
      value: `${overview?.memory_mb || '0'} MB`,
      icon: HardDrive,
      status: overview?.memory_mb > 100 ? 'warning' : 'good',
      statusIcon: overview?.memory_mb > 100 ? AlertCircle : CheckCircle,
    },
  ];

  const statCardsRow2 = [
    {
      title: 'Missing Cells %',
      value: `${overview?.total_missing_pct?.toFixed(1) || '0'}%`,
      icon: AlertTriangle,
      status: getStatStatus(overview?.total_missing_pct || 0, { good: 5, warning: 15 }),
      statusIcon: getStatStatus(overview?.total_missing_pct || 0, { good: 5, warning: 15 }) === 'good' ? CheckCircle : 
                 getStatStatus(overview?.total_missing_pct || 0, { good: 5, warning: 15 }) === 'warning' ? AlertCircle : XCircle,
    },
    {
      title: 'Outlier Count',
      value: edaData?.outliers?.outlier_count?.toLocaleString() || '0',
      icon: Target,
      status: 'good',
      statusIcon: CheckCircle,
    },
    {
      title: 'Columns with Issues',
      value: columns.filter(c => (c.missing_pct || 0) > 0 || c.classified_type === 'constant').length,
      icon: AlertTriangle,
      status: columns.filter(c => (c.missing_pct || 0) > 0 || c.classified_type === 'constant').length > 0 ? 'warning' : 'good',
      statusIcon: columns.filter(c => (c.missing_pct || 0) > 0 || c.classified_type === 'constant').length > 0 ? AlertCircle : CheckCircle,
    },
    {
      title: 'Data Quality Score',
      value: validityInfo?.quality_score || 'N/A',
      icon: CheckCircle,
      status: validityInfo?.quality_score >= 80 ? 'good' : validityInfo?.quality_score >= 60 ? 'warning' : 'bad',
      statusIcon: validityInfo?.quality_score >= 80 ? CheckCircle : validityInfo?.quality_score >= 60 ? AlertCircle : XCircle,
    },
  ];

  const totalRows = Number(overview?.shape?.[0]) || 0;
  const missingColumnsCount = columns.filter((col) => Number(col.missing_pct) > 0).length;
  const constantColumns = columns.filter((col) => col.classified_type === 'constant');
  const highCardinalityColumns = columns.filter((col) => {
    const uniqueCount = Number(col.unique_count) || 0;
    return totalRows > 0 && (uniqueCount / totalRows) > 0.9;
  });

  const targetColName = targetInfo?.suggested_target;
  const targetUni = targetColName ? edaData?.univariate?.[targetColName] : null;
  const targetCounts = targetUni?.chart_data?.counts || [];
  const sortedTargetCounts = [...targetCounts].sort((a, b) => b - a);
  const classRatio = sortedTargetCounts.length >= 2 && Number(sortedTargetCounts[1]) > 0
    ? Number(sortedTargetCounts[0]) / Number(sortedTargetCounts[1])
    : null;

  const likelyWrongTypeColumns = columns.filter((col) => {
    const dtype = String(col.dtype || '').toLowerCase();
    const classifiedType = String(col.classified_type || '').toLowerCase();
    if (dtype.includes('object') && ['continuous_numeric', 'discrete_numeric', 'binary_numeric'].includes(classifiedType)) return true;
    if ((dtype.includes('int') || dtype.includes('float')) && ['categorical', 'free_text'].includes(classifiedType)) return true;
    return false;
  });

  const outlierCount = Number(edaData?.outliers?.outlier_count) || 0;
  const outlierPct = Number(edaData?.outliers?.outlier_pct) || (totalRows > 0 ? (outlierCount / totalRows) * 100 : 0);
  const isLargeDataset = totalRows > 20000 || Number(overview?.memory_mb) > 200;

  const classBalanceCheck = {
    title: 'Class balance',
    status: classRatio ? (classRatio > 3 ? 'warn' : 'pass') : 'warn',
    description: classRatio ? (classRatio > 3 ? `Imbalanced — ratio ${classRatio.toFixed(2)}:1` : 'Balanced') : 'Balance unavailable',
  };

  const basicChecks = [
    {
      title: 'No duplicate rows',
      status: duplicateRows > 0 ? 'fail' : 'pass',
      description: duplicateRows > 0 ? `${duplicateRows.toLocaleString()} duplicates found` : 'No duplicates',
    },
    {
      title: 'Missing values',
      status: missingColumnsCount > 0 ? 'warn' : 'pass',
      description: missingColumnsCount > 0 ? `${missingColumnsCount} columns have missing values` : 'Dataset is complete',
    },
    {
      title: 'Constant columns',
      status: constantColumns.length > 0 ? 'warn' : 'pass',
      description: constantColumns.length > 0 ? `${constantColumns.map((c) => c.name).slice(0, 3).join(', ')} are constant (zero variance)` : 'None found',
    },
    {
      title: 'High cardinality',
      status: highCardinalityColumns.length > 0 ? 'warn' : 'pass',
      description: highCardinalityColumns.length > 0 ? `${highCardinalityColumns.map((c) => c.name).slice(0, 3).join(', ')} have >90% unique values (possible IDs)` : 'None found',
    },
    ...(taskType === 'classification' ? [classBalanceCheck] : []),
    {
      title: 'Data types',
      status: likelyWrongTypeColumns.length > 0 ? 'warn' : 'pass',
      description: likelyWrongTypeColumns.length > 0 ? `${likelyWrongTypeColumns.length} columns may have wrong types` : 'All columns correctly typed',
    },
    {
      title: 'Outliers',
      status: outlierCount > 0 ? 'warn' : 'pass',
      description: `${outlierCount.toLocaleString()} multivariate outliers (${outlierPct.toFixed(1)}%)`,
    },
    {
      title: 'Large dataset',
      status: isLargeDataset ? 'warn' : 'pass',
      description: isLargeDataset ? 'Large dataset — some analyses sampled' : 'Dataset fits in memory',
    },
  ];

  const checkStyle = {
    pass: { icon: '✅', className: 'border-emerald-600/50 bg-emerald-950/20' },
    warn: { icon: '⚠️', className: 'border-amber-600/50 bg-amber-950/20' },
    fail: { icon: '❌', className: 'border-red-600/50 bg-red-950/20' },
  };

  // Filter columns based on search
  const filteredColumns = useMemo(() => {
    return columns.filter(column =>
      column.name.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [columns, searchTerm]);

  // Copy to clipboard function
  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
  };

  // Table columns definition
  const tableColumns = useMemo(() => [
    {
      accessorKey: 'name',
      header: 'Column Name',
      cell: (info) => {
        const value = info.getValue();
        return (
          <div className="group flex items-center gap-2">
            <span className="font-medium text-gray-900">{value}</span>
            <button
              onClick={() => copyToClipboard(value)}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-gray-100 rounded"
              title="Copy to clipboard"
            >
              <Copy className="w-4 h-4 text-gray-400" />
            </button>
          </div>
        );
      },
    },
    {
      accessorKey: 'classified_type',
      header: 'Classified Type',
      cell: (info) => {
        const type = info.getValue();
        const colorMap = {
          continuous_numeric: 'bg-blue-100 text-blue-800',
          discrete_numeric: 'bg-indigo-100 text-indigo-800',
          categorical: 'bg-purple-100 text-purple-800',
          boolean: 'bg-green-100 text-green-800',
          datetime: 'bg-teal-100 text-teal-800',
          high_cardinality: 'bg-orange-100 text-orange-800',
          id_column: 'bg-gray-100 text-gray-800',
          constant: 'bg-red-100 text-red-800',
          free_text: 'bg-yellow-100 text-yellow-800',
          binary_numeric: 'bg-indigo-100 text-indigo-800',
          unknown: 'bg-slate-100 text-slate-800',
        };
        return (
          <span
            className={`px-2 py-1 text-xs font-medium rounded-full ${colorMap[type] || colorMap.unknown}`}
          >
            {type.replace('_', ' ')}
          </span>
        );
      },
    },
    {
      accessorKey: 'dtype',
      header: 'Raw Dtype',
      cell: (info) => (
        <span className="text-gray-500 text-xs font-mono">{info.getValue()}</span>
      ),
    },
    {
      accessorKey: 'missing_pct',
      header: 'Missing %',
      cell: (info) => {
        const value = info.getValue() || 0;
        const colorClass = value <= 5 ? 'bg-green-500' : value <= 15 ? 'bg-yellow-500' : value <= 30 ? 'bg-orange-500' : 'bg-red-500';
        return (
          <div className="w-24">
            <div className="text-xs text-gray-600 mb-1">{value.toFixed(1)}%</div>
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div
                className={`${colorClass} h-1.5 rounded-full transition-all`}
                style={{ width: `${Math.min(value, 100)}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'unique_count',
      header: 'Unique Count',
      cell: (info) => (
        <span className="text-gray-600 text-sm">{info.getValue()?.toLocaleString()}</span>
      ),
    },
    {
      accessorKey: 'sample_values',
      header: 'Sample Values',
      cell: (info) => {
        const values = info.getValue() || [];
        const nonNullValues = values.filter(v => v != null && v !== '').slice(0, 3);
        return (
          <div className="flex flex-wrap gap-1">
            {nonNullValues.map((v, i) => (
              <span
                key={i}
                className="px-2 py-0.5 bg-gray-100 text-gray-700 text-xs rounded border border-gray-200"
              >
                {String(v).length > 15 ? String(v).slice(0, 15) + '...' : String(v)}
              </span>
            ))}
            {nonNullValues.length === 0 && <span className="text-gray-400 text-xs">No values</span>}
          </div>
        );
      },
    },
  ], []);

  // Table instance
  const table = useReactTable({
    data: filteredColumns,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const getStatusColor = (status) => {
    const colorMap = {
      good: 'bg-green-50 border-green-200 text-green-700',
      warning: 'bg-yellow-50 border-yellow-200 text-yellow-700',
      bad: 'bg-red-50 border-red-200 text-red-700',
    };
    return colorMap[status] || colorMap.good;
  };

  const getBannerColor = (type) => {
    const colorMap = {
      error: 'bg-red-50 border-red-200 text-red-800',
      warning: 'bg-orange-50 border-orange-200 text-orange-800',
      info: 'bg-blue-50 border-blue-200 text-blue-800',
      purple: 'bg-purple-50 border-purple-200 text-purple-800',
    };
    return colorMap[type] || colorMap.info;
  };

  const getTargetColor = (confidence) => {
    if (confidence >= 0.8) return 'bg-green-50 border-green-200 text-green-700';
    if (confidence >= 0.5) return 'bg-yellow-50 border-yellow-200 text-yellow-700';
    return 'bg-red-50 border-red-200 text-red-700';
  };

  return (
    <div className="p-6 min-h-full space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="text-2xl font-bold text-gray-900">Dataset Overview</h2>
      </motion.div>

      {/* Target Detection Card (prominent if supervised) */}
      {taskType !== 'unsupervised' && targetInfo?.suggested_target && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className={`p-6 rounded-lg border-2 ${getTargetColor(targetInfo?.confidence || 0)}`}
        >
          <div className="flex items-start gap-4">
            <Target className="w-8 h-8 mt-1" />
            <div className="flex-1">
              <h3 className="text-lg font-bold mb-2">Suggested Target Variable</h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="text-sm opacity-75">Column</div>
                  <div className="text-xl font-semibold">{targetInfo.suggested_target}</div>
                </div>
                <div>
                  <div className="text-sm opacity-75">Task Type</div>
                  <div className="text-xl font-semibold">{taskType.replace('_', ' ')}</div>
                </div>
                <div>
                  <div className="text-sm opacity-75">Confidence</div>
                  <div className="text-xl font-semibold">{((targetInfo.confidence || 0) * 100).toFixed(0)}%</div>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Quality Signal Banners */}
      {qualitySignals.length > 0 && (
        <div className="space-y-2">
          {qualitySignals.map((signal, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.2 + index * 0.1 }}
              className={`px-4 py-3 rounded-lg border ${getBannerColor(signal.type)}`}
            >
              <span className="text-sm font-medium">{signal.message}</span>
            </motion.div>
          ))}
        </div>
      )}

      {/* Stat Cards Row 1 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCardsRow1.map((card, index) => {
          const Icon = card.icon;
          const StatusIcon = card.statusIcon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.3 + index * 0.05 }}
              className={`p-4 rounded-lg border-2 transition-all duration-200 ${getStatusColor(card.status)}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium opacity-75">{card.title}</p>
                    <StatusIcon className="w-3 h-3" />
                  </div>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <Icon className="w-8 h-8 opacity-50" />
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Stat Cards Row 2 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCardsRow2.map((card, index) => {
          const Icon = card.icon;
          const StatusIcon = card.statusIcon;
          return (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.5 + index * 0.05 }}
              className={`p-4 rounded-lg border-2 transition-all duration-200 ${getStatusColor(card.status)}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium opacity-75">{card.title}</p>
                    <StatusIcon className="w-3 h-3" />
                  </div>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <Icon className="w-8 h-8 opacity-50" />
              </div>
            </motion.div>
          );
        })}
      </div>

      {edaData && (
        <section className="bg-slate-800 rounded-lg border border-slate-700 p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-white">Basic Dataset Checks</h3>
            <p className="text-slate-400 text-sm mt-1">Quick sanity checks before modeling</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {basicChecks.map((check) => {
              const style = checkStyle[check.status] || checkStyle.pass;
              return (
                <div key={check.title} className={`rounded-lg border p-4 ${style.className}`}>
                  <div className="flex items-start gap-3">
                    <span className="text-lg leading-none">{style.icon}</span>
                    <div>
                      <p className="font-semibold text-white">{check.title}</p>
                      <p className="text-sm text-slate-300 mt-1">{check.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {edaData && (
        <section className="bg-slate-800 rounded-lg border border-slate-700 p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Dataset Snapshot</h3>
          {Array.isArray(overview?.sample_rows) && overview.sample_rows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-700">
                <thead className="bg-slate-700">
                  <tr>
                    {(overview?.column_names || Object.keys(overview.sample_rows[0] || {})).slice(0, 12).map((columnName) => (
                      <th key={columnName} className="px-3 py-2 text-left text-xs font-medium text-slate-300 uppercase tracking-wider">
                        {columnName}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700">
                  {overview.sample_rows.slice(0, 5).map((row, rowIdx) => (
                    <tr key={`snapshot-row-${rowIdx}`} className="hover:bg-slate-700/40">
                      {(overview?.column_names || Object.keys(row || {})).slice(0, 12).map((columnName) => (
                        <td key={`${rowIdx}-${columnName}`} className="px-3 py-2 text-xs text-slate-200 whitespace-nowrap max-w-40 overflow-hidden text-ellipsis">
                          {String(row?.[columnName] ?? '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-400">No sample rows available.</p>
          )}
        </section>
      )}

      {/* Column Summary Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.7 }}
        className="bg-white rounded-lg shadow-sm border border-gray-200"
      >
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Column Summary</h3>
          
          {/* Search Input */}
          <div className="mb-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
              <input
                type="text"
                placeholder="Search columns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="flex items-center space-x-1">
                          <span>{flexRender(header.column.columnDef.header, header.getContext())}</span>
                          <ArrowUpDown className="w-3 h-3" />
                        </div>
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-gray-50">
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className="px-6 py-4 whitespace-nowrap text-sm">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredColumns.length === 0 && (
            <div className="text-center py-8 text-gray-500">
              No columns found matching "{searchTerm}"
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default Overview;
