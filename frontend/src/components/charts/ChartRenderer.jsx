import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, ScatterChart, Scatter, Cell, PieChart, Pie, Legend,
  AreaChart, Area, ReferenceLine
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
        <div className="grid grid-cols-4 gap-2">
          {[
            ['Mean', s.mean],
            ['Median', s.median],
            ['Std Dev', s.std],
            ['Skewness', s.skewness]
          ].map(([label, val]) => (
            <div key={label} className="bg-slate-800 rounded p-2 text-center">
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
              <p className="text-amber-400 text-xs mt-2">?? {s.iqr_outlier_count} IQR outliers detected (below {Number(fenceMin).toFixed(2)} or above {Number(fenceMax).toFixed(2)})</p>
            )}
          </div>
        )}

        {/* Normality */}
        {s.normality && s.normality.test !== 'none' && s.normality.test !== 'failed' && (
          <div className={`text-xs px-3 py-2 rounded ${s.normality.is_normal ? 'bg-green-900/40 text-green-400' : 'bg-amber-900/40 text-amber-400'}`}>
            {s.normality.is_normal ? '? Normally distributed' : '?? Not normally distributed'} ({s.normality.test}, p={s.normality.p_value})
          </div>
        )}

        {/* Transform suggestion */}
        {s.transform_suggestion && s.transform_suggestion !== 'No transform needed' && (
          <div className="text-xs px-3 py-2 rounded bg-blue-900/30 text-blue-300">
            ?? {s.transform_suggestion} — {s.skew_interpretation}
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
    // Sort descending
    data.sort((a, b) => b.count - a.count)
    const height = Math.max(200, data.length * 32 + 60)

    return (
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
    )
  }

  // -- LINE (datetime) --------------------------------------------------------
  if (chart_type === 'line') {
    const data = (chart_data.labels || []).map((label, i) => ({
      label: String(label), count: chart_data.counts?.[i] ?? 0
    }))
    return (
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

