import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { CheckCircle, AlertTriangle } from 'lucide-react';

const MissingValues = ({ edaData }) => {
  const missing = edaData?.missing || {};

  const totalMissingCells = Number(missing.total_missing_cells) || 0;
  const totalMissingPct = Number(missing.total_missing_pct) || 0;

  // Check if no missing values
  if (totalMissingCells === 0) {
    return (
      <div className="flex items-center justify-center min-h-full bg-slate-900">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-green-50 border-2 border-green-200 rounded-lg p-8 text-center max-w-md"
        >
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-green-800 mb-2">
            No Missing Values Found
          </h3>
          <p className="text-green-700">
            This dataset has complete data with no missing values.
          </p>
        </motion.div>
      </div>
    );
  }

  // Prepare per-column data
  const perColumnData = useMemo(() => {
    if (!missing.per_column || typeof missing.per_column !== 'object') return [];

    return Object.entries(missing.per_column)
      .map(([colName, colData]) => ({
        name: colName,
        shortName: colName.length > 18 ? `${colName.slice(0, 18)}...` : colName,
        count: Number(colData?.count) || 0,
        pct: Number(colData?.pct) || 0,
        recommendation: colData?.recommendation || 'Review manually',
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [missing.per_column]);

  const topPerColumnData = perColumnData.slice(0, 25);

  const perColumnChartHeight = Math.max(300, topPerColumnData.length * 30 + 80);

  const patternData = useMemo(() => {
    if (!missing.pattern_counts || typeof missing.pattern_counts !== 'object') return [];

    return Object.entries(missing.pattern_counts).map(([key, value]) => {
      if (key === '0_missing') return { bucket: '0 missing', rows: Number(value) || 0 };
      if (key === '5plus_missing' || key === '5+_missing') return { bucket: '5+ missing', rows: Number(value) || 0 };
      const num = key.split('_')[0];
      return { bucket: `${num} missing`, rows: Number(value) || 0 };
    });
  }, [missing.pattern_counts]);

  const heatmapData = useMemo(() => {
    const rawRows = Array.isArray(missing?.heatmap?.data) ? missing.heatmap.data : [];
    const columns = Array.isArray(missing?.heatmap?.columns) ? missing.heatmap.columns : [];

    if (rawRows.length === 0 || columns.length === 0) return [];

    const rowLimit = Math.min(rawRows.length, 40);
    const colLimit = Math.min(columns.length, 24);

    const output = [];
    for (let rowIndex = 0; rowIndex < rowLimit; rowIndex += 1) {
      for (let colIndex = 0; colIndex < colLimit; colIndex += 1) {
        const value = Number(rawRows[rowIndex]?.[colIndex]) || 0;
        output.push({
          row: rowIndex,
          col: colIndex,
          value,
          colName: columns[colIndex],
        });
      }
    }
    return output;
  }, [missing.heatmap]);

  const getBarColor = (pct) => {
    if (pct < 5) return '#10b981';
    if (pct <= 20) return '#f59e0b';
    return '#ef4444';
  };

  const getRecommendationColor = (recommendation) => {
    if (recommendation.includes('Drop') || recommendation.includes('dropping')) return 'bg-red-100 text-red-800';
    if (recommendation.includes('Impute')) return 'bg-yellow-100 text-yellow-800';
    return 'bg-blue-100 text-blue-800';
  };

  return (
    <div className="space-y-6 p-6 bg-slate-900 min-h-full">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="text-2xl font-bold text-white mb-6">Missing Values Analysis</h2>
      </motion.div>

      {/* Section 1: Summary Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <div className="text-sm text-gray-400 mb-1">Total Missing Cells</div>
          <div className="text-2xl font-bold text-white">
            {totalMissingCells.toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <div className="text-sm text-gray-400 mb-1">Total Missing %</div>
          <div className="text-2xl font-bold text-white">
            {totalMissingPct.toFixed(1)}%
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <div className="text-sm text-gray-400 mb-1">Rows With Any Missing</div>
          <div className="text-2xl font-bold text-white">
            {(Number(missing.rows_with_any_missing) || 0).toLocaleString()}
          </div>
        </div>

        <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
          <div className="text-sm text-gray-400 mb-1">Rows With All Missing</div>
          <div className="text-2xl font-bold text-white">
            {(Number(missing.rows_with_all_missing) || 0).toLocaleString()}
          </div>
        </div>
      </motion.div>

      {/* Section 2: Per-Column Missing Values */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
        className="bg-slate-800 rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Per-Column Missing Values</h3>

        {/* Bar Chart */}
        {topPerColumnData.length > 0 ? (
          <div className="mb-6 overflow-auto">
            <div style={{ height: perColumnChartHeight }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topPerColumnData}
                  layout="vertical"
                  margin={{ top: 10, right: 20, bottom: 10, left: 120 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                  <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                  <YAxis
                    type="category"
                    dataKey="shortName"
                    width={110}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                          <p className="font-medium">{d.name}</p>
                          <p>Missing: {d.count.toLocaleString()}</p>
                          <p>Percent: {d.pct.toFixed(2)}%</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="pct" name="Missing %" radius={[0, 3, 3, 0]}>
                    {topPerColumnData.map((entry, index) => (
                      <Cell key={index} fill={getBarColor(entry.pct)} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="bg-slate-900/50 rounded border border-slate-700 p-4 text-sm text-slate-400 mb-6">
            No per-column missing data available.
          </div>
        )}

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-700">
            <thead className="bg-slate-700">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Column
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Missing Count
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Missing %
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider">
                  Recommendation
                </th>
              </tr>
            </thead>
            <tbody className="bg-slate-800 divide-y divide-slate-700">
              {perColumnData.map((col, index) => (
                <tr key={index} className="hover:bg-slate-700">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {col.name}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-300">
                    {col.count.toLocaleString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`font-mono ${
                      col.pct > 20 ? 'text-red-400' :
                      col.pct > 5 ? 'text-yellow-400' :
                      'text-green-400'
                    }`}>
                      {col.pct.toFixed(1)}%
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${getRecommendationColor(col.recommendation)}`}>
                      {col.recommendation}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Section 3: Missing Pattern Distribution */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="bg-slate-800 rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Missing Pattern Distribution</h3>

        {patternData.length > 0 ? (
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={patternData} margin={{ top: 10, right: 20, left: 0, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="bucket" tick={{ fill: '#94a3b8', fontSize: 11 }} angle={-20} textAnchor="end" />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                        <p>{d.bucket}</p>
                        <p>Rows: {d.rows.toLocaleString()}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="rows" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="bg-slate-900/50 rounded border border-slate-700 p-4 text-sm text-slate-400">
            No pattern data available.
          </div>
        )}
      </motion.div>

      {/* Section 4: Missing Heatmap */}
      {heatmapData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="bg-slate-800 rounded-lg p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Missing Values Heatmap (Sample)</h3>

          <div className="h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={heatmapData} margin={{ top: 10, right: 20, bottom: 20, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="col" tick={{ fill: '#94a3b8', fontSize: 9 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                        <p>Row: {d.row}</p>
                        <p>Column: {d.colName}</p>
                        <p>Status: {d.value ? 'Missing' : 'Present'}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="value" name="Missing Marker">
                  {heatmapData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.value ? '#ef4444' : '#1e293b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 text-sm text-gray-400">
            <p>Red bars indicate missing entries in sampled row/column cells.</p>
            <p>Showing up to first 40 rows and 24 columns for readability.</p>
          </div>
        </motion.div>
      )}

      {heatmapData.length === 0 && (
        <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 text-slate-400 text-sm flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-400" />
          Heatmap preview unavailable for this dataset.
        </div>
      )}
    </div>
  );
};

export default MissingValues;

