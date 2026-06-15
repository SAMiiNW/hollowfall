'use client';

import { useState } from 'react';
import { CONTRACT_ADDRESS, EXPLORER, FAUCET, shortAddr } from '@/lib/contract';

interface Props {
  address: `0x${string}` | null;
  onCorrectChain: boolean;
  connecting: boolean;
  hasWallet: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
}

export default function Header({
  address,
  onCorrectChain,
  connecting,
  hasWallet,
  onConnect,
  onDisconnect,
}: Props) {
  const [open, setOpen] = useState(false);
  const dot = address && onCorrectChain ? '#46e0a0' : '#6b5790';

  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        padding: '12px 16px',
        borderBottom: '3px solid var(--line-bright)',
        background: 'var(--bg-deep)',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span className="display flicker" style={{ fontSize: 16, color: '#46e0a0' }}>
          HOLLOWFALL
        </span>
        <span className="label" style={{ color: '#6b5790' }}>
          on-chain AI roguelike
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <a
          href={`${EXPLORER}/address/${CONTRACT_ADDRESS}`}
          target="_blank"
          rel="noreferrer"
          className="mono"
          style={{ fontSize: 15, color: '#9c87c4' }}
          title="View contract on explorer"
        >
          contract {shortAddr(CONTRACT_ADDRESS)}
        </a>
        <a href={FAUCET} target="_blank" rel="noreferrer" className="label" style={{ color: '#ffd25a' }}>
          claim GEN
        </a>

        {!address ? (
          <button className="btn-primary" onClick={onConnect} disabled={connecting}>
            {connecting ? 'opening..' : hasWallet ? 'connect' : 'get wallet'}
          </button>
        ) : (
          <div style={{ position: 'relative' }}>
            <button onClick={() => setOpen((v) => !v)} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{ width: 9, height: 9, background: dot, display: 'inline-block', boxShadow: `0 0 6px ${dot}` }}
              />
              {shortAddr(address)}
            </button>
            {open && (
              <div
                className="pixel-border"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '110%',
                  background: 'var(--panel)',
                  padding: 12,
                  minWidth: 220,
                  zIndex: 50,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <span className="mono" style={{ fontSize: 14, color: '#9c87c4', wordBreak: 'break-all' }}>
                  {address}
                </span>
                <span className="label" style={{ color: onCorrectChain ? '#46e0a0' : '#ff8a3d' }}>
                  {onCorrectChain ? 'on bradbury (4221)' : 'wrong network'}
                </span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(address);
                  }}
                >
                  copy address
                </button>
                <button
                  className="btn-danger"
                  onClick={() => {
                    onDisconnect();
                    setOpen(false);
                  }}
                >
                  disconnect
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
