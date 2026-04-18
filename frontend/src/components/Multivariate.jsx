import { useState } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, BarChart, Bar, Legend
} from 'recharts'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#22c55e']

export default function Multivariate({ data, targetCol }) {
  const [activeMatrix, setActiveMatrix] = useState('pearson')

  if (!data || Object.keys(data).length === 0) {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 16 }}>??</div>
        <p style={{ color: '#94a3b8', fontSize: 16 }}>Correlation analysis is still computing...</p>
        <p style={{ color: '#64748b', fontSize: 13, marginTop: 8 }}>
          This section appears after correlations are fully processed.
          Large datasets may take 30–60 seconds.
        </p>
      </div>
    )
  }

  const matrixData = data[activeMatrix]
  const hasMatrix = matrixData && typeof matrixData === 'object' && !matrixData.error && Object.keys(matrixData).length > 0
  const columns = hasMatrix ? Object.keys(matrixData) : []
  const featureVsTarget = data?.feature_vs_target || {}
  const featureVsTargetEntries = Object.entries(featureVsTarget || {})

  function getColor(val) {
    if (val == null || isNaN(val)) return '#334155'
    const v = Math.max(-1, Math.min(1, val))
    if (v > 0) return `rgba(59,130,246,${Math.abs(v).toFixed(2)})`
    return `rgba(239,68,68,${Math.abs(v).toFixed(2)})`
  }

  function getInterpretation(corr) {
    const abs = Math.abs(corr)
    const dir = corr > 0 ? 'positive' : 'negative'
    if (abs > 0.8) return `Very strong ${dir} relationship — these columns move together strongly`
    if (abs > 0.6) return `Strong ${dir} relationship — notable co-movement`
    if (abs > 0.4) return `Moderate ${dir} relationship — some co-movement`
    if (abs > 0.2) return `Weak ${dir} relationship — slight tendency`
    return 'Negligible relationship'
  }

  function MatrixDescription() {
    if (activeMatrix === 'pearson') {
      return (
        <div style={{ background: '#1e293b', borderRadius: 8, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#94a3b8' }}>
          <strong style={{ color: '#e2e8f0' }}>Pearson Correlation</strong> measures linear relationships between numeric columns.
          Values range from -1 (perfect negative) to +1 (perfect positive). Values near 0 indicate no linear relationship.
          <span style={{ color: '#ef4444' }}> Red</span> = negative,
          <span style={{ color: '#3b82f6' }}> Blue</span> = positive correlation.
        </div>
      )
    }

    if (activeMatrix === 'spearman') {
      return (
        <div style={{ background: '#1e293b', borderRadius: 8, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#94a3b8' }}>
          <strong style={{ color: '#e2e8f0' }}>Spearman Correlation</strong> is rank-based and more robust to outliers than Pearson.
          Use this when data is skewed or has outliers.
        </div>
      )
    }

    return (
      <div style={{ background: '#1e293b', borderRadius: 8, padding: '10px 16px', marginBottom: 12, fontSize: 12, color: '#94a3b8' }}>
        <strong style={{ color: '#e2e8f0' }}>Cramér's V</strong> measures association between categorical columns.
        Values range from 0 (no association) to 1 (perfect association).
      </div>
    )
  }

  return (
    <div className="p-6 min-h-full space-y-8" style={{ padding: 24, minWidth: 0, width: '100%' }}>
      <div>
        <h2 className="text-xl font-bold text-white mb-1">Correlations</h2>
        <p className="text-slate-400 text-sm">Methods used: {(data.method_used || []).join(', ') || 'none'}</p>
      </div>

      <div className="flex gap-2">
        {['pearson', 'spearman', 'cramers_v'].map((m) => (
          <button
            key={m}
            onClick={() => setActiveMatrix(m)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${activeMatrix === m ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
          >
            {m === 'cramers_v' ? "Cramér's V" : m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      {hasMatrix && columns.length > 0 ? (
        <div>
          <MatrixDescription />
          <div className="overflow-auto rounded-lg border border-slate-700" style={{ overflowX: 'auto', width: '100%' }}>
            <table className="text-xs border-collapse w-full" style={{ width: '100%', tableLayout: 'auto' }}>
              <thead>
                <tr>
                  <th className="bg-slate-800 p-2 text-slate-400 font-normal sticky left-0 z-10 border border-slate-700"></th>
                  {columns.map((c) => (
                    <th key={c} className="bg-slate-800 p-2 text-slate-300 font-medium border border-slate-700 whitespace-nowrap max-w-20 overflow-hidden text-ellipsis" title={c}>
                      {c.length > 10 ? c.slice(0, 10) + '…' : c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {columns.map((row) => (
                  <tr key={row}>
                    <td className="bg-slate-800 p-2 text-slate-300 font-medium sticky left-0 border border-slate-700 whitespace-nowrap" title={row}>
                      {row.length > 12 ? row.slice(0, 12) + '…' : row}
                    </td>
                    {columns.map((col) => {
                      const val = matrixData[row]?.[col]
                      const num = typeof val === 'number' ? val : parseFloat(val)
                      return (
                        <td
                          key={col}
                          title={`${row} × ${col}: ${num?.toFixed(3)}`}
                          style={{ backgroundColor: getColor(num), minWidth: 48 }}
                          className="p-2 text-center border border-slate-700/50 text-white font-mono"
                        >
                          {isNaN(num) ? '—' : num.toFixed(2)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 0, marginTop: 12, height: 16 }}>
            <span style={{ color: '#64748b', fontSize: 11, marginRight: 8 }}>-1</span>
            {[-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((v, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  height: 16,
                  background: v < 0
                    ? `rgba(239,68,68,${Math.abs(v).toFixed(2)})`
                    : v > 0
                      ? `rgba(59,130,246,${v.toFixed(2)})`
                      : '#334155',
                }}
              />
            ))}
            <span style={{ color: '#64748b', fontSize: 11, marginLeft: 8 }}>+1</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#475569', fontSize: 10, marginTop: 2 }}>
            <span>Strong negative</span>
            <span>No correlation</span>
            <span>Strong positive</span>
          </div>
        </div>
      ) : (
        <div className="bg-slate-800 rounded-lg p-6 text-slate-400 text-sm">
          {matrixData?.error || 'No correlation data available for this method'}
        </div>
      )}

      {data.top_pairs?.length > 0 && (
        <div>
          <h3 className="text-white font-semibold mb-3">Top Correlated Pairs</h3>
          <div className="space-y-2">
            {data.top_pairs.map((pair, i) => {
              const corr = Number(pair.correlation || 0)
              const abs = Math.abs(corr)
              const strength = abs > 0.8 ? ['Very Strong', 'text-red-400'] : abs > 0.6 ? ['Strong', 'text-orange-400'] : abs > 0.4 ? ['Moderate', 'text-yellow-400'] : ['Weak', 'text-slate-400']
              return (
                <div key={i} className="bg-slate-800 rounded px-4 py-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 text-sm font-mono">{pair.col1} × {pair.col2}</span>
                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-medium ${strength[1]}`}>{strength[0]}</span>
                      <span className="text-white font-mono text-sm">{corr.toFixed(3)}</span>
                    </div>
                  </div>
                  <p className="text-slate-400 text-xs mt-1">{getInterpretation(corr)}</p>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {data.scatter_matrix?.columns?.length >= 2 && data.scatter_matrix?.data?.length > 0 && (
        <div>
          <h3 className="text-white font-semibold mb-3">Scatter Plot — Top 2 Numeric Columns</h3>
          <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
            <ResponsiveContainer width="100%" height={300}>
              <ScatterChart margin={{ top: 10, right: 20, bottom: 20, left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="x" name={data.scatter_matrix.columns[0]} tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{ value: data.scatter_matrix.columns[0], position: 'insideBottom', offset: -10, fill: '#64748b' }} />
                <YAxis dataKey="y" name={data.scatter_matrix.columns[1]} tick={{ fill: '#94a3b8', fontSize: 10 }}
                  label={{ value: data.scatter_matrix.columns[1], angle: -90, position: 'insideLeft', fill: '#64748b' }} />
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
                  if (!active || !payload?.length) return null
                  return (
                    <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                      <p>{data.scatter_matrix.columns[0]}: {payload[0]?.payload?.x?.toFixed(3)}</p>
                      <p>{data.scatter_matrix.columns[1]}: {payload[0]?.payload?.y?.toFixed(3)}</p>
                    </div>
                  )
                }} />
                <Scatter name="Data" data={data.scatter_matrix.data.map((row) => ({ x: row[0], y: row[1] }))} fill="#3b82f6" opacity={0.6} />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {data && featureVsTargetEntries.length > 0 && (
        <section className="space-y-4">
          <div className="bg-slate-800/60 border border-slate-700 rounded-lg p-4">
            <h3 className="text-white font-semibold">Feature vs Target Analysis</h3>
            <h4 className="text-white font-semibold mt-1">How Each Feature Relates to Target: {targetCol || 'target'}</h4>
            <p className="text-slate-300 text-sm mt-1">
              These charts show whether feature distributions differ across target classes — a clear separation indicates high predictive power
            </p>
            {targetCol && <p className="text-slate-400 text-xs mt-2">Suggested target: {targetCol}</p>}
          </div>

          <div className="space-y-4">
            {featureVsTargetEntries.map(([feature, featureData], featureIndex) => {
              if (!featureData || typeof featureData !== 'object') return null

              if (featureData.type === 'numeric_by_class') {
                const classes = Object.entries(featureData.classes || {})
                if (classes.length === 0) return null

                const firstClassBins = classes[0][1]?.bin_centers || []
                const histogramData = firstClassBins.map((binCenter, idx) => {
                  const row = { bin: Number(binCenter).toFixed(3) }
                  classes.forEach(([className, classPayload]) => {
                    row[className] = Number(classPayload?.counts?.[idx] ?? 0)
                  })
                  return row
                })

                return (
                  <div key={`${feature}-${featureIndex}`} className="bg-slate-800 rounded-lg border border-slate-700 p-4">
                    <h4 className="text-white text-sm font-semibold mb-3">{feature} distribution by {targetCol || 'target'}</h4>
                    <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={histogramData} margin={{ top: 10, right: 20, bottom: 40, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis dataKey="bin" tick={{ fill: '#94a3b8', fontSize: 10 }} angle={-20} textAnchor="end" interval="preserveStartEnd" />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                          <Tooltip content={({ active, payload, label }) => {
                            if (!active || !payload?.length) return null
                            return (
                              <div className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-xs text-slate-200">
                                <p>Bin center: {label}</p>
                                {payload.map((p, i) => (
                                  <p key={i} style={{ color: p.color }}>{p.name}: {Number(p.value).toLocaleString()}</p>
                                ))}
                              </div>
                            )
                          }} />
                          <Legend />
                          {classes.map(([className], idx) => (
                            <Bar
                              key={className}
                              dataKey={className}
                              name={className}
                              fill={COLORS[idx % COLORS.length]}
                              opacity={0.6}
                            />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )
              }

              if (featureData.type === 'categorical_by_class') {
                const categories = featureData.index || []
                const classEntries = Object.entries(featureData.classes || {})
                if (categories.length === 0 || classEntries.length === 0) return null

                const stackedData = categories.map((category, idx) => {
                  const row = { value: String(category) }
                  classEntries.forEach(([className, values]) => {
                    row[className] = Number(values?.[idx] ?? 0)
                  })
                  return row
                })

                return (
                  <div key={`${feature}-${featureIndex}`} className="bg-slate-800 rounded-lg border border-slate-700 p-4">
                    <h4 className="text-white text-sm font-semibold mb-3">{feature} vs {targetCol || 'target'}</h4>
                    <div style={{ width: '100%', minWidth: 0, minHeight: 0 }}>
                      <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={stackedData} margin={{ top: 10, right: 20, bottom: 40, left: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                          <XAxis dataKey="value" tick={{ fill: '#94a3b8', fontSize: 10 }} angle={-20} textAnchor="end" interval="preserveStartEnd" />
                          <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                          <Tooltip />
                          <Legend />
                          {classEntries.map(([className], idx) => (
                            <Bar
                              key={className}
                              dataKey={className}
                              stackId="featureTarget"
                              name={className}
                              fill={COLORS[idx % COLORS.length]}
                            />
                          ))}
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )
              }

              return null
            })}
          </div>
        </section>
      )}
    </div>
  )
}

