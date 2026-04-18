import { useState } from 'react'
import {
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell
} from 'recharts'

export default function Multivariate({ data }) {
  const [activeMatrix, setActiveMatrix] = useState('pearson')

  if (!data) return (
    <div className="p-8 text-center text-slate-500">Correlation data not yet available</div>
  )

  const matrixData = data[activeMatrix]
  const hasMatrix = matrixData && typeof matrixData === 'object' && !matrixData.error && Object.keys(matrixData).length > 0
  const columns = hasMatrix ? Object.keys(matrixData) : []

  function getColor(val) {
    if (val == null || isNaN(val)) return '#334155'
    const v = Math.max(-1, Math.min(1, val))
    if (v > 0) return `rgba(59,130,246,${Math.abs(v).toFixed(2)})`
    return `rgba(239,68,68,${Math.abs(v).toFixed(2)})`
  }

  return (
    <div className="p-6 space-y-8">
      <div>
        <h2 className="text-xl font-bold text-white mb-1">Correlations</h2>
        <p className="text-slate-400 text-sm">Methods used: {(data.method_used || []).join(', ') || 'none'}</p>
      </div>

      {/* Matrix selector */}
      <div className="flex gap-2">
        {['pearson','spearman','cramers_v'].map(m => (
          <button key={m} onClick={() => setActiveMatrix(m)}
            className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${activeMatrix === m ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}>
            {m === 'cramers_v' ? "Cramér's V" : m.charAt(0).toUpperCase() + m.slice(1)}
          </button>
        ))}
      </div>

      {/* Heatmap as HTML table */}
      {hasMatrix && columns.length > 0 ? (
        <div className="overflow-auto rounded-lg border border-slate-700">
          <table className="text-xs border-collapse w-full">
            <thead>
              <tr>
                <th className="bg-slate-800 p-2 text-slate-400 font-normal sticky left-0 z-10 border border-slate-700"></th>
                {columns.map(c => (
                  <th key={c} className="bg-slate-800 p-2 text-slate-300 font-medium border border-slate-700 whitespace-nowrap max-w-20 overflow-hidden text-ellipsis" title={c}>
                    {c.length > 10 ? c.slice(0, 10) + '…' : c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {columns.map(row => (
                <tr key={row}>
                  <td className="bg-slate-800 p-2 text-slate-300 font-medium sticky left-0 border border-slate-700 whitespace-nowrap" title={row}>
                    {row.length > 12 ? row.slice(0, 12) + '…' : row}
                  </td>
                  {columns.map(col => {
                    const val = matrixData[row]?.[col]
                    const num = typeof val === 'number' ? val : parseFloat(val)
                    return (
                      <td key={col} title={`${row} × ${col}: ${num?.toFixed(3)}`}
                        style={{ backgroundColor: getColor(num), minWidth: 48 }}
                        className="p-2 text-center border border-slate-700/50 text-white font-mono">
                        {isNaN(num) ? '—' : num.toFixed(2)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-slate-800 rounded-lg p-6 text-slate-400 text-sm">
          {matrixData?.error || 'No correlation data available for this method'}
        </div>
      )}

      {/* Top pairs */}
      {data.top_pairs?.length > 0 && (
        <div>
          <h3 className="text-white font-semibold mb-3">Top Correlated Pairs</h3>
          <div className="space-y-2">
            {data.top_pairs.map((pair, i) => {
              const abs = Math.abs(pair.correlation)
              const strength = abs > 0.8 ? ['Very Strong','text-red-400'] : abs > 0.6 ? ['Strong','text-orange-400'] : abs > 0.4 ? ['Moderate','text-yellow-400'] : ['Weak','text-slate-400']
              return (
                <div key={i} className="flex items-center justify-between bg-slate-800 rounded px-4 py-2">
                  <span className="text-slate-300 text-sm font-mono">{pair.col1} × {pair.col2}</span>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-medium ${strength[1]}`}>{strength[0]}</span>
                    <span className="text-white font-mono text-sm">{pair.correlation?.toFixed(3)}</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Scatter matrix */}
      {data.scatter_matrix?.columns?.length >= 2 && data.scatter_matrix?.data?.length > 0 && (
        <div>
          <h3 className="text-white font-semibold mb-3">Scatter Plot — Top 2 Numeric Columns</h3>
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
              <Scatter name="Data" data={data.scatter_matrix.data.map(row => ({ x: row[0], y: row[1] }))} fill="#3b82f6" opacity={0.6} />
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

