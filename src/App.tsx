import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProbePhase, ProbeUpdate, RegionStats } from './types';
import { emptyRegionStats } from './types';
import { REGIONS } from './regions';
import { runProbe } from './probe';
import { Controls } from './ui/Controls';
import { ResultsTable } from './ui/ResultsTable';
import { WorldMap } from './ui/WorldMap';
import { Legend } from './ui/Legend';
import { Tooltip } from './ui/Tooltip';

function initialStats(): Record<string, RegionStats> {
  const out: Record<string, RegionStats> = {};
  for (const r of REGIONS) out[r.id] = emptyRegionStats(r.id);
  return out;
}

export default function App() {
  const [phase, setPhase] = useState<ProbePhase>('idle');
  const [stats, setStats] = useState<Record<string, RegionStats>>(initialStats);
  const [screened, setScreened] = useState(0);
  const [deepDone, setDeepDone] = useState(0);
  const [deepTargets, setDeepTargets] = useState<string[]>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState<number>(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const active =
      phase === 'screening' || phase === 'selecting' || phase === 'deep';
    if (!active) return;
    if (startedAt === null) return;
    const id = window.setInterval(() => setElapsed(performance.now() - startedAt), 100);
    return () => window.clearInterval(id);
  }, [phase, startedAt]);

  const handleUpdate = useCallback((u: ProbeUpdate) => {
    setPhase(u.phase);
    setStats(u.regions);
    setScreened(u.screened);
    setDeepDone(u.deepDone);
    setDeepTargets(u.deepTargets);
  }, []);

  const handleStart = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStats(initialStats());
    setScreened(0);
    setDeepDone(0);
    setDeepTargets([]);
    setPhase('screening');
    const start = performance.now();
    setStartedAt(start);
    setElapsed(0);
    try {
      await runProbe({
        regions: REGIONS,
        onUpdate: handleUpdate,
        signal: controller.signal,
      });
    } catch (err) {
      console.error(err);
    } finally {
      setElapsed(performance.now() - start);
    }
  }, [handleUpdate]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleExport = useCallback(() => {
    const rows: string[] = ['region,sample_index,ms,ok,timestamp'];
    for (const r of REGIONS) {
      const s = stats[r.id];
      s.samples.forEach((sample, idx) => {
        rows.push(`${r.id},${idx},${sample.ms.toFixed(3)},${sample.ok},${sample.timestamp.toFixed(3)}`);
      });
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ping-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [stats]);

  const canExport = Object.values(stats).some((s) => s.samples.length > 0);

  const best = useBestRegion(stats);
  const totalSamples = Object.values(stats).reduce((n, s) => n + s.samples.length, 0);

  return (
    <div className="app">
      <header className="app-header">
        <div className="brand-row">
          <h1>ping</h1>
          <HeroAnswer best={best} phase={phase} />
        </div>
        <Controls
          phase={phase}
          screened={screened}
          deepDone={deepDone}
          totalRegions={REGIONS.length}
          deepTargets={deepTargets.length}
          totalSamples={totalSamples}
          elapsedMs={elapsed}
          onStart={handleStart}
          onStop={handleStop}
          onExport={handleExport}
          canExport={canExport}
        />
      </header>
      <main className="app-main">
        <section className="table-pane">
          <ResultsTable
            regions={REGIONS}
            stats={stats}
            deepTargets={deepTargets}
            onRowHover={setHighlighted}
            onRowClick={setFocused}
          />
        </section>
        {!isMobile && (
          <section className="map-pane">
            <WorldMap
              regions={REGIONS}
              stats={stats}
              highlightedRegionId={highlighted}
              focusedRegionId={focused}
              onMarkerClick={setFocused}
            />
            {phase === 'idle' && (
              <div className="globe-cta">
                <button className="globe-cta-button" onClick={handleStart}>
                  <span className="globe-cta-arrow">▶</span>
                  <span>run</span>
                </button>
                <div className="globe-cta-hint">measures ~30s · 33 regions</div>
              </div>
            )}
            <Legend />
          </section>
        )}
      </main>
    </div>
  );
}

function useBestRegion(stats: Record<string, RegionStats>): RegionStats | null {
  let best: RegionStats | null = null;
  for (const s of Object.values(stats)) {
    if (s.median === null || s.unreachable) continue;
    if (best === null) {
      best = s;
      continue;
    }
    if (s.median < best.median!) { best = s; continue; }
    if (s.median === best.median) {
      const aP = s.p95 ?? Infinity;
      const bP = best.p95 ?? Infinity;
      if (aP < bP) { best = s; continue; }
      if (aP === bP) {
        const aJ = s.jitter ?? Infinity;
        const bJ = best.jitter ?? Infinity;
        if (aJ < bJ) best = s;
      }
    }
  }
  return best;
}

function HeroAnswer({ best, phase }: { best: RegionStats | null; phase: ProbePhase }) {
  if (phase === 'idle') {
    return <div className="hero-answer idle">press run to measure</div>;
  }
  if (!best) {
    return <div className="hero-answer idle">measuring…</div>;
  }
  return (
    <div className="hero-answer">
      <Tooltip label="Region with the lowest median; ties break on p95, then jitter.">
        <span className="hero-label">fastest →</span>
      </Tooltip>
      <Tooltip label={`${best.regionId}\n${best.sampleCount} valid samples`}>
        <span className="hero-region">{best.regionId}</span>
      </Tooltip>
      <span className="hero-sep">·</span>
      <Tooltip label={`p50 of ${best.sampleCount} valid samples (ms)`}>
        <span className="hero-value">{fmtMs(best.median)}ms</span>
      </Tooltip>
      <span className="hero-sep">·</span>
      <Tooltip label="p95 via linear interpolation (ms)">
        <span className="hero-meta">p95 {fmtMs(best.p95)}</span>
      </Tooltip>
      <span className="hero-sep">·</span>
      <Tooltip label="Population stddev of (sample − median) across valid samples">
        <span className="hero-meta">σ {fmtMs(best.jitter)}</span>
      </Tooltip>
    </div>
  );
}

function fmtMs(n: number | null): string {
  if (n === null) return '—';
  return n < 10 ? n.toFixed(2) : n.toFixed(1);
}
