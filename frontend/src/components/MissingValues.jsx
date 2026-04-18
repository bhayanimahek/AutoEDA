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
import { CheckCircle } from 'lucide-react';

function MissingHeatmap({ heatmapData }) {
  if (!heatmapData || !heatmapData.data || heatmapData.data.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#64748b' }}>
        No missing values to display in heatmap
      </div>
    );
  }

  const columns = heatmapData.columns || [];
  const data = heatmapData.data || [];

  const MAX_ROWS = 50;
  const MAX_COLS = 30;
  const displayData = data.slice(0, MAX_ROWS);
  const displayCols = columns.slice(0, MAX_COLS);

  const colMissingPct = displayCols.map((_, ci) => {
    const missing = displayData.filter((row) => row[ci] === 1).length;
    return Math.round((missing / displayData.length) * 100);
  });

  const CELL_W = Math.max(18, Math.min(36, Math.floor(900 / Math.max(1, displayCols.length))));
  const CELL_H = Math.max(6, Math.min(12, Math.floor(400 / Math.max(1, displayData.length))));
  const LABEL_W = 140;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 24, height: 14, background: '#1e3a5f', border: '1px solid #334155', borderRadius: 2 }} />
          <span style={{ color: '#94a3b8', fontSize: 12 }}>Present</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 24, height: 14, background: '#ef4444', borderRadius: 2 }} />
          <span style={{ color: '#94a3b8', fontSize: 12 }}>Missing</span>
        </div>
        <span style={{ color: '#64748b', fontSize: 11 }}>
          Showing {displayData.length} rows x {displayCols.length} columns
          {data.length > MAX_ROWS ? ` (of ${data.length} rows)` : ''}
        </span>
      </div>

      <div
        style={{
          background: '#1e293b',
          border: '1px solid #334155',
          borderRadius: 8,
          padding: '10px 16px',
          marginBottom: 16,
          fontSize: 12,
          color: '#94a3b8',
        }}
      >
        <strong style={{ color: '#e2e8f0' }}>How to read:</strong> Each row = one dataset row.
        Each column = one feature. <span style={{ color: '#ef4444' }}>Red cell</span> = value is
        missing. <span style={{ color: '#3b82f6' }}>Dark cell</span> = value is present.
        Columns with many red cells have high missingness.
      </div>

      <div style={{ overflowX: 'auto', overflowY: 'hidden' }}>
        <div style={{ display: 'flex', minWidth: LABEL_W + displayCols.length * CELL_W }}>
          <div style={{ width: LABEL_W, flexShrink: 0 }}>
            <div style={{ height: 52 }} />
            {displayData.map((_, ri) => (
              <div
                key={ri}
                style={{
                  height: CELL_H,
                  display: 'flex',
                  alignItems: 'center',
                  color: ri % 10 === 0 ? '#64748b' : 'transparent',
                  fontSize: 10,
                  paddingRight: 6,
                  justifyContent: 'flex-end',
                }}
              >
                Row {ri + 1}
              </div>
            ))}
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', height: 52, alignItems: 'flex-end', paddingBottom: 4 }}>
              {displayCols.map((col, ci) => (
                <div
                  key={ci}
                  title={col}
                  style={{
                    width: CELL_W,
                    flexShrink: 0,
                    textAlign: 'center',
                    writingMode: 'vertical-rl',
                    textOrientation: 'mixed',
                    transform: 'rotate(180deg)',
                    fontSize: 9,
                    color: '#94a3b8',
                    overflow: 'hidden',
                    maxHeight: 48,
                  }}
                >
                  {col.length > 12 ? `${col.slice(0, 12)}...` : col}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', marginBottom: 2 }}>
              {displayCols.map((col, ci) => (
                <div
                  key={ci}
                  title={`${col}: ${colMissingPct[ci]}% missing`}
                  style={{
                    width: CELL_W,
                    flexShrink: 0,
                    height: 6,
                    borderRadius: 1,
                    background: colMissingPct[ci] > 40 ? '#ef4444'
                      : colMissingPct[ci] > 20 ? '#f97316'
                        : colMissingPct[ci] > 5 ? '#eab308'
                          : colMissingPct[ci] > 0 ? '#3b82f6' : '#1e3a5f',
                    opacity: 0.8,
                  }}
                />
              ))}
            </div>

            {displayData.map((row, ri) => (
              <div key={ri} style={{ display: 'flex' }}>
                {displayCols.map((col, ci) => {
                  const isMissing = row[ci] === 1 || row[ci] === true;
                  return (
                    <div
                      key={ci}
                      title={`Row ${ri + 1}, ${col}: ${isMissing ? 'MISSING' : 'present'}`}
                      style={{
                        width: CELL_W,
                        height: CELL_H,
                        flexShrink: 0,
                        background: isMissing ? '#ef4444' : '#1e3a5f',
                        borderRight: '1px solid #0f172a',
                        borderBottom: '1px solid #0f172a',
                        opacity: isMissing ? 0.9 : 0.7,
                      }}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16 }}>
        <p style={{ color: '#64748b', fontSize: 11, marginBottom: 8 }}>
          Column missing % (color bar above columns):
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {displayCols.map((col, ci) => colMissingPct[ci] > 0 ? (
            <div
              key={ci}
              style={{
                background: '#1e293b',
                borderRadius: 6,
                padding: '4px 10px',
                border: `1px solid ${colMissingPct[ci] > 40 ? '#ef4444' : colMissingPct[ci] > 20 ? '#f97316' : '#eab308'}`,
                fontSize: 11,
              }}
            >
              <span style={{ color: '#e2e8f0' }}>{col}</span>
              <span style={{ color: '#ef4444', marginLeft: 6, fontWeight: 600 }}>
                {colMissingPct[ci]}%
              </span>
            </div>
          ) : null)}
        </div>
      </div>
    </div>
  );
}

const MissingValues = ({ edaData }) => {
  const data = edaData || {};
  const missing = edaData?.missing || {};
  const overviewColumns = edaData?.overview?.columns || [];
  const [expandedRows, setExpandedRows] = React.useState({});
  const [copiedColumn, setCopiedColumn] = React.useState(null);

  const totalMissingCells = Number(missing.total_missing_cells) || 0;
  const totalMissingPct = Number(missing.total_missing_pct) || 0;
  const totalRows = Number(edaData?.overview?.shape?.[0]) || 0;

  // Check if no missing values
  if (totalMissingCells === 0) {
    return (
      <div className="p-6 min-h-full bg-slate-900" style={{ padding: 24, minWidth: 0, width: '100%' }}>
        <div className="flex items-center justify-center min-h-full">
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
      </div>
    );
  }

  // Prepare per-column data
  const perColumnData = useMemo(() => {
    if (!missing.per_column || typeof missing.per_column !== 'object') return [];

    const typeMap = Object.fromEntries(overviewColumns.map((col) => [col.name, col.classified_type]));

    return Object.entries(missing.per_column)
      .map(([colName, colData]) => ({
        name: colName,
        shortName: colName.length > 18 ? `${colName.slice(0, 18)}...` : colName,
        count: Number(colData?.count) || 0,
        pct: Number(colData?.pct) || 0,
        type: colData?.classified_type || typeMap[colName] || 'unknown',
        recommendation: colData?.recommendation || 'Review manually',
        mcarHint: colData?.mcar_hint || 'cannot_determine',
      }))
      .sort((a, b) => b.pct - a.pct);
  }, [missing.per_column, overviewColumns]);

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

  const getRowBackground = (pct) => {
    if (pct > 40) return 'bg-red-950/20 border-red-700/30';
    if (pct > 20) return 'bg-amber-950/20 border-amber-700/30';
    if (pct > 5) return 'bg-yellow-950/20 border-yellow-700/30';
    return 'bg-slate-800 border-slate-700';
  };

  const getPatternSentence = (col) => {
    const missingCount = Number(col.count) || 0;
    const missingPct = Number(col.pct) || 0;
    const hint = String(col.mcarHint || '').toLowerCase();

    let patternText = 'Distribution suggests a potentially random pattern.';
    if (hint.includes('mar')) {
      patternText = 'Distribution suggests MAR pattern — missingness may correlate with other features.';
    } else if (hint.includes('mcar')) {
      patternText = 'Distribution suggests MCAR pattern — missingness appears largely random.';
    } else if (hint.includes('cannot')) {
      patternText = 'Missingness mechanism is unclear from available signals.';
    }

    return `${col.name} has ${missingCount.toLocaleString()} missing values (${missingPct.toFixed(1)}%). ${patternText}`;
  };

  const getFixCode = (col) => {
    const rec = String(col.recommendation || '').toLowerCase();
    const type = String(col.type || '').toLowerCase();

    if (rec.includes('drop')) {
      return `df.drop(columns=['${col.name}'], inplace=True)`;
    }
    if (rec.includes('mode') || ['categorical', 'boolean', 'discrete_numeric', 'binary_numeric'].includes(type)) {
      return `df['${col.name}'].fillna(df['${col.name}'].mode()[0], inplace=True)`;
    }
    return `df['${col.name}'].fillna(df['${col.name}'].median(), inplace=True)`;
  };

  const handleCopyFixCode = async (col) => {
    const code = getFixCode(col);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedColumn(col.name);
      setTimeout(() => setCopiedColumn(null), 1500);
    } catch {
      // no-op fallback
    }
  };

  return (
    <div className="p-6 min-h-full space-y-6 bg-slate-900" style={{ padding: 24, minWidth: 0, width: '100%' }}>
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
            <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
              <ResponsiveContainer width="100%" height={perColumnChartHeight}>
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

        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-2 px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <div className="col-span-3">Column</div>
            <div className="col-span-2">Missing Count</div>
            <div className="col-span-3">Missing %</div>
            <div className="col-span-2">Type</div>
            <div className="col-span-2">Recommendation</div>
          </div>

          {perColumnData.map((col) => {
            const isExpanded = Boolean(expandedRows[col.name]);
            const presentPct = Math.max(0, 100 - col.pct);
            return (
              <div key={col.name} className={`rounded-lg border ${getRowBackground(col.pct)}`}>
                <button
                  type="button"
                  onClick={() => setExpandedRows((prev) => ({ ...prev, [col.name]: !prev[col.name] }))}
                  className="w-full text-left px-3 py-3 hover:bg-slate-700/30 transition-colors"
                >
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <div className="col-span-3 text-sm text-slate-200 font-medium">{col.name}</div>
                    <div className="col-span-2 text-sm text-slate-300">{col.count.toLocaleString()}</div>
                    <div className="col-span-3">
                      <div className="text-xs text-slate-300 mb-1">{col.pct.toFixed(1)}%</div>
                      <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400" style={{ width: `${Math.min(100, col.pct)}%` }} />
                      </div>
                    </div>
                    <div className="col-span-2 text-xs text-slate-300 capitalize">{String(col.type || 'unknown').replace('_', ' ')}</div>
                    <div className="col-span-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getRecommendationColor(col.recommendation)}`}>
                        {col.recommendation}
                      </span>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3 space-y-3 border-t border-slate-700/60">
                    <p className="text-sm text-slate-200 pt-3">{getPatternSentence(col)}</p>
                    <p className="text-xs text-slate-400">MCAR hint: {col.mcarHint}</p>

                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-300">
                        <span>Present: {presentPct.toFixed(1)}% ({Math.max(0, totalRows - col.count).toLocaleString()})</span>
                        <span>Missing: {col.pct.toFixed(1)}% ({col.count.toLocaleString()})</span>
                      </div>
                      <div className="w-full h-3 bg-slate-700 rounded-full overflow-hidden flex">
                        <div className="bg-emerald-500" style={{ width: `${Math.min(100, presentPct)}%` }} />
                        <div className="bg-red-500" style={{ width: `${Math.min(100, col.pct)}%` }} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-slate-300">{col.recommendation}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyFixCode(col)}
                        className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs"
                      >
                        Copy Fix Code
                      </button>
                      {copiedColumn === col.name && <span className="text-xs text-emerald-400">Copied</span>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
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
          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={288}>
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
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="bg-slate-800 rounded-lg p-6"
      >
        <h3 className="text-lg font-semibold text-white mb-4">Missing Values Heatmap (Sample)</h3>
        <MissingHeatmap heatmapData={data.missing?.heatmap} />
      </motion.div>
    </div>
  );
};

export default MissingValues;

