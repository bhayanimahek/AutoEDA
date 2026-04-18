import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, ScatterChart, Scatter, Cell, PieChart, Pie, Legend,
  ComposedChart, AreaChart, Area, ReferenceLine
} from 'recharts'

const COLORS = ['#3b82f6','#6366f1','#8b5cf6','#ec4899','#10b981','#f59e0b','#ef4444','#06b6d4']
const DARK = { background: 'transparent', color: '#e2e8f0' }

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

export default function ChartRenderer({ colName, colData }) {
  if (!colData) return <NoChart reason="No data received" />
  if (colData.skip) return <NoChart reason={colData.reason === 'id_column' ? 'ID column — excluded from analysis' : colData.reason === 'constant' ? 'Constant column — all values identical' : 'Excluded from analysis'} />
  if (colData.error) return <NoChart reason={'Error: ' + colData.error} />

  const { chart_type, chart_data, stats } = colData
  if (!chart_type || chart_type === 'none' || !chart_data) return <NoChart reason="No chart for this column type" />

  // -- HISTOGRAM WITH KDE (continuous numeric) --------------------------------
  if (chart_type === 'histogram_with_kde') {
    const { histogram, box } = chart_data || {}
    if (!histogram?.bin_edges?.length) return <NoChart reason="No histogram data" />

    const edges = histogram.bin_edges
    const data = histogram.counts.map((count, i) => ({
      bin: ((edges[i] + edges[i + 1]) / 2).toFixed(2),
      count,
      range: `${Number(edges[i]).toFixed(2)} – ${Number(edges[i+1]).toFixed(2)}`
    }))

    const s = stats || {}
    const fenceMin = s.iqr_lower_fence
    const fenceMax = s.iqr_upper_fence

    return (
      <div className="space-y-4">
        {/* Stats row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          {[
            ['Mean', s.mean, 'bg-slate-800'],
            ['Median', s.median, 'bg-slate-800'],
            ['Std Dev', s.std, 'bg-slate-800'],
            ['Skewness', s.skewness, 'bg-slate-800'],
            ['Z-Score Outliers', colData.stats?.zscore_outliers ?? chart_data?.zscore_outliers ?? 0, (colData.stats?.zscore_outliers ?? chart_data?.zscore_outliers ?? 0) > 0 ? 'bg-amber-900/40 border border-amber-700/40' : 'bg-green-900/40 border border-green-700/40']
          ].map(([label, val, cardClass]) => (
            <div key={label} className={`${cardClass} rounded p-2 text-center`}>
              <p className="text-slate-400 text-xs">{label}</p>
              <p className="text-white text-sm font-semibold">{val != null ? Number(val).toFixed(3) : '—'}</p>
            </div>
          ))}
        </div>

        {/* Histogram */}
        <div>
          <p className="text-slate-400 text-xs mb-2">Distribution (Histogram)</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={data} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="bin" tick={{ fill: '#94a3b8', fontSize: 10 }} angle={-35} textAnchor="end" interval="preserveStartEnd" />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
              <Tooltip content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload
                return (
                  <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                    <p>Range: {d.range}</p>
                    <p>Count: {d.count}</p>
                  </div>
                )
              }} />
              <Bar dataKey="count" fill="#3b82f6" opacity={0.85} radius={[2,2,0,0]} name="Count" />
              {fenceMin != null && <ReferenceLine x={Number(fenceMin).toFixed(2)} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'IQR Lo', fill: '#ef4444', fontSize: 9 }} />}
              {fenceMax != null && <ReferenceLine x={Number(fenceMax).toFixed(2)} stroke="#ef4444" strokeDasharray="4 2" label={{ value: 'IQR Hi', fill: '#ef4444', fontSize: 9 }} />}
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Box plot summary */}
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
            {s.iqr_outlier_count > 0 && (
              <p className="text-amber-400 text-xs mt-2">IQR outliers detected: {s.iqr_outlier_count} (below {Number(fenceMin).toFixed(2)} or above {Number(fenceMax).toFixed(2)})</p>
            )}
          </div>
        )}

        {/* Cumulative Distribution */}
        {chart_data?.cumulative?.x?.length > 0 && chart_data?.cumulative?.y?.length > 0 && (
          <section>
            <p className="text-slate-400 text-xs mb-2">Cumulative Distribution — {colName}</p>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart
                data={chart_data.cumulative.x.map((xVal, i) => ({
                  x: Number(xVal),
                  cumulativePct: Number(chart_data.cumulative.y[i] ?? 0) * 100
                }))}
                margin={{ top: 5, right: 12, bottom: 20, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="x" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} domain={[0, 100]} />
                <Tooltip content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  const d = payload[0].payload
                  return (
                    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                      <p>Value: {Number(d.x).toFixed(3)}</p>
                      <p>Cumulative: {Number(d.cumulativePct).toFixed(2)}%</p>
                    </div>
                  )
                }} />
                <ReferenceLine y={25} stroke="#64748b" strokeDasharray="4 2" label={{ value: '25%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={50} stroke="#64748b" strokeDasharray="4 2" label={{ value: '50%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={75} stroke="#64748b" strokeDasharray="4 2" label={{ value: '75%', fill: '#94a3b8', fontSize: 9 }} />
                <ReferenceLine y={90} stroke="#64748b" strokeDasharray="4 2" label={{ value: '90%', fill: '#94a3b8', fontSize: 9 }} />
                <Area type="monotone" dataKey="cumulativePct" stroke="#22d3ee" fill="#22d3ee33" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </section>
        )}

        {/* Normality */}
        {s.normality && s.normality.test !== 'none' && s.normality.test !== 'failed' && (
          <div className={`text-xs px-3 py-2 rounded ${s.normality.is_normal ? 'bg-green-900/40 text-green-400' : 'bg-amber-900/40 text-amber-400'}`}>
            {s.normality.is_normal ? 'Normally distributed' : 'Not normally distributed'} ({s.normality.test}, p={s.normality.p_value})
          </div>
        )}

        {/* Transform suggestion */}
        {s.transform_suggestion && s.transform_suggestion !== 'No transform needed' && (
          <div className="text-xs px-3 py-2 rounded bg-blue-900/30 text-blue-300">
            Suggestion: {s.transform_suggestion} - {s.skew_interpretation}
          </div>
        )}
      </div>
    )
  }

  // -- BAR (discrete numeric) -------------------------------------------------
  if (chart_type === 'bar') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label), count: chart_data.counts?.[i] ?? 0
    }))
    return (
      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} angle={-35} textAnchor="end" />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" name="Count" radius={[3,3,0,0]}>
            {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }

  // -- HORIZONTAL BAR (categorical) -------------------------------------------
  if (chart_type === 'horizontal_bar') {
    const labels = chart_data.labels || []
    const counts = chart_data.counts || []
    const pcts = chart_data.pcts || []
    let data = labels.map((label, i) => ({
      label: String(label).length > 22 ? String(label).slice(0, 22) + '…' : String(label),
      fullLabel: String(label),
      count: counts[i] ?? 0,
      pct: pcts[i] ?? 0
    }))
    if (chart_data.others_count > 0) {
      data.push({ label: 'Others', fullLabel: 'Others', count: chart_data.others_count, pct: 0 })
    }
    const paretoData = labels.map((label, idx) => ({
      label: String(label).length > 22 ? String(label).slice(0, 22) + '…' : String(label),
      fullLabel: String(label),
      count: counts[idx] ?? 0,
      pct: pcts[idx] ?? 0,
      cumulativePct: Number(chart_data.cumulative_pct?.[idx] ?? 0)
    }))
    // Sort descending
    data.sort((a, b) => b.count - a.count)
    paretoData.sort((a, b) => b.count - a.count)
    const height = Math.max(200, data.length * 32 + 60)

    return (
      <div className="space-y-4">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} layout="vertical" margin={{ top: 5, right: 60, bottom: 5, left: 120 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
            <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} />
            <YAxis type="category" dataKey="label" tick={{ fill: '#94a3b8', fontSize: 11 }} width={115} />
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.length) return null
              const d = payload[0].payload
              return (
                <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                  <p className="font-medium">{d.fullLabel}</p>
                  <p>Count: {d.count}</p>
                  {d.pct > 0 && <p>Share: {d.pct}%</p>}
                </div>
              )
            }} />
            <Bar dataKey="count" name="Count" radius={[0,3,3,0]}>
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.label === 'Others' ? '#6b7280' : COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {chart_data?.cumulative_pct?.length > 0 && (
          <section>
            <p className="text-slate-400 text-xs mb-2">Pareto Analysis — {colName}</p>
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart
                data={paretoData}
                margin={{ top: 5, right: 25, bottom: 40, left: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} angle={-25} textAnchor="end" interval={0} />
                <YAxis yAxisId="left" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar yAxisId="left" dataKey="count" name="Count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                <Line yAxisId="right" type="monotone" dataKey="cumulativePct" name="Cumulative %" stroke="#f59e0b" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </section>
        )}
      </div>
    )
  }

  // -- LINE (datetime) --------------------------------------------------------
  if (chart_type === 'line') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label), count: chart_data.counts?.[i] ?? 0
    }))
    const dateBreakdown = [
      { title: 'By Year', payload: chart_data?.year_counts },
      { title: 'By Month', payload: chart_data?.month_counts },
      { title: 'By Weekday', payload: chart_data?.weekday_counts },
      ...(chart_data?.hour_counts ? [{ title: 'By Hour of Day', payload: chart_data.hour_counts }] : [])
    ].filter((item) => item?.payload?.labels?.length > 0)

    return (
      <div className="space-y-4">
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={data} margin={{ top: 5, right: 10, bottom: 40, left: 10 }}>
            <defs>
              <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 9 }} angle={-35} textAnchor="end" interval="preserveStartEnd" />
            <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="count" name="Records" stroke="#10b981" fill="url(#areaGrad)" strokeWidth={2} dot={false} />
          </AreaChart>
        </ResponsiveContainer>

        {dateBreakdown.length > 0 && (
          <section>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {dateBreakdown.map(({ title, payload }) => (
                <div key={title} className="bg-slate-800/60 rounded-lg p-3 border border-slate-700">
                  <p className="text-slate-300 text-xs mb-2">{title}</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart
                      data={(payload.labels || []).map((label, i) => ({
                        label: String(label),
                        count: Number(payload.counts?.[i] ?? 0)
                      }))}
                      margin={{ top: 5, right: 8, bottom: 20, left: 0 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                      <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 9 }} interval="preserveStartEnd" />
                      <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} />
                      <Tooltip content={<CustomTooltip />} />
                      <Bar dataKey="count" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  // -- TOP VALUES BAR (high cardinality) -------------------------------------
  if (chart_type === 'top_values_bar') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label).length > 18 ? String(label).slice(0, 18) + '…' : String(label),
      count: chart_data.counts?.[i] ?? 0
    }))
    return (
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={data} margin={{ top: 5, right: 10, bottom: 50, left: 10 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} angle={-35} textAnchor="end" />
          <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
          <Tooltip content={<CustomTooltip />} />
          <Bar dataKey="count" name="Count" fill="#8b5cf6" radius={[3,3,0,0]} />
        </BarChart>
      </ResponsiveContainer>
    )
  }

  return <NoChart reason={'Unhandled chart type: ' + chart_type} />
}

