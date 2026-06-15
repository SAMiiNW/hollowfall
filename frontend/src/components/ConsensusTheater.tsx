'use client';

import { LeaderDraft } from '@/lib/tx';

const STAGES: { key: string; line: string }[] = [
  { key: 'SUBMITTED', line: 'Your deed echoes into the dark' },
  { key: 'PROPOSING', line: 'The Hollow Warden weighs your fate' },
  { key: 'COMMITTING', line: 'Validators re-walk the room in parallel' },
  { key: 'REVEALING', line: 'The verdict is sealed under consensus' },
  { key: 'ACCEPTED', line: 'The dungeon answers' },
];

function stageIndex(status: string): number {
  switch (status) {
    case 'PENDING':
    case 'SUBMITTED':
      return 0;
    case 'PROPOSING':
      return 1;
    case 'COMMITTING':
      return 2;
    case 'REVEALING':
      return 3;
    case 'ACCEPTED':
    case 'FINALIZED':
      return 4;
    case 'LEADER_TIMEOUT':
    case 'VALIDATORS_TIMEOUT':
      return 1;
    default:
      return 0;
  }
}

const rulingColor: Record<string, string> = {
  SURVIVE: '#46e0a0',
  WOUND: '#ff8a3d',
  PERISH: '#ff3b4e',
  DESCEND: '#ffd25a',
};

export default function ConsensusTheater({
  status,
  draft,
  txHash,
  explorer,
}: {
  status: string;
  draft: LeaderDraft | null;
  txHash: string | null;
  explorer: string;
}) {
  const idx = stageIndex(status);
  const rotating = status === 'LEADER_TIMEOUT' || status === 'VALIDATORS_TIMEOUT';

  return (
    <div className="panel" style={{ padding: '18px 18px 20px', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'relative', zIndex: 2 }}>
        <div className="label" style={{ color: '#46e0a0', marginBottom: 12 }}>
          The Warden deliberates
        </div>

        <ol style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 9 }}>
          {STAGES.map((s, i) => {
            const done = i < idx;
            const active = i === idx;
            const color = done ? '#46e0a0' : active ? '#ffd25a' : '#6b5790';
            return (
              <li key={s.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                <span
                  className="display"
                  style={{ fontSize: 10, color, width: 18, flexShrink: 0 }}
                >
                  {done ? '[x]' : active ? '[>]' : '[ ]'}
                </span>
                <span
                  className="mono"
                  style={{ color, fontSize: 18 }}
                >
                  {s.line}
                  {active && <span className="blink"> _</span>}
                </span>
              </li>
            );
          })}
        </ol>

        {rotating && (
          <p className="mono" style={{ color: '#ff8a3d', marginTop: 12, fontSize: 17 }}>
            A validator faltered in the dark. The network rotates the leader and presses on. Hold.
          </p>
        )}

        {draft && (
          <div
            className="pixel-border flicker"
            style={{ marginTop: 16, padding: '12px 14px', background: 'var(--bg-deep)' }}
          >
            <div className="label" style={{ color: '#ffd25a', marginBottom: 8 }}>
              Leader draft vision (sealing under consensus)
            </div>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <span
                className="display"
                style={{ fontSize: 13, color: rulingColor[draft.ruling] ?? '#ece3ff' }}
              >
                {draft.ruling}
              </span>
              {typeof draft.peril === 'number' && (
                <span className="mono" style={{ color: '#9c87c4' }}>
                  Peril {draft.peril}/100
                </span>
              )}
              {typeof draft.damage === 'number' && (
                <span className="mono" style={{ color: '#ff7a86' }}>
                  Harm {draft.damage}
                </span>
              )}
            </div>
            {draft.narration && (
              <p className="mono" style={{ color: '#c9b8e8', marginTop: 8, fontSize: 17 }}>
                {draft.narration}
              </p>
            )}
            <p className="label" style={{ marginTop: 8, color: '#6b5790' }}>
              A vision only. Deterministic backstops may yet bend it.
            </p>
          </div>
        )}

        {txHash && (
          <p className="mono" style={{ marginTop: 14, fontSize: 15, color: '#6b5790', wordBreak: 'break-all' }}>
            tx{' '}
            <a href={`${explorer}/tx/${txHash}`} target="_blank" rel="noreferrer">
              {txHash}
            </a>
          </p>
        )}
      </div>

      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 1,
          background:
            'repeating-linear-gradient(to bottom, rgba(70,224,160,0.04) 0, rgba(70,224,160,0.04) 2px, transparent 2px, transparent 6px)',
        }}
      />
    </div>
  );
}
