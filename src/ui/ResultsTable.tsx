import { useMemo, useState } from 'react';
import type { Region, RegionStats } from '../types';
import { Tooltip } from './Tooltip';

type SortKey = 'region' | 'median' | 'p95' | 'jitter' | 'samples';

interface ResultsTableProps {
  regions: Region[];
  stats: Record<string, RegionStats>;
  deepTargets: string[];
  onRowHover?: (regionId: string | null) => void;
  onRowClick?: (regionId: string) => void;
}

const HEADER_TIPS: Record<SortKey, string> = {
  region: 'AWS region id and friendly name.',
  median:
    'p50 latency (ms).\nSorted ascending by default; ties break on p95, then jitter.\nLower is better.',
  p95:
    'p95 latency (ms) via linear interpolation.\n95% of valid samples are at or below this value.',
  jitter:
    'Population stddev of (sample − median) across valid samples.\nLower = steadier connection.',
  samples:
    'Valid samples after filtering.\nDropped: values < 1 ms (clock artifact) and values > 5× running median once ≥5 samples collected.',
};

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
        const aNull = a.stat.median === null;
        const bNull = b.stat.median === null;
        if (aNull && bNull) return 0;
        if (aNull) return 1;
        if (bNull) return -1;
        const primary = a.stat.median! - b.stat.median!;
        if (primary !== 0) return primary * sign;
        const byP95 = compareNullableNumber(a.stat.p95, b.stat.p95);
        if (byP95 !== 0) return byP95;
        return compareNullableNumber(a.stat.jitter, b.stat.jitter);
      }
      const av = pick(a.stat, a.region, sortKey);
      const bv = pick(b.stat, b.region, sortKey);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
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

  const topThree = [...rows]
    .filter((r) => r.stat.median !== null && !r.stat.unreachable)
    .slice(0, 3)
    .map((r) => r.region.id);

  return (
    <table className="results">
      <thead>
        <tr>
          <th onClick={() => toggleSort('region')}>
            <Tooltip label={HEADER_TIPS.region} placement="bottom"><span>Region</span></Tooltip>
          </th>
          <th onClick={() => toggleSort('median')}>
            <Tooltip label={HEADER_TIPS.median} placement="bottom"><span>Median ms</span></Tooltip>
          </th>
          <th onClick={() => toggleSort('p95')}>
            <Tooltip label={HEADER_TIPS.p95} placement="bottom"><span>p95 ms</span></Tooltip>
          </th>
          <th onClick={() => toggleSort('jitter')}>
            <Tooltip label={HEADER_TIPS.jitter} placement="bottom"><span>Jitter</span></Tooltip>
          </th>
          <th onClick={() => toggleSort('samples')}>
            <Tooltip label={HEADER_TIPS.samples} placement="bottom"><span>Samples</span></Tooltip>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ region, stat }) => {
          const isDeep = deepTargets.includes(region.id);
          const rank = topThree.indexOf(region.id);
          const classes = [
            stat.unreachable ? 'unreachable' : '',
            isDeep ? 'deep-target' : '',
            rank === 0 ? 'rank-1' : rank === 1 ? 'rank-2' : rank === 2 ? 'rank-3' : '',
          ].filter(Boolean).join(' ');
          const rankLabel = rank >= 0 ? String(rank + 1).padStart(2, '0') : '  ';
          const medianTip = buildMedianTip(stat);
          const p95Tip = buildP95Tip(stat);
          const jitterTip = buildJitterTip(stat);
          const samplesTip = buildSamplesTip(stat);
          return (
            <tr
              key={region.id}
              className={classes}
              onMouseEnter={() => onRowHover?.(region.id)}
              onMouseLeave={() => onRowHover?.(null)}
              onClick={() => onRowClick?.(region.id)}
            >
              <td>
                <div className="region-line">
                  <span className="rank">{rankLabel}</span>
                  <span className="region-id">{region.id}</span>
                </div>
                <div className="region-name">{region.name}</div>
              </td>
              <td>
                <Tooltip label={medianTip}><span>{fmt(stat.median)}</span></Tooltip>
              </td>
              <td>
                <Tooltip label={p95Tip}><span>{fmt(stat.p95)}</span></Tooltip>
              </td>
              <td>
                <Tooltip label={jitterTip}><span>{fmt(stat.jitter)}</span></Tooltip>
              </td>
              <td>
                <Tooltip label={samplesTip}><span>{stat.sampleCount}</span></Tooltip>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function buildMedianTip(stat: RegionStats): string {
  if (stat.median === null) return 'no valid samples yet';
  const valid = stat.validSamples;
  const min = valid.length ? Math.min(...valid) : null;
  const max = valid.length ? Math.max(...valid) : null;
  return [
    `p50 of ${stat.sampleCount} valid samples`,
    min !== null && max !== null ? `range ${min.toFixed(1)} – ${max.toFixed(1)} ms` : '',
    `phase: ${stat.phase === 2 ? 'deep (screen + 30 more)' : 'screen only'}`,
  ].filter(Boolean).join('\n');
}

function buildP95Tip(stat: RegionStats): string {
  if (stat.p95 === null) return 'no valid samples yet';
  return [
    `p95 via linear interpolation`,
    `95% of ${stat.sampleCount} valid samples ≤ this value`,
  ].join('\n');
}

function buildJitterTip(stat: RegionStats): string {
  if (stat.jitter === null) return 'needs ≥2 valid samples';
  return [
    `population stddev of (sample − median)`,
    `lower = steadier; good: <10 ms, poor: >30 ms`,
  ].join('\n');
}

function buildSamplesTip(stat: RegionStats): string {
  const total = stat.samples.length;
  const parts = [
    `${stat.sampleCount} valid · ${total} total`,
    stat.failureCount > 0 ? `${stat.failureCount} failed (network/timeout)` : '',
    stat.droppedOutliers > 0 ? `${stat.droppedOutliers} dropped as outliers` : '',
    stat.unreachable ? 'region flagged unreachable (>50% failures)' : '',
  ].filter(Boolean);
  return parts.join('\n');
}

function compareNullableNumber(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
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
