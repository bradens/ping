import type { ProbePhase } from '../types';

interface ControlsProps {
  phase: ProbePhase;
  screened: number;
  deepDone: number;
  totalRegions: number;
  deepTargets: number;
  totalSamples: number;
  elapsedMs: number;
  onStart: () => void;
  onStop: () => void;
  onExport: () => void;
  canExport: boolean;
}

export function Controls({
  phase,
  screened,
  deepDone,
  totalRegions,
  deepTargets,
  totalSamples,
  elapsedMs,
  onStart,
  onStop,
  onExport,
  canExport,
}: ControlsProps) {
  const running =
    phase === 'screening' || phase === 'selecting' || phase === 'deep';
  const label =
    phase === 'idle' ? 'run'
    : running ? 'stop'
    : 'run again';

  const status =
    phase === 'idle' ? 'idle'
    : phase === 'screening' ? 'screening'
    : phase === 'selecting' ? `selecting top ${deepTargets}`
    : phase === 'deep' ? 'deep'
    : phase === 'done' ? 'done'
    : 'aborted';
  const statusClass = `status-${phase}`;

  const progress =
    phase === 'screening' ? screened / Math.max(totalRegions, 1)
    : phase === 'selecting' ? 1
    : phase === 'deep' ? deepDone / Math.max(deepTargets, 1)
    : 0;

  return (
    <div className="controls">
      <button className="primary" onClick={running ? onStop : onStart}>
        {label}
      </button>
      <div className="telemetry">
        <span className="tele-key">status</span>
        <span className={`tele-val ${statusClass}`}>{status}</span>
        <span className="tele-sep">·</span>
        <span className="tele-val">{totalRegions} regions</span>
        <span className="tele-sep">·</span>
        <span className="tele-val">{totalSamples.toLocaleString()} samples</span>
        <span className="tele-sep">·</span>
        <span className="tele-val">{(elapsedMs / 1000).toFixed(1)}s</span>
        {canExport && (
          <>
            <span className="tele-sep">·</span>
            <button className="tele-link" onClick={onExport}>↓ csv</button>
          </>
        )}
      </div>
      {running && (
        <div className="progress">
          <div className="progress-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}
