import { useMemo, useState } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, ScatterChart, Scatter, Cell, PieChart, Pie, Legend,
  ComposedChart, AreaChart, Area, ReferenceLine
} from 'recharts'

const COLORS = ['#3b82f6','#6366f1','#8b5cf6','#ec4899','#10b981','#f59e0b','#ef4444','#06b6d4']

function NoChart({ reason }) {
  return (
    <div className="flex items-center justify-center h-32 bg-slate-800/50 rounded-lg border border-slate-700">
      <p className="text-slate-500 text-sm">{reason || 'No chart available'}</p>
    </div>
  )
}

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200 shadow-lg">
      <p className="font-medium mb-1">{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color }}>{p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}</p>
      ))}
    </div>
  )
}

function getChartTitle(chartType, colName) {
  if (chartType === 'histogram_with_kde') return `Frequency Distribution — ${colName}`
  if (chartType === 'bar') return `Value Counts — ${colName}`
  if (chartType === 'horizontal_bar') return `Category Distribution — ${colName} (Top 20)`
  if (chartType === 'line') return `Records Over Time — ${colName}`
  if (chartType === 'top_values_bar') return `Most Frequent Values — ${colName}`
  return colName || 'Chart'
}

function getChartDescription(chartType) {
  if (chartType === 'histogram_with_kde') {
    return 'Each bar shows how many rows fall in that value range. Taller bars = more common values.'
  }
  if (chartType === 'horizontal_bar') {
    return 'Bars sorted by frequency. Shows which categories dominate the dataset.'
  }
  if (chartType === 'line') {
    return 'Number of records per month. Peaks indicate periods of high data collection.'
  }
  if (chartType === 'bar' || chartType === 'top_values_bar') {
    return 'Count of each distinct value. Useful for seeing discrete distributions.'
  }
  return ''
}

function ChartCaption({ text }) {
  if (!text) return null
  return (
    <p
      style={{
        color: '#475569',
        fontSize: 11,
        fontStyle: 'italic',
        marginTop: 6,
        textAlign: 'center',
      }}
    >
      {text}
    </p>
  )
}

export default function ChartRenderer({ colName, colData }) {
  const [numBins, setNumBins] = useState(30)

  const chartType = colData?.chart_type
  const chartData = colData?.chart_data
  const stats = colData?.stats || {}

  const histData = useMemo(() => {
    if (chartType !== 'histogram_with_kde') return []

    const edges = chartData?.histogram?.bin_edges || []
    const rawCounts = chartData?.histogram?.counts || []
    if (edges.length < 2 || rawCounts.length === 0) return []

    if (numBins === 30) {
      return rawCounts.map((count, i) => ({
        bin: ((Number(edges[i]) + Number(edges[i + 1] || edges[i])) / 2).toFixed(2),
        count,
        range: `${Number(edges[i]).toFixed(2)} – ${Number(edges[i + 1] || edges[i]).toFixed(2)}`,
      }))
    }

    const step = Math.max(1, Math.floor(rawCounts.length / numBins))
    const rebinned = []
    for (let i = 0; i < rawCounts.length; i += step) {
      const group = rawCounts.slice(i, i + step)
      const sum = group.reduce((a, b) => a + b, 0)
      const upperIdx = Math.min(i + step, edges.length - 1)
      rebinned.push({
        bin: Number(edges[i]).toFixed(2),
        count: sum,
        range: `${Number(edges[i]).toFixed(2)} – ${Number(edges[upperIdx]).toFixed(2)}`,
      })
    }
    return rebinned
  }, [numBins, chartData, chartType])

  if (!colData) return <NoChart reason="No data received" />
  if (colData.skip) {
    return (
      <NoChart
        reason={
          colData.reason === 'id_column'
            ? 'ID column — excluded from analysis'
            : colData.reason === 'constant'
              ? 'Constant column — all values identical'
              : 'Excluded from analysis'
        }
      />
    )
  }
  if (colData.error) return <NoChart reason={'Error: ' + colData.error} />

  const { chart_type, chart_data } = colData
  const chartTitle = getChartTitle(chart_type, colName)
  const chartDescription = getChartDescription(chart_type)
  const xAxisLabel = colName || 'Value'

  if (!chart_type || chart_type === 'none' || !chart_data) return <NoChart reason="No chart for this column type" />

  if (chart_type === 'histogram_with_kde') {
    const { histogram, box } = chart_data || {}
    if (!histogram?.bin_edges?.length) return <NoChart reason="No histogram data" />

    const fenceMin = stats.iqr_lower_fence
    const fenceMax = stats.iqr_upper_fence

    return (
      <div className="space-y-4" style={{ width: '100%', minWidth: 0 }}>
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {[
            ['Mean', stats.mean, 'bg-slate-800'],
            ['Median', stats.median, 'bg-slate-800'],
            ['Std Dev', stats.std, 'bg-slate-800'],
            ['Skewness', stats.skewness, 'bg-slate-800'],
            [
              'Z-Score Outliers',
              colData.stats?.zscore_outliers ?? chart_data?.zscore_outliers ?? 0,
              (colData.stats?.zscore_outliers ?? chart_data?.zscore_outliers ?? 0) > 0
                ? 'bg-amber-900/40 border border-amber-700/40'
                : 'bg-green-900/40 border border-green-700/40',
            ],
          ].map(([label, val, cardClass]) => (
            <div key={label} className={`${cardClass} rounded p-2 text-center`}>
              <p className="text-slate-400 text-xs">{label}</p>
              <p className="text-white text-sm font-semibold">{val != null ? Number(val).toFixed(3) : '—'}</p>
            </div>
          ))}
        </div>

        <div>
          <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{chartTitle}</p>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <span style={{ color: '#64748b', fontSize: 12, whiteSpace: 'nowrap' }}>Bin size:</span>
            <input
              type="range"
              min={5}
              max={80}
              value={numBins}
              onChange={(e) => setNumBins(Number(e.target.value))}
              style={{ flex: 1, accentColor: '#3b82f6' }}
            />
            <span style={{ color: '#94a3b8', fontSize: 12, minWidth: 28 }}>{numBins}</span>
            <button
              type="button"
              onClick={() => setNumBins(30)}
              style={{
                fontSize: 11,
                color: '#64748b',
                background: 'none',
                border: '1px solid #334155',
                borderRadius: 4,
                padding: '2px 8px',
                cursor: 'pointer',
              }}
            >
              Reset
            </button>
          </div>

          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={histData} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                dataKey="bin"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                angle={-35}
                textAnchor="end"
                interval="preserveStartEnd"
                label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload
                  return (
                    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                      <p>Range: {d.range}</p>
                      <p>Count: {d.count}</p>
                    </div>
                  )
                }}
              />
              <Bar dataKey="count" fill="#3b82f6" opacity={0.85} radius={[2, 2, 0, 0]} name="Count" />
              {fenceMin != null && (
                <ReferenceLine
                  x={Number(fenceMin).toFixed(2)}
                  stroke="#ef4444"
                  strokeDasharray="4 2"
                  label={{ value: 'IQR Lo', fill: '#ef4444', fontSize: 9 }}
                />
              )}
              {fenceMax != null && (
                <ReferenceLine
                  x={Number(fenceMax).toFixed(2)}
                  stroke="#ef4444"
                  strokeDasharray="4 2"
                  label={{ value: 'IQR Hi', fill: '#ef4444', fontSize: 9 }}
                />
              )}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartCaption text={chartDescription} />
        </div>

        {box && (
          <div>
            <p className="text-slate-400 text-xs mb-2">Box Plot Summary</p>
            <div className="grid grid-cols-5 gap-1 text-center">
              {[['Min', box.min], ['Q1', box.q1], ['Median', box.median], ['Q3', box.q3], ['Max', box.max]].map(([label, val]) => (
                <div key={label} className="bg-slate-700 rounded p-2">
                  <p className="text-slate-400 text-xs">{label}</p>
                  <p className="text-white text-xs font-mono">{val != null ? Number(val).toFixed(2) : '—'}</p>
                </div>
              ))}
            </div>
            {stats.iqr_outlier_count > 0 && (
              <p className="text-amber-400 text-xs mt-2">IQR outliers detected: {stats.iqr_outlier_count} (below {Number(fenceMin).toFixed(2)} or above {Number(fenceMax).toFixed(2)})</p>
            )}
          </div>
        )}

        {chart_data?.cumulative?.x?.length > 0 && chart_data?.cumulative?.y?.length > 0 && (
          <section>
            <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>
              Cumulative Distribution — {colName}
            </p>
            <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart
                data={chart_data.cumulative.x.map((xVal, i) => ({
                  x: Number(xVal),
                  cumulativePct: Number(chart_data.cumulative.y[i] ?? 0) * 100,
                }))}
                margin={{ top: 5, right: 12, bottom: 20, left: 10 }}
                >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis
                  dataKey="x"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
                />
                <YAxis
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  domain={[0, 100]}
                  label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null
                    const d = payload[0].payload
                    return (
                      <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                        <p>Value: {Number(d.x).toFixed(3)}</p>
                        <p>Cumulative: {Number(d.cumulativePct).toFixed(2)}%</p>
                      </div>
                    )
                  }}
                />
                <ReferenceLine y={25} stroke="#64748b" strokeDasharray="4 2" label={{ value: '25%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={50} stroke="#64748b" strokeDasharray="4 2" label={{ value: '50%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={75} stroke="#64748b" strokeDasharray="4 2" label={{ value: '75%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={90} stroke="#64748b" strokeDasharray="4 2" label={{ value: '90%', fill: '#94a3b8', fontSize: 9 }} />
                <Area type="monotone" dataKey="cumulativePct" stroke="#22d3ee" fill="#22d3ee33" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {stats.normality && stats.normality.test !== 'none' && stats.normality.test !== 'failed' && (
          <div className={`text-xs px-3 py-2 rounded ${stats.normality.is_normal ? 'bg-green-900/40 text-green-400' : 'bg-amber-900/40 text-amber-400'}`}>
            {stats.normality.is_normal ? 'Normally distributed' : 'Not normally distributed'} ({stats.normality.test}, p={stats.normality.p_value})
          </div>
        )}

        {stats.transform_suggestion && stats.transform_suggestion !== 'No transform needed' && (
          <div className="text-xs px-3 py-2 rounded bg-blue-900/30 text-blue-300">
            Suggestion: {stats.transform_suggestion} - {stats.skew_interpretation}
          </div>
        )}
      </div>
    )
  }

  if (chart_type === 'bar') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label),
      count: chart_data.counts?.[i] ?? 0,
    }))

    return (
      <div style={{ width: '100%', minWidth: 0 }}>
        <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{chartTitle}</p>
        <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              angle={-35}
              textAnchor="end"
              label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 11 }}
              label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" name="Count" radius={[3, 3, 0, 0]}>
              {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartCaption text={chartDescription} />
      </div>
    )
  }

  if (chart_type === 'horizontal_bar') {
    const labels = chart_data.labels || []
    const counts = chart_data.counts || []
    const pcts = chart_data.pcts || []
    let data = labels.map((label, i) => ({
      label: String(label).length > 22 ? String(label).slice(0, 22) + '…' : String(label),
      fullLabel: String(label),
      count: counts[i] ?? 0,
      pct: pcts[i] ?? 0,
    }))
    if (chart_data.others_count > 0) {
      data.push({ label: 'Others', fullLabel: 'Others', count: chart_data.others_count, pct: 0 })
    }
    const paretoData = labels.map((label, idx) => ({
      label: String(label).length > 22 ? String(label).slice(0, 22) + '…' : String(label),
      fullLabel: String(label),
      count: counts[idx] ?? 0,
      pct: pcts[idx] ?? 0,
      cumulativePct: Number(chart_data.cumulative_pct?.[idx] ?? 0),
    }))

    data.sort((a, b) => b.count - a.count)
    paretoData.sort((a, b) => b.count - a.count)
    const height = Math.max(200, data.length * 32 + 60)

    return (
      <div className="space-y-4" style={{ width: '100%', minWidth: 0 }}>
        <div>
          <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{chartTitle}</p>
          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={height}>
              <BarChart data={data} layout="vertical" margin={{ top: 5, right: 60, bottom: 5, left: 120 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
              <XAxis
                type="number"
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="label"
                tick={{ fill: '#94a3b8', fontSize: 11 }}
                width={115}
                label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload
                  return (
                    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                      <p className="font-medium">{d.fullLabel}</p>
                      <p>Count: {d.count}</p>
                      {d.pct > 0 && <p>Share: {d.pct}%</p>}
                    </div>
                  )
                }}
              />
              <Bar dataKey="count" name="Count" radius={[0, 3, 3, 0]}>
                {data.map((entry, i) => (
                  <Cell key={i} fill={entry.label === 'Others' ? '#6b7280' : COLORS[i % COLORS.length]} />
                ))}
              </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ChartCaption text={chartDescription} />
        </div>

        {chart_data?.cumulative_pct?.length > 0 && (
          <section>
            <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>
              Pareto Analysis — {colName}
            </p>
            <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
              <ResponsiveContainer width="100%" height={260}>
                <ComposedChart data={paretoData} margin={{ top: 5, right: 25, bottom: 40, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
                />
                <YAxis yAxisId="left" tick={{ fill: '#94a3b8', fontSize: 10 }} label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar yAxisId="left" dataKey="count" name="Count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cumulativePct" name="Cumulative %" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </div>
    )
  }

  if (chart_type === 'line') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label),
      count: chart_data.counts?.[i] ?? 0,
    }))
    const dateBreakdown = [
      { title: 'By Year', payload: chart_data?.year_counts },
      { title: 'By Month', payload: chart_data?.month_counts },
      { title: 'By Weekday', payload: chart_data?.weekday_counts },
      ...(chart_data?.hour_counts ? [{ title: 'By Hour of Day', payload: chart_data.hour_counts }] : []),
    ].filter((item) => item?.payload?.labels?.length > 0)

    return (
      <div className="space-y-4" style={{ width: '100%', minWidth: 0 }}>
        <div>
          <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{chartTitle}</p>
          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={data} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis
                dataKey="label"
                tick={{ fill: '#94a3b8', fontSize: 9 }}
                angle={-35}
                textAnchor="end"
                interval="preserveStartEnd"
                label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
              />
              <YAxis
                tick={{ fill: '#94a3b8', fontSize: 10 }}
                label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Area type="monotone" dataKey="count" name="Records" stroke="#10b981" fill="url(#areaGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <ChartCaption text={chartDescription} />
        </div>

        {dateBreakdown.length > 0 && (
          <section>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {dateBreakdown.map(({ title, payload }) => (
                <div key={title} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700">
                  <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{title} — {colName}</p>
                  <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
                    <ResponsiveContainer width="100%" height={180}>
                      <BarChart
                      data={(payload.labels || []).map((label, i) => ({
                        label: String(label),
                        count: Number(payload.counts?.[i] ?? 0),
                      }))}
                      margin={{ top: 5, right: 8, bottom: 20, left: 0 }}
                      >
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: '#94a3b8', fontSize: 9 }}
                        interval="preserveStartEnd"
                        label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
                      />
                      <YAxis
                        tick={{ fill: '#94a3b8', fontSize: 9 }}
                        label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  if (chart_type === 'top_values_bar') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label).length > 18 ? String(label).slice(0, 18) + '…' : String(label),
      count: chart_data.counts?.[i] ?? 0,
    }))

    return (
      <div style={{ width: '100%', minWidth: 0 }}>
        <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 500, marginBottom: 6, textAlign: 'center' }}>{chartTitle}</p>
        <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data} margin={{ top: 5, right: 10, bottom: 50, left: 10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              angle={-35}
              textAnchor="end"
              label={{ value: xAxisLabel, position: 'insideBottom', offset: -8, fill: '#64748b', fontSize: 11 }}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 10 }}
              label={{ value: 'Count', angle: -90, position: 'insideLeft', offset: 10, fill: '#64748b', fontSize: 11 }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="count" name="Count" fill="#8b5cf6" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <ChartCaption text={chartDescription} />
      </div>
    )
  }

  return <NoChart reason={'Unhandled chart type: ' + chart_type} />
}

