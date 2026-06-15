'use client';

import { ChronicleEntry, shortAddr } from '@/lib/contract';

const eventColor: Record<string, string> = {
  SURVIVE: '#46e0a0',
  WOUND: '#ff8a3d',
  PERISH: '#ff3b4e',
  DESCEND: '#ffd25a',
  WAKE: '#9c87c4',
};

export default function Chronicle({ entries }: { entries: ChronicleEntry[] }) {
  return (
    <div className="panel" style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div className="label" style={{ padding: '12px 14px', borderBottom: '3px solid var(--line)', color: '#46e0a0' }}>
        Warden&apos;s chronicle
      </div>
      <div
        className="scroll-thin"
        style={{ overflowY: 'auto', padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}
      >
        {entries.length === 0 && (
          <p className="mono" style={{ color: '#6b5790' }}>
            No deeds recorded yet. The dark is quiet.
          </p>
        )}
        {entries.map((e, i) => (
          <div key={i} style={{ borderLeft: `3px solid ${eventColor[e.event] ?? '#3a2356'}`, paddingLeft: 10 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="display" style={{ fontSize: 9, color: eventColor[e.event] ?? '#ece3ff' }}>
                {e.event}
              </span>
              <span className="mono" style={{ fontSize: 14, color: '#6b5790' }}>
                D{e.depth} :: HP {e.health}
                {typeof e.peril === 'number' ? ` :: peril ${e.peril}` : ''}
              </span>
            </div>
            {e.narration && (
              <p className="mono" style={{ fontSize: 16, color: '#c9b8e8', marginTop: 4 }}>
                {e.narration}
              </p>
            )}
            <p className="mono" style={{ fontSize: 13, color: '#4f3f70', marginTop: 3 }}>
              {e.run} :: {shortAddr(e.explorer)}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
