import { useCallback, useEffect, useRef, useState } from 'react';
import type { ProbePhase, ProbeUpdate, RegionStats } from './types';
import { REGIONS } from './regions';
import { runProbe } from './probe';
import { Controls } from './ui/Controls';
import { ResultsTable } from './ui/ResultsTable';
import { WorldMap } from './ui/WorldMap';
import { Legend } from './ui/Legend';

function initialStats(): Record<string, RegionStats> {
  const out: Record<string, RegionStats> = {};
  for (const r of REGIONS) {
    out[r.id] = {
      regionId: r.id,
      samples: [],
      validSamples: [],
      median: null,
      p95: null,
      jitter: null,
      sampleCount: 0,
      failureCount: 0,
      droppedOutliers: 0,
      unreachable: false,
      phase: null,
    };
  }
  return out;
}

export default function App() {
  const [phase, setPhase] = useState<ProbePhase>('idle');
  const [stats, setStats] = useState<Record<string, RegionStats>>(initialStats);
  const [screened, setScreened] = useState(0);
  const [deepDone, setDeepDone] = useState(0);
  const [deepTargets, setDeepTargets] = useState<string[]>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches
  );
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 768px)');
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, []);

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
    try {
      await runProbe({
        regions: REGIONS,
        onUpdate: handleUpdate,
        signal: controller.signal,
      });
    } catch (err) {
      console.error(err);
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
    a.download = `cping-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [stats]);

  const canExport = Object.values(stats).some((s) => s.samples.length > 0);

  return (
    <div className="app">
      <header className="app-header">
        <h1>latensee</h1>
        <div className="tagline">Which AWS region is fastest for you, right now</div>
        <Controls
          phase={phase}
          screened={screened}
          deepDone={deepDone}
          totalRegions={REGIONS.length}
          deepTargets={deepTargets.length}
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
            onRowClick={setHighlighted}
          />
        </section>
        {!isMobile && (
          <section className="map-pane">
            <WorldMap
              regions={REGIONS}
              stats={stats}
              highlightedRegionId={highlighted}
              onMarkerClick={setHighlighted}
            />
            <Legend />
          </section>
        )}
      </main>
    </div>
  );
}
