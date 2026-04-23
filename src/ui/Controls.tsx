import type { ProbePhase } from '../types';

interface ControlsProps {
  phase: ProbePhase;
  screened: number;
  deepDone: number;
  totalRegions: number;
  deepTargets: number;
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
  onStart,
  onStop,
  onExport,
  canExport,
}: ControlsProps) {
  const running = phase === 'screening' || phase === 'deep';
  const label =
    phase === 'idle' ? 'Start test'
    : running ? 'Stop'
    : 'Run again';

  const phaseLabel =
    phase === 'idle' ? 'Idle'
    : phase === 'screening' ? `Screening ${screened}/${totalRegions}`
    : phase === 'deep' ? `Deep-sampling ${deepDone}/${deepTargets}`
    : phase === 'done' ? 'Done'
    : 'Aborted';

  const progress =
    phase === 'screening' ? screened / Math.max(totalRegions, 1)
    : phase === 'deep' ? deepDone / Math.max(deepTargets, 1)
    : phase === 'done' ? 1
    : 0;

  return (
    <div className="controls">
      <button className="primary" onClick={running ? onStop : onStart}>
        {label}
      </button>
      <button className="secondary" onClick={onExport} disabled={!canExport}>
        Export CSV
      </button>
      <div className="phase">{phaseLabel}</div>
      <div className="progress">
        <div className="progress-bar" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  );
}
