import React from 'react';

const pageStyle = { padding: 24, minWidth: 0, width: '100%' };
const sectionStyle = {
  background: '#0f172a',
  border: '1px solid #334155',
  borderRadius: 10,
  padding: 16,
  marginBottom: 16,
};
const titleStyle = { margin: 0, marginBottom: 12, color: '#e2e8f0', fontSize: 20, fontWeight: 700 };

function dtypeBadgeStyle(dtype) {
  const d = String(dtype || '').toLowerCase();
  if (d.includes('int') || d.includes('float')) return { background: '#1d4ed8', color: '#dbeafe' };
  if (d.includes('object') || d.includes('string')) return { background: '#6d28d9', color: '#ede9fe' };
  if (d.includes('date') || d.includes('time')) return { background: '#0f766e', color: '#ccfbf1' };
  if (d.includes('bool')) return { background: '#166534', color: '#dcfce7' };
  return { background: '#475569', color: '#e2e8f0' };
}

function nullColor(pct) {
  if (pct > 40) return '#ef4444';
  if (pct > 20) return '#f97316';
  if (pct > 5) return '#f59e0b';
  if (pct === 0) return '#22c55e';
  return '#e2e8f0';
}

function formatNum(v, d = 4) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '-';
  return n.toFixed(d);
}

function checkCard(status, title, description) {
  const styleMap = {
    ok: { icon: '✅', border: '#16a34a', bg: 'rgba(22,163,74,0.12)' },
    warn: { icon: '⚠️', border: '#d97706', bg: 'rgba(217,119,6,0.12)' },
    bad: { icon: '❌', border: '#dc2626', bg: 'rgba(220,38,38,0.12)' },
  };
  const m = styleMap[status] || styleMap.ok;
  return (
    <div key={title} style={{ border: `1px solid ${m.border}`, background: m.bg, borderRadius: 8, padding: 12 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <span>{m.icon}</span>
        <strong style={{ color: '#f8fafc', fontSize: 14 }}>{title}</strong>
      </div>
      <div style={{ color: '#cbd5e1', fontSize: 13, marginTop: 6 }}>{description}</div>
    </div>
  );
}

export default function Overview({ edaData }) {
  if (!edaData?.overview) {
    return (
      <div style={pageStyle}>
        <div style={{ ...sectionStyle, textAlign: 'center' }}>
          <h3 style={{ margin: 0, color: '#f8fafc' }}>Overview Data Unavailable</h3>
          <p style={{ color: '#94a3b8' }}>Upload a dataset to view overview statistics.</p>
        </div>
      </div>
    );
  }

  const overview = edaData.overview || {};
  const infoRows = overview.info_rows || [];
  const describe = overview.describe || {};
  const columns = overview.columns || [];
  const sampleRows = overview.sample_rows || [];
  const columnNames = overview.column_names || Object.keys(sampleRows[0] || {});
  const rows = Number(overview.shape?.[0]) || 0;
  const cols = Number(overview.shape?.[1]) || 0;
  const duplicates = Number(overview.duplicate_count ?? overview.duplicate_rows ?? 0);
  const missingPct = Number(overview.total_missing_pct) || 0;
  const memoryMb = Number(overview.memory_mb) || 0;
  const outlierPct = Number(edaData?.outliers?.outlier_pct) || 0;
  const outlierCount = Number(edaData?.outliers?.outlier_count) || 0;
  const qualityScore = Number(edaData?.validity?.overall_quality_score ?? edaData?.validity?.quality_score ?? 0);

  const numericCols = columns.filter((c) => ['continuous_numeric', 'discrete_numeric', 'binary_numeric'].includes(c.classified_type)).length;
  const categoricalCols = columns.filter((c) => ['categorical', 'boolean', 'high_cardinality', 'free_text'].includes(c.classified_type)).length;

  const duplicatesPct = rows > 0 ? (duplicates / rows) * 100 : 0;
  const duplicateSample = overview.duplicate_sample || [];

  const constantCols = infoRows.filter((r) => Number(r.unique_count) === 1);
  const highCardCols = infoRows.filter((r) => rows > 0 && (Number(r.unique_count) / rows) > 0.95);
  const objectNumericLike = infoRows.filter((r) => {
    const d = String(r.dtype || '').toLowerCase();
    if (!d.includes('object') && !d.includes('string')) return false;
    const samples = Array.isArray(r.sample_values) ? r.sample_values : [];
    if (samples.length === 0) return false;
    const ratio = samples.filter((x) => /^-?\d+(\.\d+)?$/.test(String(x || '').trim())).length / samples.length;
    return ratio > 0.7;
  });

  const targetCol = edaData?.target?.suggested_target;
  const taskType = edaData?.target?.task_type;
  let classBalance = { status: 'warn', text: 'Class balance unavailable' };
  if (taskType === 'classification' && targetCol && edaData?.univariate?.[targetCol]?.chart_data?.counts?.length > 1) {
    const counts = [...edaData.univariate[targetCol].chart_data.counts].sort((a, b) => b - a);
    const ratio = counts[1] > 0 ? counts[0] / counts[1] : Infinity;
    classBalance = ratio > 3
      ? { status: 'warn', text: `Imbalanced — ratio ${ratio.toFixed(2)}:1` }
      : { status: 'ok', text: 'Balanced' };
  } else if (taskType !== 'classification') {
    classBalance = { status: 'ok', text: 'Not a classification task' };
  }

  const statCards = [
    { label: 'Rows', value: rows.toLocaleString() },
    { label: 'Columns', value: cols.toLocaleString() },
    { label: 'Duplicates', value: duplicates.toLocaleString() },
    { label: 'Missing %', value: `${missingPct.toFixed(2)}%` },
    { label: 'Memory MB', value: memoryMb.toFixed(2) },
    { label: 'Numeric Cols', value: numericCols.toLocaleString() },
    { label: 'Categorical Cols', value: categoricalCols.toLocaleString() },
    { label: 'Quality Score', value: Number.isFinite(qualityScore) ? qualityScore.toFixed(0) : 'N/A' },
  ];

  const describeStatsOrder = ['count', 'mean', 'std', 'min', '25%', '50%', '75%', 'max'];
  const describeCols = Object.keys(describe || {});

  const checks = [
    duplicates === 0
      ? checkCard('ok', 'Duplicates', 'No duplicate rows found')
      : checkCard('bad', 'Duplicates', `${duplicates.toLocaleString()} duplicate rows found`),
    missingPct === 0
      ? checkCard('ok', 'Missing Values', 'No missing values')
      : missingPct > 20
        ? checkCard('bad', 'Missing Values', `${missingPct.toFixed(2)}% missing data`)
        : checkCard('warn', 'Missing Values', `${missingPct.toFixed(2)}% missing data`),
    constantCols.length === 0
      ? checkCard('ok', 'Constant Columns', 'No constant columns')
      : checkCard('warn', 'Constant Columns', `${constantCols.length} constant column(s)`),
    highCardCols.length === 0
      ? checkCard('ok', 'High Cardinality', 'No >95% unique columns')
      : checkCard('warn', 'High Cardinality', `${highCardCols.length} column(s) may be IDs`),
    objectNumericLike.length === 0
      ? checkCard('ok', 'Data Types', 'No obvious object-numeric mismatch')
      : checkCard('warn', 'Data Types', `${objectNumericLike.length} object column(s) look numeric`),
    outlierPct > 10
      ? checkCard('warn', 'Outliers', `${outlierCount.toLocaleString()} outliers (${outlierPct.toFixed(2)}%)`)
      : checkCard('ok', 'Outliers', `${outlierCount.toLocaleString()} outliers (${outlierPct.toFixed(2)}%)`),
    checkCard(classBalance.status === 'ok' ? 'ok' : classBalance.status === 'bad' ? 'bad' : 'warn', 'Class Balance', classBalance.text),
    memoryMb > 100
      ? checkCard('warn', 'Memory', `Dataset uses ${memoryMb.toFixed(2)}MB`)
      : checkCard('ok', 'Memory', `Dataset uses ${memoryMb.toFixed(2)}MB`),
  ];

  return (
    <div style={pageStyle}>
      <div style={sectionStyle}>
        <h2 style={titleStyle}>Dataset Overview</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
          {statCards.map((card) => (
            <div key={card.label} style={{ background: '#1e293b', borderRadius: 8, padding: 16, textAlign: 'center', border: '1px solid #334155' }}>
              <div style={{ color: '#94a3b8', fontSize: 12 }}>{card.label}</div>
              <div style={{ color: '#f8fafc', fontSize: 22, fontWeight: 700, marginTop: 6 }}>{card.value}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={sectionStyle}>
        <h3 style={titleStyle}>Column Information (df.info())</h3>
        <div style={{ overflowX: 'auto', width: '100%' }}>
          <table style={{ width: '100%', tableLayout: 'auto', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#1e293b' }}>
                {['#', 'Column Name', 'Non-Null Count', 'Null Count', 'Null %', 'Dtype', 'Unique', 'Sample Values'].map((h) => (
                  <th key={h} style={{ borderBottom: '1px solid #334155', color: '#cbd5e1', textAlign: 'left', padding: 8, fontSize: 12 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {infoRows.map((row, idx) => (
                <tr key={`${row.column}-${idx}`} style={{ background: idx % 2 ? '#0b1220' : '#0f172a' }}>
                  <td style={{ padding: 8, color: '#e2e8f0', borderBottom: '1px solid #1e293b' }}>{idx + 1}</td>
                  <td style={{ padding: 8, color: '#f8fafc', borderBottom: '1px solid #1e293b' }}>{row.column}</td>
                  <td style={{ padding: 8, color: '#e2e8f0', borderBottom: '1px solid #1e293b' }}>{Number(row.non_null_count || 0).toLocaleString()}</td>
                  <td style={{ padding: 8, color: '#e2e8f0', borderBottom: '1px solid #1e293b' }}>{Number(row.null_count || 0).toLocaleString()}</td>
                  <td style={{ padding: 8, color: nullColor(Number(row.null_pct || 0)), borderBottom: '1px solid #1e293b', fontWeight: 600 }}>{formatNum(row.null_pct, 2)}%</td>
                  <td style={{ padding: 8, borderBottom: '1px solid #1e293b' }}>
                    <span style={{ ...dtypeBadgeStyle(row.dtype), borderRadius: 999, padding: '2px 8px', fontSize: 11 }}>{row.dtype}</span>
                  </td>
                  <td style={{ padding: 8, color: '#e2e8f0', borderBottom: '1px solid #1e293b' }}>{Number(row.unique_count || 0).toLocaleString()}</td>
                  <td style={{ padding: 8, color: '#94a3b8', borderBottom: '1px solid #1e293b' }}>{(row.sample_values || []).join(', ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {describeCols.length > 0 && (
        <div style={sectionStyle}>
          <h3 style={titleStyle}>Statistical Summary (df.describe())</h3>
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <table style={{ width: '100%', tableLayout: 'auto', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#1e293b', position: 'sticky', top: 0 }}>
                  <th style={{ padding: 8, color: '#cbd5e1', textAlign: 'left', borderBottom: '1px solid #334155' }}>Stat</th>
                  {describeCols.map((col) => (
                    <th key={col} style={{ padding: 8, color: '#cbd5e1', textAlign: 'left', borderBottom: '1px solid #334155' }}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {describeStatsOrder.map((statName, idx) => (
                  <tr key={statName} style={{ background: idx % 2 ? '#0b1220' : '#0f172a' }}>
                    <td style={{ padding: 8, color: '#f8fafc', borderBottom: '1px solid #1e293b' }}>{statName}</td>
                    {describeCols.map((col) => (
                      <td key={`${statName}-${col}`} style={{ padding: 8, color: '#e2e8f0', borderBottom: '1px solid #1e293b' }}>
                        {formatNum(describe[col]?.[statName], 4)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div style={sectionStyle}>
        <h3 style={titleStyle}>Duplicate Row Analysis</h3>
        <div
          style={{
            border: `1px solid ${duplicates > 0 ? '#dc2626' : '#16a34a'}`,
            background: duplicates > 0 ? 'rgba(220,38,38,0.1)' : 'rgba(22,163,74,0.1)',
            borderRadius: 8,
            padding: 12,
            color: '#e2e8f0',
            marginBottom: 10,
          }}
        >
          Total duplicates: <strong>{duplicates.toLocaleString()}</strong> ({duplicatesPct.toFixed(2)}%)
        </div>
        {duplicates > 0 && (
          <div style={{ overflowX: 'auto', width: '100%' }}>
            <table style={{ width: '100%', tableLayout: 'auto', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#1e293b' }}>
                  {Object.keys(duplicateSample[0] || {}).map((h) => (
                    <th key={h} style={{ color: '#cbd5e1', textAlign: 'left', padding: 8, borderBottom: '1px solid #334155' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {duplicateSample.map((row, idx) => (
                  <tr key={`dup-${idx}`} style={{ background: idx % 2 ? '#0b1220' : '#0f172a' }}>
                    {Object.keys(row || {}).map((k) => (
                      <td key={`${idx}-${k}`} style={{ color: '#e2e8f0', padding: 8, borderBottom: '1px solid #1e293b' }}>{String(row[k] ?? '')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div style={sectionStyle}>
        <h3 style={titleStyle}>Dataset Preview (first 8 rows)</h3>
        <div style={{ overflowX: 'auto', width: '100%' }}>
          <table style={{ width: '100%', tableLayout: 'auto', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#1e293b' }}>
                {columnNames.map((h, idx) => (
                  <th
                    key={h}
                    style={{
                      color: '#cbd5e1',
                      textAlign: 'left',
                      padding: 8,
                      borderBottom: '1px solid #334155',
                      position: idx === 0 ? 'sticky' : 'static',
                      left: idx === 0 ? 0 : undefined,
                      background: idx === 0 ? '#1e293b' : '#1e293b',
                      zIndex: idx === 0 ? 2 : 1,
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sampleRows.slice(0, 8).map((row, rIdx) => (
                <tr key={`sample-${rIdx}`} style={{ background: rIdx % 2 ? '#1e293b' : '#0f172a' }}>
                  {columnNames.map((k, cIdx) => (
                    <td
                      key={`${rIdx}-${k}`}
                      style={{
                        color: '#e2e8f0',
                        padding: 8,
                        borderBottom: '1px solid #1e293b',
                        position: cIdx === 0 ? 'sticky' : 'static',
                        left: cIdx === 0 ? 0 : undefined,
                        background: cIdx === 0 ? (rIdx % 2 ? '#1e293b' : '#0f172a') : undefined,
                        zIndex: cIdx === 0 ? 1 : 0,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {String(row?.[k] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={sectionStyle}>
        <h3 style={titleStyle}>Basic Checks</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
          {checks}
        </div>
      </div>
    </div>
  );
}
