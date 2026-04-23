import { useMemo, useState } from 'react';
import type { Region, RegionStats } from '../types';

type SortKey = 'region' | 'median' | 'p95' | 'jitter' | 'samples';

interface ResultsTableProps {
  regions: Region[];
  stats: Record<string, RegionStats>;
  deepTargets: string[];
  onRowHover?: (regionId: string | null) => void;
  onRowClick?: (regionId: string) => void;
}

export function ResultsTable({
  regions,
  stats,
  deepTargets,
  onRowHover,
  onRowClick,
}: ResultsTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('median');
  const [sortAsc, setSortAsc] = useState(true);

  const rows = useMemo(() => {
    const decorated = regions.map((r) => ({ region: r, stat: stats[r.id] }));
    decorated.sort((a, b) => {
      const sign = sortAsc ? 1 : -1;
      if (sortKey === 'median') {
        // Nulls always last regardless of direction.
        const aNull = a.stat.median === null;
        const bNull = b.stat.median === null;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;
        const primary = a.stat.median! - b.stat.median!;
        if (primary !== 0) return primary * sign;
        // Tiebreak: always lower p95, then lower jitter (independent of sortAsc).
        const byP95 = compareNullableNumber(a.stat.p95, b.stat.p95);
        if (byP95 !== 0) return byP95;
        return compareNullableNumber(a.stat.jitter, b.stat.jitter);
      }
      const av = pick(a.stat, a.region, sortKey);
      const bv = pick(b.stat, b.region, sortKey);
      if (av === null && bv === null) return 0;
      if (av === null) return 1; // nulls last
      if (bv === null) return -1;
      if (av < bv) return -1 * sign;
      if (av > bv) return 1 * sign;
      return 0;
    });
    return decorated;
  }, [regions, stats, sortKey, sortAsc]);

  const toggleSort = (k: SortKey) => {
    if (k === sortKey) setSortAsc(!sortAsc);
    else {
      setSortKey(k);
      setSortAsc(true);
    }
  };

  const maxMedian = Math.max(
    1,
    ...Object.values(stats).map((s) => s.median ?? 0)
  );

  const topThree = [...rows]
    .filter((r) => r.stat.median !== null && !r.stat.unreachable)
    .slice(0, 3)
    .map((r) => r.region.id);

  return (
    <table className="results">
      <thead>
        <tr>
          <th onClick={() => toggleSort('region')}>Region</th>
          <th onClick={() => toggleSort('median')}>Median ms</th>
          <th onClick={() => toggleSort('p95')}>p95 ms</th>
          <th onClick={() => toggleSort('jitter')}>Jitter</th>
          <th onClick={() => toggleSort('samples')}>Samples</th>
          <th>Bar</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ region, stat }) => {
          const isDeep = deepTargets.includes(region.id);
          const rank = topThree.indexOf(region.id); // -1 if not top 3
          const classes = [
            stat.unreachable ? 'unreachable' : '',
            isDeep ? 'deep-target' : '',
            rank === 0 ? 'rank-1' : rank === 1 ? 'rank-2' : rank === 2 ? 'rank-3' : '',
          ].filter(Boolean).join(' ');
          const barWidth = stat.median ? `${Math.min(100, (stat.median / maxMedian) * 100)}%` : '0';
          return (
            <tr
              key={region.id}
              className={classes}
              onMouseEnter={() => onRowHover?.(region.id)}
              onMouseLeave={() => onRowHover?.(null)}
              onClick={() => onRowClick?.(region.id)}
            >
              <td>
                <div className="region-id">{region.id}</div>
                <div className="region-name">{region.name}</div>
              </td>
              <td>{fmt(stat.median)}</td>
              <td>{fmt(stat.p95)}</td>
              <td>{fmt(stat.jitter)}</td>
              <td>{stat.sampleCount}</td>
              <td><div className="bar" style={{ width: barWidth }} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function compareNullableNumber(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1; // nulls last regardless of direction
  if (b === null) return -1;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function pick(stat: RegionStats, region: Region, key: SortKey): number | string | null {
  switch (key) {
    case 'region': return region.id;
    case 'median': return stat.median;
    case 'p95':    return stat.p95;
    case 'jitter': return stat.jitter;
    case 'samples': return stat.sampleCount;
  }
}

function fmt(n: number | null): string {
  if (n === null) return '—';
  return n < 10 ? n.toFixed(2) : n.toFixed(1);
}
