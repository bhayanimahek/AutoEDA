import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
} from 'recharts';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
} from '@tanstack/react-table';
import { AlertTriangle, Info } from 'lucide-react';

const Outliers = ({ edaData }) => {
  const outliers = edaData?.outliers || {};
  const hasOutlierError = Boolean(outliers?.error);

  const topOutlierRows = useMemo(
    () => (Array.isArray(outliers.top_outlier_rows) ? outliers.top_outlier_rows : []),
    [outliers.top_outlier_rows]
  );

  const anomalyScores = useMemo(
    () => (Array.isArray(outliers.anomaly_scores_normalized) ? outliers.anomaly_scores_normalized : []),
    [outliers.anomaly_scores_normalized]
  );

  // Calculate outlier percentage
  const outlierCount = Number(outliers.outlier_count) || 0;
  const totalRows = Number(outliers.total_rows) || 0;
  const backendOutlierPct = Number(outliers.outlier_pct);
  const outlierPct = Number.isFinite(backendOutlierPct)
    ? backendOutlierPct
    : totalRows > 0
      ? (outlierCount / totalRows) * 100
      : 0;

  const scatterSeries = useMemo(() => {
    const scatterPlotData = outliers.scatter_plot_data;
    if (!scatterPlotData || !Array.isArray(scatterPlotData.x_values) || !Array.isArray(scatterPlotData.y_values)) {
      return { normal: [], outlier: [] };
    }

    const pointCount = Math.min(scatterPlotData.x_values.length, scatterPlotData.y_values.length);
    if (pointCount === 0) return { normal: [], outlier: [] };

    let outlierMask = [];
    if (Array.isArray(scatterPlotData.outlier_mask)) {
      outlierMask = scatterPlotData.outlier_mask.map(Boolean);
    } else if (Array.isArray(scatterPlotData.labels)) {
      outlierMask = scatterPlotData.labels.map((label) => Number(label) === 1);
    } else if (Array.isArray(outliers.outlier_indices)) {
      const outlierIndexSet = new Set(
        outliers.outlier_indices
          .map((index) => Number(index))
          .filter((index) => Number.isInteger(index) && index >= 0 && index < pointCount)
      );
      outlierMask = Array.from({ length: pointCount }, (_, index) => outlierIndexSet.has(index));
    } else {
      outlierMask = Array.from({ length: pointCount }, () => false);
    }

    const normal = [];
    const outlier = [];

    for (let i = 0; i < pointCount; i += 1) {
      const point = {
        x: Number(scatterPlotData.x_values[i]),
        y: Number(scatterPlotData.y_values[i]),
      };

      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;

      if (outlierMask[i]) {
        outlier.push(point);
      } else {
        normal.push(point);
      }
    }

    return { normal, outlier };
  }, [outliers.scatter_plot_data, outliers.outlier_indices]);

  const histogramData = useMemo(() => {
    if (anomalyScores.length === 0) return [];

    const numericScores = anomalyScores
      .map((v) => Number(v))
      .filter((v) => Number.isFinite(v));

    if (numericScores.length === 0) return [];

    const min = Math.min(...numericScores);
    const max = Math.max(...numericScores);
    const binCount = 20;

    if (max === min) {
      return [{ bin: `${min.toFixed(2)}`, count: numericScores.length, binStart: min }];
    }

    const width = (max - min) / binCount;
    const bins = Array.from({ length: binCount }, (_, i) => ({
      binStart: min + i * width,
      binEnd: min + (i + 1) * width,
      count: 0,
    }));

    numericScores.forEach((score) => {
      let idx = Math.floor((score - min) / width);
      if (idx >= binCount) idx = binCount - 1;
      if (idx < 0) idx = 0;
      bins[idx].count += 1;
    });

    return bins.map((b) => ({
      bin: `${b.binStart.toFixed(2)}-${b.binEnd.toFixed(2)}`,
      binStart: b.binStart,
      count: b.count,
      isOutlierRegion: b.binStart >= 0.5,
    }));
  }, [anomalyScores]);

  // Prepare table columns
  const tableColumns = useMemo(() => {
    if (topOutlierRows.length === 0) return [];

    const firstRow = topOutlierRows[0];
    if (!firstRow || typeof firstRow !== 'object' || Array.isArray(firstRow)) return [];

    return Object.keys(firstRow).map((key) => ({
      accessorKey: key,
      header: key,
      cell: (info) => (
        <span className="text-gray-300 text-sm">
          {info.getValue() !== null ? String(info.getValue()) : 'null'}
        </span>
      ),
    }));
  }, [topOutlierRows]);

  // Create table instance
  const table = useReactTable({
    data: topOutlierRows,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
  });

  if (hasOutlierError) {
    return (
      <div className="flex items-center justify-center min-h-full bg-slate-900">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="bg-yellow-50 border-2 border-yellow-200 rounded-lg p-8 text-center max-w-md"
        >
          <AlertTriangle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-yellow-800 mb-2">
            Outlier Detection Error
          </h3>
          <p className="text-yellow-700">
            {outliers.error}
          </p>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 bg-slate-900 min-h-full">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h2 className="text-2xl font-bold text-white mb-6">Outlier Detection</h2>
      </motion.div>

      {/* Section 1: Summary Cards */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <div className="text-sm text-gray-400 mb-1">Outlier Count</div>
            <div className="text-2xl font-bold text-white">
              {outlierCount.toLocaleString()}
            </div>
          </div>

          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <div className="text-sm text-gray-400 mb-1">Outlier %</div>
            <div className="text-2xl font-bold text-white">
              {outlierPct.toFixed(1)}%
            </div>
          </div>

          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <div className="text-sm text-gray-400 mb-1">Numeric Columns Analyzed</div>
            <div className="text-2xl font-bold text-white">
              {outliers.numeric_columns_analyzed || outliers.numeric_columns_used?.length || 0}
            </div>
          </div>

          <div className="bg-slate-800 p-4 rounded-lg border border-slate-700">
            <div className="text-sm text-gray-400 mb-1">Detection Method</div>
            <div className="text-lg font-bold text-white">Isolation Forest</div>
            <div className="text-xs text-gray-500">PyOD Library</div>
          </div>
        </div>

        {/* Warning/Info Messages */}
        {outlierPct > 10 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-yellow-50 border border-yellow-200 rounded-lg p-4"
          >
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 text-yellow-600 mr-2" />
              <p className="text-yellow-800">
                High outlier rate ({outlierPct.toFixed(1)}%) - consider reviewing your data collection process
              </p>
            </div>
          </motion.div>
        )}

        {outlierPct < 1 && outlierPct > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="bg-blue-50 border border-blue-200 rounded-lg p-4"
          >
            <div className="flex items-center">
              <Info className="w-5 h-5 text-blue-600 mr-2" />
              <p className="text-blue-800">
                Low outlier rate ({outlierPct.toFixed(1)}%) - dataset appears clean
              </p>
            </div>
          </motion.div>
        )}
      </motion.div>

      {/* Section 2: Scatter Plot */}
      {(scatterSeries.normal.length > 0 || scatterSeries.outlier.length > 0) && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="bg-slate-800 rounded-lg p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Multivariate Outlier Detection</h3>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis
                  dataKey="x"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  name={outliers.scatter_plot_data?.x_col || 'X'}
                  label={{ value: outliers.scatter_plot_data?.x_col || 'X', position: 'insideBottom', offset: -10, fill: '#64748b' }}
                />
                <YAxis
                  dataKey="y"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  name={outliers.scatter_plot_data?.y_col || 'Y'}
                  label={{ value: outliers.scatter_plot_data?.y_col || 'Y', angle: -90, position: 'insideLeft', fill: '#64748b' }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                        <p>{outliers.scatter_plot_data?.x_col || 'X'}: {d.x.toFixed(3)}</p>
                        <p>{outliers.scatter_plot_data?.y_col || 'Y'}: {d.y.toFixed(3)}</p>
                      </div>
                    );
                  }}
                />
                <Legend />
                <Scatter name="Normal" data={scatterSeries.normal} fill="#3b82f6" opacity={0.65} />
                <Scatter name="Outlier" data={scatterSeries.outlier} fill="#ef4444" opacity={0.9} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      )}

      {/* Section 3: Anomaly Score Distribution */}
      {histogramData.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="bg-slate-800 rounded-lg p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Anomaly Score Distribution</h3>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData} margin={{ top: 10, right: 10, bottom: 40, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="bin" tick={{ fill: '#94a3b8', fontSize: 9 }} angle={-35} textAnchor="end" interval="preserveStartEnd" />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                        <p>Range: {d.bin}</p>
                        <p>Count: {d.count}</p>
                        <p>Region: {d.isOutlierRegion ? 'Outlier side (>= 0.5)' : 'Normal side (< 0.5)'}</p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="count" name="Count" radius={[2, 2, 0, 0]}>
                  {histogramData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.isOutlierRegion ? '#ef4444' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 text-sm text-gray-400">
            <p>Scores at or above 0.5 are considered outlier-leaning by the default threshold.</p>
            <p>Higher scores indicate more anomalous observations.</p>
          </div>
        </motion.div>
      )}

      {/* Section 4: Top Outlier Rows Table */}
      {topOutlierRows.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="bg-slate-800 rounded-lg p-6"
        >
          <h3 className="text-lg font-semibold text-white mb-4">Top 10 Most Anomalous Rows</h3>

          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-700">
              <thead className="bg-slate-700">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th
                        key={header.id}
                        className="px-6 py-3 text-left text-xs font-medium text-gray-300 uppercase tracking-wider"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="bg-slate-800 divide-y divide-slate-700">
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-700">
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
        </motion.div>
      )}
    </div>
  );
};

export default Outliers;

