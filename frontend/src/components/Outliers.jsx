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
  const univariate = edaData?.univariate || {};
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

  const formatNum = (value, digits = 3) => {
    const n = Number(value);
    if (!Number.isFinite(n)) return '—';
    return n.toFixed(digits);
  };

  const clampPct = (value) => Math.max(0, Math.min(100, value));

  const getPositionPct = (value, min, max) => {
    const v = Number(value);
    const minV = Number(min);
    const maxV = Number(max);
    if (!Number.isFinite(v) || !Number.isFinite(minV) || !Number.isFinite(maxV) || maxV <= minV) return 0;
    return clampPct(((v - minV) / (maxV - minV)) * 100);
  };

  const perFeatureOutlierCards = useMemo(() => {
    const numericCols = Array.isArray(outliers.numeric_columns_used) ? outliers.numeric_columns_used : [];
    if (numericCols.length === 0) return [];

    const cards = numericCols
      .map((colName) => {
        const colUni = univariate?.[colName];
        const stats = colUni?.stats || {};
        const chartData = colUni?.chart_data || {};
        const box = chartData?.box || {};
        const histogram = chartData?.histogram || {};

        const iqrOutlierCount = Number(stats.iqr_outlier_count) || 0;
        const totalCount = Number(colUni?.non_null_count) || 0;
        const outlierPct = totalCount > 0 ? (iqrOutlierCount / totalCount) * 100 : 0;

        return {
          colName,
          stats,
          chartData,
          box,
          histogram,
          iqrOutlierCount,
          outlierPct,
          hasBox: Number.isFinite(Number(box.min)) && Number.isFinite(Number(box.max)),
        };
      })
      .filter((card) => card?.chartData && Object.keys(card.chartData).length > 0)
      .sort((a, b) => b.iqrOutlierCount - a.iqrOutlierCount);

    return cards.slice(0, 8);
  }, [outliers.numeric_columns_used, univariate]);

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
      <div className="p-6 min-h-full bg-slate-900" style={{ padding: 24, minWidth: 0, width: '100%' }}>
        <div className="flex items-center justify-center min-h-full">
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
      </div>
    );
  }

  return (
    <div className="p-6 min-h-full space-y-6 bg-slate-900" style={{ padding: 24, minWidth: 0, width: '100%' }}>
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

          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={320}>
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

      {outliers && perFeatureOutlierCards.length > 0 && (
        <section>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.35 }}
            className="space-y-4"
          >
            <div className="bg-slate-800 rounded-lg p-4 border border-slate-700">
              <h3 className="text-lg font-semibold text-white">Per-Feature Outlier Analysis</h3>
              <p className="text-slate-400 text-sm">Top {perFeatureOutlierCards.length} numeric features by IQR outlier count</p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {perFeatureOutlierCards.map((feature) => {
                const minV = Number(feature.box?.min);
                const maxV = Number(feature.box?.max);
                const q1 = Number(feature.box?.q1);
                const median = Number(feature.box?.median);
                const q3 = Number(feature.box?.q3);
                const outliersList = Array.isArray(feature.box?.outliers) ? feature.box.outliers : [];
                const lowerFence = Number(feature.stats?.iqr_lower_fence);
                const upperFence = Number(feature.stats?.iqr_upper_fence);
                const edges = Array.isArray(feature.histogram?.bin_edges) ? feature.histogram.bin_edges : [];
                const counts = Array.isArray(feature.histogram?.counts) ? feature.histogram.counts : [];
                const miniHistData = counts.map((count, idx) => {
                  const left = Number(edges[idx]);
                  const right = Number(edges[idx + 1]);
                  const center = Number.isFinite(left) && Number.isFinite(right) ? (left + right) / 2 : idx;
                  const outsideFence = Number.isFinite(lowerFence) && Number.isFinite(upperFence) && Number.isFinite(center)
                    ? (center < lowerFence || center > upperFence)
                    : false;
                  return { idx, count: Number(count) || 0, outsideFence };
                });

                return (
                  <div key={feature.colName} className="bg-slate-800 rounded-lg border border-slate-700 p-4 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <h4 className="text-white font-semibold truncate">{feature.colName}</h4>
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-900/40 text-amber-300 border border-amber-700/40">
                        IQR Outliers: {feature.iqrOutlierCount.toLocaleString()}
                      </span>
                    </div>

                    {feature.hasBox && (
                      <div className="space-y-3">
                        <div className="relative h-14 bg-slate-900/70 border border-slate-700 rounded">
                          <div
                            className="absolute top-1/2 h-0.5 bg-slate-500"
                            style={{
                              left: `${getPositionPct(minV, minV, maxV)}%`,
                              width: `${Math.max(0.5, getPositionPct(maxV, minV, maxV) - getPositionPct(minV, minV, maxV))}%`,
                              transform: 'translateY(-50%)'
                            }}
                          />
                          <div
                            className="absolute top-1/2 h-7 bg-blue-500/70 border border-blue-300/70 rounded"
                            style={{
                              left: `${getPositionPct(q1, minV, maxV)}%`,
                              width: `${Math.max(1, getPositionPct(q3, minV, maxV) - getPositionPct(q1, minV, maxV))}%`,
                              transform: 'translateY(-50%)'
                            }}
                          />
                          <div
                            className="absolute top-2 bottom-2 w-0.5 bg-white"
                            style={{ left: `${getPositionPct(median, minV, maxV)}%` }}
                          />
                          {outliersList.slice(0, 15).map((outlierValue, outlierIdx) => (
                            <span
                              key={`${feature.colName}-outlier-${outlierIdx}`}
                              className="absolute top-1/2 w-1.5 h-1.5 bg-red-500 rounded-full"
                              style={{
                                left: `${getPositionPct(outlierValue, minV, maxV)}%`,
                                transform: 'translate(-50%, -50%)'
                              }}
                            />
                          ))}
                        </div>
                        <div className="grid grid-cols-5 gap-1 text-[11px] text-slate-300">
                          <div>Min: <span className="font-mono">{formatNum(minV, 2)}</span></div>
                          <div>Q1: <span className="font-mono">{formatNum(q1, 2)}</span></div>
                          <div>Median: <span className="font-mono">{formatNum(median, 2)}</span></div>
                          <div>Q3: <span className="font-mono">{formatNum(q3, 2)}</span></div>
                          <div>Max: <span className="font-mono">{formatNum(maxV, 2)}</span></div>
                        </div>
                      </div>
                    )}

                    {miniHistData.length > 0 && (
                      <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
                        <ResponsiveContainer width="100%" height={100}>
                          <BarChart data={miniHistData} margin={{ top: 2, right: 0, bottom: 2, left: 0 }}>
                            <Tooltip
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const d = payload[0].payload;
                                return (
                                  <div className="bg-slate-800 border border-slate-600 rounded px-2 py-1 text-xs text-slate-200">
                                    <p>Bin #{d.idx + 1}</p>
                                    <p>Count: {d.count}</p>
                                    <p>{d.outsideFence ? 'Outside IQR fence' : 'Inside IQR fence'}</p>
                                  </div>
                                );
                              }}
                            />
                            <Bar dataKey="count" radius={[1, 1, 0, 0]}>
                              {miniHistData.map((bin, binIdx) => (
                                <Cell key={`${feature.colName}-bin-${binIdx}`} fill={bin.outsideFence ? '#ef4444' : '#3b82f6'} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    )}

                    <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                      <div className="bg-slate-900/60 border border-slate-700 rounded p-2 text-slate-300">Mean: <span className="text-white font-mono">{formatNum(feature.stats?.mean)}</span></div>
                      <div className="bg-slate-900/60 border border-slate-700 rounded p-2 text-slate-300">Std: <span className="text-white font-mono">{formatNum(feature.stats?.std)}</span></div>
                      <div className="bg-slate-900/60 border border-slate-700 rounded p-2 text-slate-300">IQR: <span className="text-white font-mono">{formatNum(feature.stats?.iqr)}</span></div>
                      <div className="bg-slate-900/60 border border-slate-700 rounded p-2 text-slate-300">Outliers: <span className="text-white font-mono">{feature.iqrOutlierCount.toLocaleString()}</span></div>
                      <div className="bg-slate-900/60 border border-slate-700 rounded p-2 text-slate-300">Outlier %: <span className="text-white font-mono">{formatNum(feature.outlierPct, 2)}%</span></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </section>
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

          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={288}>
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

          <div className="overflow-x-auto" style={{ overflowX: 'auto', width: '100%' }}>
            <table className="min-w-full divide-y divide-slate-700" style={{ width: '100%', tableLayout: 'auto' }}>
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

