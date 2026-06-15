'use client';

import { RunState, MAX_DEPTH } from '@/lib/contract';

function Heart({ filled, half }: { filled: boolean; half?: boolean }) {
  const color = filled ? '#ff3b4e' : '#3a2356';
  return (
    <svg width="18" height="18" viewBox="0 0 8 8" aria-hidden="true" style={{ imageRendering: 'pixelated' }}>
      <g fill={color}>
        <rect x="1" y="1" width="2" height="1" />
        <rect x="5" y="1" width="2" height="1" />
        <rect x="0" y="2" width="8" height="2" />
        <rect x="1" y="4" width="6" height="1" />
        <rect x="2" y="5" width="4" height="1" />
        <rect x="3" y="6" width="2" height="1" />
      </g>
      {half && <rect x="4" y="1" width="4" height="6" fill="#1a0e2a" />}
    </svg>
  );
}

export default function Hud({ run }: { run: RunState | null }) {
  const health = run?.health ?? 0;
  const depth = run?.depth ?? 0;
  const seed = run?.seed ?? '------';
  // 10 hearts, each = 10 hp
  const fullHearts = Math.floor(health / 10);
  const hasHalf = health % 10 >= 5;

  const statusColor =
    run?.status === 'DEAD' ? '#ff3b4e' : run?.status === 'ESCAPED' ? '#ffd25a' : '#46e0a0';

  return (
    <div
      className="panel"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '14px 26px',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="label">Vitality</span>
        <div style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
          {Array.from({ length: 10 }).map((_, i) => (
            <Heart key={i} filled={i < fullHearts} half={i === fullHearts && hasHalf} />
          ))}
          <span className="mono" style={{ marginLeft: 8, color: '#ece3ff' }}>
            {health}/100
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="label">Depth</span>
        <span className="display" style={{ fontSize: 16, color: '#ff8a3d' }}>
          {String(depth).padStart(2, '0')}
          <span style={{ color: '#6b5790', fontSize: 11 }}> / {MAX_DEPTH}</span>
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="label">Run seed</span>
        <span className="display" style={{ fontSize: 14, color: '#46e0a0', letterSpacing: '0.1em' }}>
          {seed}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="label">Fate</span>
        <span className="display" style={{ fontSize: 12, color: statusColor }}>
          {run ? run.status : 'NO RUN'}
        </span>
      </div>
    </div>
  );
}
