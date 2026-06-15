'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  RunState,
  ChronicleEntry,
  Stats,
  fetchRun,
  fetchChronicle,
  fetchStats,
  makeWalletClient,
  ACTION_CAP,
  EXPLORER,
  FAUCET,
  CONTRACT_ADDRESS,
} from '@/lib/contract';
import { LeaderDraft, pollUntilDecided, sendStartRun, sendTakeAction } from '@/lib/tx';
import { useWallet } from '@/hooks/useWallet';
import Header from '@/components/Header';
import Hud from '@/components/Hud';
import DungeonCanvas from '@/components/DungeonCanvas';
import ConsensusTheater from '@/components/ConsensusTheater';
import Chronicle from '@/components/Chronicle';

type Phase = 'idle' | 'wallet' | 'consensus' | 'error';

const STORAGE_KEY = 'hollowfall.runId';

function makeRunId(addr: string): string {
  const tail = addr.slice(2, 8).toLowerCase();
  const stamp = Date.now().toString(36).slice(-5);
  const rnd = Math.random().toString(36).slice(2, 5);
  return `r-${tail}-${stamp}${rnd}`;
}

export default function Page() {
  const wallet = useWallet();
  const [run, setRun] = useState<RunState | null>(null);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [chronicle, setChronicle] = useState<ChronicleEntry[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [action, setAction] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [liveStatus, setLiveStatus] = useState('PENDING');
  const [draft, setDraft] = useState<LeaderDraft | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const busy = phase === 'wallet' || phase === 'consensus';
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  // Restore the local run id.
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    if (saved) setActiveRunId(saved);
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      const [c, s] = await Promise.all([fetchChronicle(0), fetchStats()]);
      if (!aliveRef.current) return;
      setChronicle(c);
      setStats(s);
      setReadError(null);
    } catch (e) {
      if (!aliveRef.current) return;
      const msg = String(e);
      if (/contract not found|reverted/i.test(msg))
        setReadError('No contract found at the configured address on Bradbury.');
      else setReadError('Could not reach the contract. The network may be slow.');
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, []);

  const loadRun = useCallback(async (rid: string) => {
    try {
      const r = await fetchRun(rid);
      if (aliveRef.current && r) setRun(r);
    } catch {
      /* keep prior run */
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeRunId) loadRun(activeRunId);
  }, [activeRunId, loadRun]);

  // Slow background polling, paused during a transaction.
  useEffect(() => {
    const id = setInterval(() => {
      if (busyRef.current) return;
      loadOverview();
      if (activeRunId) loadRun(activeRunId);
    }, 95000);
    return () => clearInterval(id);
  }, [loadOverview, loadRun, activeRunId]);

  const ensureClient = useCallback(async () => {
    if (!wallet.address) {
      await wallet.connect();
      return null;
    }
    return makeWalletClient(wallet.address);
  }, [wallet]);

  const runConsensus = useCallback(
    async (hash: `0x${string}`, rid: string) => {
      setTxHash(hash);
      setPhase('consensus');
      setLiveStatus('PENDING');
      setDraft(null);
      const client = makeWalletClient(wallet.address as `0x${string}`);
      const { status } = await pollUntilDecided(client, hash, (st, dr) => {
        if (!aliveRef.current) return;
        setLiveStatus(st);
        if (dr) setDraft(dr);
      });
      if (!aliveRef.current) return;
      if (status === 'UNDETERMINED' || status === 'CANCELED') {
        setActionError('The validators could not agree on this fate. Try a different action.');
        setPhase('error');
      } else {
        // Authoritative read with a few retries.
        for (let i = 0; i < 5; i++) {
          try {
            const r = await fetchRun(rid);
            if (r) {
              setRun(r);
              break;
            }
          } catch {
            /* retry */
          }
          await new Promise((res) => setTimeout(res, 6000));
        }
        await loadOverview();
        setPhase('idle');
      }
    },
    [wallet.address, loadOverview],
  );

  const onStartRun = useCallback(async () => {
    setActionError(null);
    const client = await ensureClient();
    if (!client) return;
    const rid = makeRunId(wallet.address as string);
    setPhase('wallet');
    try {
      const hash = (await sendStartRun(client, rid)) as `0x${string}`;
      window.localStorage.setItem(STORAGE_KEY, rid);
      setActiveRunId(rid);
      await runConsensus(hash, rid);
    } catch (e) {
      handleWriteError(e);
    }
  }, [ensureClient, wallet.address, runConsensus]);

  const onTakeAction = useCallback(async () => {
    if (!activeRunId || !run) return;
    const text = action.trim();
    if (text.length === 0) {
      setActionError('Type an action first.');
      return;
    }
    setActionError(null);
    const client = await ensureClient();
    if (!client) return;
    setPhase('wallet');
    try {
      const hash = (await sendTakeAction(client, activeRunId, text)) as `0x${string}`;
      setAction('');
      await runConsensus(hash, activeRunId);
    } catch (e) {
      handleWriteError(e);
    }
  }, [action, activeRunId, run, ensureClient, runConsensus]);

  function handleWriteError(e: unknown) {
    const msg = String(e);
    if (/user rejected|denied/i.test(msg)) setActionError('You stayed your hand. Action cancelled.');
    else if (/LackOfFundForMaxFee|insufficient/i.test(msg))
      setActionError('Not enough test GEN to cover the fee reserve. Claim more from the faucet.');
    else setActionError('The action could not be sent. Try again in a moment.');
    setPhase('error');
  }

  const abandonRun = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY);
    setActiveRunId(null);
    setRun(null);
    setPhase('idle');
    setActionError(null);
  }, []);

  const ended = run && run.status !== 'ALIVE';
  const canAct = run && run.status === 'ALIVE' && !busy;

  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        address={wallet.address}
        onCorrectChain={wallet.onCorrectChain}
        connecting={wallet.connecting}
        hasWallet={wallet.hasWallet}
        onConnect={wallet.connect}
        onDisconnect={wallet.disconnect}
      />

      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) minmax(280px, 360px)',
          gap: 14,
          padding: 14,
          maxWidth: 1400,
          width: '100%',
          margin: '0 auto',
        }}
      >
        {/* Left: viewport + HUD + command line */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <Hud run={run} />

          <div
            className="panel"
            style={{ position: 'relative', aspectRatio: '16 / 10', overflow: 'hidden', minHeight: 280 }}
          >
            <DungeonCanvas
              depth={run?.depth ?? 1}
              health={run?.health ?? 100}
              fate={run?.fate ?? ''}
              deliberating={phase === 'consensus'}
            />
            {/* narration ticker over the viewport */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                padding: '10px 14px',
                background: 'linear-gradient(to top, rgba(10,4,17,0.94), rgba(10,4,17,0))',
              }}
            >
              <p className="mono" style={{ fontSize: 18, color: '#ece3ff', textShadow: '0 0 6px #000' }}>
                {run
                  ? run.last_narration
                  : 'A torch gutters somewhere below. Wake an explorer to begin the descent.'}
              </p>
            </div>
            {!run && wallet.address && phase !== 'consensus' && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <button className="btn-primary" onClick={onStartRun} disabled={busy}>
                  wake in the hollow
                </button>
              </div>
            )}
            {!wallet.address && phase !== 'consensus' && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: 20,
                }}
              >
                <p className="display flicker" style={{ fontSize: 14, color: '#46e0a0' }}>
                  HOLLOWFALL
                </p>
                <p className="mono" style={{ fontSize: 19, color: '#c9b8e8', maxWidth: 460 }}>
                  An AI dungeon master rules your fate under validator consensus. Connect a wallet on
                  Bradbury, wake in the dark, and type one action per room.
                </p>
                <button className="btn-primary" onClick={wallet.connect} disabled={wallet.connecting}>
                  {wallet.hasWallet ? 'connect to descend' : 'get a wallet'}
                </button>
                {!wallet.hasWallet && (
                  <a href="https://metamask.io/download/" target="_blank" rel="noreferrer" className="label">
                    install metamask
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Command line */}
          <div className="panel" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
            {wallet.error && (
              <p className="mono" style={{ color: '#ff8a3d', fontSize: 16 }}>
                {wallet.error}
              </p>
            )}
            {ended ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <p className="display" style={{ fontSize: 13, color: run.status === 'ESCAPED' ? '#ffd25a' : '#ff3b4e' }}>
                  {run.status === 'ESCAPED' ? 'You broke free of the Hollow' : 'You perished in the dark'}
                </p>
                <p className="mono" style={{ color: '#9c87c4' }}>
                  Reached depth {run.depth}, cleared {run.rooms_cleared} rooms over {run.turns} turns.
                </p>
                <button className="btn-primary" onClick={abandonRun}>
                  begin a new descent
                </button>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="display" style={{ fontSize: 12, color: '#46e0a0' }}>
                    &gt;
                  </span>
                  <input
                    aria-label="Your action in the dungeon"
                    value={action}
                    maxLength={ACTION_CAP}
                    placeholder={run ? 'pry the grate, listen at the door, drink the vial...' : 'wake first to act'}
                    disabled={!canAct}
                    onChange={(e) => setAction(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') onTakeAction();
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span className="label" style={{ color: '#4f3f70' }}>
                    {action.length}/{ACTION_CAP} :: one free-text action per room
                  </span>
                  {run ? (
                    <button className="btn-primary" onClick={onTakeAction} disabled={!canAct}>
                      {busy ? 'deliberating..' : 'commit action'}
                    </button>
                  ) : wallet.address ? (
                    <button className="btn-primary" onClick={onStartRun} disabled={busy}>
                      wake in the hollow
                    </button>
                  ) : null}
                </div>
                {actionError && (
                  <p className="mono" style={{ color: '#ff3b4e', fontSize: 16 }}>
                    {actionError}
                  </p>
                )}
              </>
            )}
          </div>

          {phase === 'consensus' && (
            <ConsensusTheater status={liveStatus} draft={draft} txHash={txHash} explorer={EXPLORER} />
          )}
        </section>

        {/* Right: chronicle + stats */}
        <aside style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
          <div className="panel" style={{ padding: 14 }}>
            <div className="label" style={{ color: '#46e0a0', marginBottom: 10 }}>
              The Hollow remembers
            </div>
            {readError ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <p className="mono" style={{ color: '#ff8a3d', fontSize: 16 }}>
                  {readError}
                </p>
                <button onClick={loadOverview}>retry</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Stat label="runs" value={stats?.runs} loading={loading} color="#ece3ff" />
                <Stat label="actions" value={stats?.actions} loading={loading} color="#46e0a0" />
                <Stat label="descents" value={stats?.descents} loading={loading} color="#ffd25a" />
                <Stat label="deaths" value={stats?.deaths} loading={loading} color="#ff3b4e" />
                <Stat label="escapes" value={stats?.escapes} loading={loading} color="#ff8a3d" />
                <Stat label="deeds logged" value={stats?.chronicle} loading={loading} color="#9c87c4" />
              </div>
            )}
          </div>

          <div style={{ flex: 1, minHeight: 280, display: 'flex' }}>
            <Chronicle entries={chronicle} />
          </div>
        </aside>
      </div>

      <footer
        style={{
          borderTop: '3px solid var(--line)',
          padding: '14px 16px',
          display: 'flex',
          gap: 14,
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          background: 'var(--bg-deep)',
        }}
      >
        <span className="label" style={{ color: '#4f3f70' }}>
          Hollowfall :: the contract is the only backend :: deterministic guards before the warden, backstops after
        </span>
        <span className="mono" style={{ fontSize: 14, color: '#6b5790' }}>
          live on bradbury :: <a href={FAUCET} target="_blank" rel="noreferrer">faucet</a> ::{' '}
          <a href={`${EXPLORER}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
            explorer
          </a>
        </span>
      </footer>
    </main>
  );
}

function Stat({
  label,
  value,
  loading,
  color,
}: {
  label: string;
  value: number | undefined;
  loading: boolean;
  color: string;
}) {
  return (
    <div className="pixel-border" style={{ padding: '8px 10px', background: 'var(--bg-deep)' }}>
      <div className="display" style={{ fontSize: 16, color }}>
        {loading || value === undefined ? '..' : value}
      </div>
      <div className="label" style={{ color: '#6b5790', marginTop: 4 }}>
        {label}
      </div>
    </div>
  );
}
