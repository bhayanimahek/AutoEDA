import React, { useEffect, useMemo, useState } from 'react';
import ChartRenderer from './charts/ChartRenderer';

const pageStyle = { padding: 24, minWidth: 0, width: '100%' };
const card = { background: '#0f172a', border: '1px solid #334155', borderRadius: 10, padding: 14 };
const COLS_PER_PAGE = 20;

function fmt(value, d = 3) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '-';
  return n.toFixed(d);
}

function typeColor(type) {
  const t = String(type || '').toLowerCase();
  if (['continuous_numeric', 'discrete_numeric', 'binary_numeric'].includes(t)) return { bg: '#1d4ed8', fg: '#dbeafe' };
  if (['categorical', 'boolean', 'high_cardinality', 'free_text'].includes(t)) return { bg: '#6d28d9', fg: '#ede9fe' };
  if (t === 'datetime') return { bg: '#0f766e', fg: '#ccfbf1' };
  return { bg: '#475569', fg: '#e2e8f0' };
}

function percentileMarker(left, label, value) {
  return (
    <div key={label} style={{ position: 'absolute', left: `${left}%`, top: -6, transform: 'translateX(-50%)', textAlign: 'center' }}>
      <div style={{ width: 2, height: 18, background: '#e2e8f0', margin: '0 auto' }} />
      <div style={{ color: '#94a3b8', fontSize: 11 }}>{label}</div>
      <div style={{ color: '#f8fafc', fontSize: 11, fontFamily: 'monospace' }}>{fmt(value, 3)}</div>
    </div>
  );
}

export default function Univariate({ edaData }) {
  const columns = edaData?.overview?.info_rows || [];
  const univariateData = edaData?.univariate || {};
  const columnProfiles = edaData?.overview?.columns || [];
  const [selectedCol, setSelectedCol] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (columns.length === 0) {
      setSelectedCol(null);
      return;
    }
    const selectedStillExists = columns.some((c) => c.column === selectedCol);
    if (!selectedCol || !selectedStillExists) {
      setSelectedCol(columns[0].column);
    }
  }, [columns, selectedCol]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm]);

  const typeMap = useMemo(() => Object.fromEntries(columnProfiles.map((c) => [c.name, c.classified_type])), [columnProfiles]);
  const overviewMap = useMemo(() => Object.fromEntries(columns.map((c) => [c.column, c])), [columns]);

  const filteredCols = useMemo(
    () => columns.filter((c) => String(c.column || '').toLowerCase().includes(searchTerm.toLowerCase())),
    [columns, searchTerm]
  );

  const totalPages = Math.max(1, Math.ceil(filteredCols.length / COLS_PER_PAGE));
  const safePage = Math.min(page, totalPages - 1);
  const visibleCols = filteredCols.slice(safePage * COLS_PER_PAGE, (safePage + 1) * COLS_PER_PAGE);

  const groupedVisible = useMemo(() => {
    const groups = { Numeric: [], Categorical: [], Datetime: [], Other: [] };
    visibleCols.forEach((row) => {
      const t = typeMap[row.column] || row.classified_type || 'unknown';
      if (['continuous_numeric', 'discrete_numeric', 'binary_numeric'].includes(t)) groups.Numeric.push({ ...row, classified_type: t });
      else if (['categorical', 'boolean', 'high_cardinality', 'free_text'].includes(t)) groups.Categorical.push({ ...row, classified_type: t });
      else if (t === 'datetime') groups.Datetime.push({ ...row, classified_type: t });
      else groups.Other.push({ ...row, classified_type: t });
    });
    return groups;
  }, [visibleCols, typeMap]);

  const colData = selectedCol ? univariateData[selectedCol] : null;
  const colStats = colData?.stats || {};
  const rowInfo = selectedCol ? (overviewMap[selectedCol] || {}) : {};
  const classifiedType = selectedCol ? (typeMap[selectedCol] || rowInfo.classified_type || 'unknown') : 'unknown';
  const targetCol = edaData?.target?.suggested_target;

  if (!columns.length) {
    return (
      <div style={pageStyle}>
        <div style={card}>
          <h3 style={{ margin: 0, color: '#f8fafc' }}>Univariate Analysis Unavailable</h3>
          <p style={{ color: '#94a3b8' }}>No column information available.</p>
        </div>
      </div>
    );
  }

  const totalRows = Number(edaData?.overview?.shape?.[0] || 0);
  const nonNull = Number(rowInfo.non_null_count ?? colData?.non_null_count ?? 0);
  const nullCount = Number(rowInfo.null_count ?? colData?.null_count ?? 0);
  const nullPct = Number(rowInfo.null_pct ?? colData?.null_pct ?? 0);
  const dtype = rowInfo.dtype || 'unknown';
  const tColor = typeColor(classifiedType);
  const skewness = Number(colStats.skewness);
  const entropy = Number(colStats.entropy);
  const modePct = Number(colStats.mode_pct || 0);
  const isNumeric = ['continuous_numeric', 'discrete_numeric', 'binary_numeric'].includes(classifiedType);

  let skewText = '';
  if (Number.isFinite(skewness)) {
    if (skewness > 1) skewText = '⚠️ Right-skewed distribution. Consider log transform before modeling.';
    else if (skewness < -1) skewText = '⚠️ Left-skewed distribution. Consider reflect + log transform.';
    else if (Math.abs(skewness) <= 0.5) skewText = '✅ Approximately symmetric distribution.';
  }
  const entropyText = Number.isFinite(entropy) && entropy < 0.5 ? `⚠️ Imbalanced categories. Top value accounts for ${fmt(modePct, 1)}% of data.` : '';

  return (
    <div style={pageStyle}>
      <div style={{ display: 'flex', gap: 12, minWidth: 0, width: '100%' }}>
        <div style={{ flex: '0 0 32%', minWidth: 0, ...card, maxHeight: 'calc(100vh - 48px)', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ margin: 0, marginBottom: 10, color: '#f8fafc' }}>Columns</h3>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search columns..."
            style={{ width: '100%', border: '1px solid #334155', borderRadius: 8, background: '#1e293b', color: '#e2e8f0', padding: '8px 10px', marginBottom: 12 }}
          />
          <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
            {Object.entries(groupedVisible).map(([groupName, rows]) => (
              rows.length > 0 ? (
                <div key={groupName} style={{ marginBottom: 12 }}>
                  <div style={{ color: '#94a3b8', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>{groupName}</div>
                  {rows.map((row) => {
                    const isActive = selectedCol === row.column;
                    const badge = typeColor(row.classified_type);
                    return (
                      <button
                        key={row.column}
                        type="button"
                        onClick={() => setSelectedCol(row.column)}
                        style={{
                          width: '100%',
                          textAlign: 'left',
                          border: '1px solid #334155',
                          borderLeft: isActive ? '4px solid #3b82f6' : '4px solid transparent',
                          borderRadius: 8,
                          background: isActive ? '#172554' : '#111827',
                          color: '#e2e8f0',
                          padding: 10,
                          marginBottom: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.column}</strong>
                          <span style={{ background: badge.bg, color: badge.fg, borderRadius: 999, padding: '2px 8px', fontSize: 10 }}>{row.dtype}</span>
                        </div>
                        {Number(row.null_pct) > 0 && (
                          <div style={{ marginTop: 4, color: '#f59e0b', fontSize: 11 }}>Null: {fmt(row.null_pct, 2)}%</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : null
            ))}
          </div>
          {totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 }}>
              <button type="button" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={safePage <= 0} style={{ border: '1px solid #334155', borderRadius: 8, padding: '6px 10px', background: '#1e293b', color: '#e2e8f0', cursor: safePage <= 0 ? 'not-allowed' : 'pointer', opacity: safePage <= 0 ? 0.5 : 1 }}>← Prev</button>
              <span style={{ color: '#94a3b8', fontSize: 12 }}>Page {safePage + 1} of {totalPages}</span>
              <button type="button" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={safePage >= totalPages - 1} style={{ border: '1px solid #334155', borderRadius: 8, padding: '6px 10px', background: '#1e293b', color: '#e2e8f0', cursor: safePage >= totalPages - 1 ? 'not-allowed' : 'pointer', opacity: safePage >= totalPages - 1 ? 0.5 : 1 }}>Next →</button>
            </div>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {selectedCol && (
            <div style={card}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, color: '#f8fafc', fontSize: 24 }}>{selectedCol}</h3>
                <div style={{ display: 'flex', gap: 8 }}>
                  <span style={{ background: tColor.bg, color: tColor.fg, borderRadius: 999, padding: '4px 10px', fontSize: 12 }}>{classifiedType}</span>
                  <span style={{ background: '#334155', color: '#e2e8f0', borderRadius: 999, padding: '4px 10px', fontSize: 12 }}>{dtype}</span>
                </div>
              </div>
              <div style={{ marginTop: 10, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Total Rows</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{totalRows.toLocaleString()}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Non-Null</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{nonNull.toLocaleString()}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Null Count</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{nullCount.toLocaleString()}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Null %</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{fmt(nullPct, 2)}%</div></div>
              </div>
              <div style={{ marginTop: 8, display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 8 }}>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Unique Values</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{Number(rowInfo.unique_count || colStats.unique_count || 0).toLocaleString()}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Mode/Top Value</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{String(colStats.mode ?? '-')}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Std Dev</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{fmt(colStats.std)}</div></div>
                <div style={card}><div style={{ color: '#94a3b8', fontSize: 12 }}>Mean</div><div style={{ color: '#f8fafc', fontWeight: 700 }}>{fmt(colStats.mean)}</div></div>
              </div>
            </div>
          )}

          {selectedCol && isNumeric && (
            <div style={card}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: 12 }}>
                <div style={card}>
                  <h4 style={{ margin: 0, marginBottom: 8, color: '#e2e8f0' }}>Central Tendency</h4>
                  <div style={{ color: '#cbd5e1', fontSize: 13, lineHeight: 1.9 }}>
                    <div>Mean: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.mean)}</strong></div>
                    <div>Median: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.median)}</strong></div>
                    <div>Std Dev: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.std)}</strong></div>
                    <div>Variance: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.variance)}</strong></div>
                  </div>
                </div>
                <div style={card}>
                  <h4 style={{ margin: 0, marginBottom: 8, color: '#e2e8f0' }}>Distribution Shape</h4>
                  <div style={{ color: '#cbd5e1', fontSize: 13, lineHeight: 1.9 }}>
                    <div>Skewness: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.skewness)}</strong> <span style={{ color: '#94a3b8' }}>{colStats.skew_interpretation || ''}</span></div>
                    <div>Kurtosis: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.kurtosis)}</strong></div>
                    <div>IQR: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.iqr)}</strong></div>
                    <div>CV: <strong style={{ color: '#f8fafc' }}>{fmt(colStats.cv, 2)}%</strong></div>
                  </div>
                </div>
              </div>
              <div style={{ marginTop: 14 }}>
                <h4 style={{ margin: 0, marginBottom: 8, color: '#e2e8f0' }}>Percentiles</h4>
                <div style={{ position: 'relative', height: 52, background: '#1e293b', borderRadius: 8, border: '1px solid #334155' }}>
                  <div style={{ position: 'absolute', left: 20, right: 20, top: '50%', height: 4, background: '#334155', transform: 'translateY(-50%)' }} />
                  {percentileMarker(5, 'P5', colStats.p05)}
                  {percentileMarker(25, 'P25', colStats.p25)}
                  {percentileMarker(50, 'P50', colStats.p50 ?? colStats.median)}
                  {percentileMarker(75, 'P75', colStats.p75)}
                  {percentileMarker(95, 'P95', colStats.p95)}
                </div>
              </div>
            </div>
          )}

          {selectedCol && colData && (
            <div style={card}>
              <h3 style={{ margin: 0, marginBottom: 8, color: '#f8fafc' }}>Chart — {selectedCol}</h3>
              <ChartRenderer colName={selectedCol} colData={colData} />
              {(skewText || entropyText) && (
                <div style={{ marginTop: 10, color: '#cbd5e1', fontSize: 13 }}>
                  {skewText ? <div>{skewText}</div> : null}
                  {entropyText ? <div style={{ marginTop: 4 }}>{entropyText}</div> : null}
                </div>
              )}
            </div>
          )}

          {selectedCol && targetCol && selectedCol !== targetCol && colData?.target_relationship && Object.keys(colData.target_relationship).length > 0 && (
            <div style={card}>
              <h3 style={{ margin: 0, marginBottom: 8, color: '#f8fafc' }}>Relationship with Target: {targetCol}</h3>
              <div style={{ color: '#cbd5e1', fontSize: 13, lineHeight: 1.9 }}>
                <div>Method: <strong style={{ color: '#f8fafc' }}>{colData.target_relationship.method || '-'}</strong></div>
                <div>Correlation: <strong style={{ color: '#f8fafc' }}>{fmt(colData.target_relationship.correlation)}</strong></div>
                <div>P-value: <strong style={{ color: '#f8fafc' }}>{fmt(colData.target_relationship.p_value, 4)}</strong></div>
                <div>
                  {colData.target_relationship.significant
                    ? '✅ Statistically significant relationship (p < 0.05)'
                    : 'ℹ️ No significant relationship detected'}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
