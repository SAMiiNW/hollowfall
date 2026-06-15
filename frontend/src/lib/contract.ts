import { createClient } from 'genlayer-js';
import { testnetBradbury } from 'genlayer-js/chains';

// Live deployed Hollowfall contract on GenLayer Bradbury testnet.
export const CONTRACT_ADDRESS = '0x256626a0A55e12e306562F42795B9B4d91E455a0' as const;
export const DEPLOY_TX = '0x062a9621819d0cbf784729524c6a0a412cd4193a223bf6dd0df21bdbdaa2add4' as const;
export const EXPLORER = 'https://explorer-bradbury.genlayer.com';
export const FAUCET = 'https://testnet-faucet.genlayer.foundation/';
export const CHAIN_ID_HEX = '0x107D'; // 4221

export const MAX_HEALTH = 100;
export const MAX_DEPTH = 30;
export const ACTION_CAP = 280;

export const readClient = createClient({ chain: testnetBradbury });

export const makeWalletClient = (account: `0x${string}`) =>
  createClient({ chain: testnetBradbury, account });

export async function withRpcRetry<T>(fn: () => Promise<T>, tries = 4): Promise<T> {
  let last: unknown;
  for (let i = 0; i < tries; i++) {
    try {
      return await fn();
    } catch (e) {
      last = e;
      if (!/rate limit|429|timeout|network|fetch|503|502/i.test(String(e))) throw e;
      await new Promise((r) => setTimeout(r, 2500 * 2 ** i));
    }
  }
  throw last;
}

export interface RunState {
  run_id: string;
  explorer: string;
  seed: string;
  health: number;
  max_health: number;
  depth: number;
  max_depth: number;
  rooms_cleared: number;
  status: string;
  fate: string;
  last_peril: number;
  last_narration: string;
  turns: number;
}

export interface ChronicleEntry {
  run: string;
  explorer: string;
  event: string;
  peril?: number;
  damage?: number;
  depth: number;
  health: number;
  status?: string;
  narration?: string;
  seed?: string;
}

export interface Stats {
  runs: number;
  actions: number;
  deaths: number;
  escapes: number;
  descents: number;
  chronicle: number;
}

function num(v: unknown): number {
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'number') return v;
  if (typeof v === 'string') return Number(v) || 0;
  return 0;
}

function readField(obj: unknown, key: string): unknown {
  if (obj instanceof Map) return obj.get(key);
  if (obj && typeof obj === 'object') return (obj as Record<string, unknown>)[key];
  return undefined;
}

export function normalizeRun(raw: unknown): RunState | null {
  const rid = readField(raw, 'run_id');
  if (rid === undefined || rid === null || String(rid).length === 0) return null;
  return {
    run_id: String(rid),
    explorer: String(readField(raw, 'explorer') ?? ''),
    seed: String(readField(raw, 'seed') ?? ''),
    health: num(readField(raw, 'health')),
    max_health: num(readField(raw, 'max_health')) || MAX_HEALTH,
    depth: num(readField(raw, 'depth')),
    max_depth: num(readField(raw, 'max_depth')) || MAX_DEPTH,
    rooms_cleared: num(readField(raw, 'rooms_cleared')),
    status: String(readField(raw, 'status') ?? 'ALIVE'),
    fate: String(readField(raw, 'fate') ?? ''),
    last_peril: num(readField(raw, 'last_peril')),
    last_narration: String(readField(raw, 'last_narration') ?? ''),
    turns: num(readField(raw, 'turns')),
  };
}

export function normalizeChronicle(raw: unknown): ChronicleEntry {
  return {
    run: String(readField(raw, 'run') ?? ''),
    explorer: String(readField(raw, 'explorer') ?? ''),
    event: String(readField(raw, 'event') ?? ''),
    peril: readField(raw, 'peril') !== undefined ? num(readField(raw, 'peril')) : undefined,
    damage: readField(raw, 'damage') !== undefined ? num(readField(raw, 'damage')) : undefined,
    depth: num(readField(raw, 'depth')),
    health: num(readField(raw, 'health')),
    status: readField(raw, 'status') !== undefined ? String(readField(raw, 'status')) : undefined,
    narration: readField(raw, 'narration') !== undefined ? String(readField(raw, 'narration')) : undefined,
    seed: readField(raw, 'seed') !== undefined ? String(readField(raw, 'seed')) : undefined,
  };
}

export async function fetchRun(runId: string): Promise<RunState | null> {
  const raw = await withRpcRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_run',
      args: [runId],
    }),
  );
  return normalizeRun(raw);
}

export async function fetchRuns(start = 0): Promise<RunState[]> {
  const raw = await withRpcRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_runs',
      args: [start],
    }),
  );
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeRun).filter((r): r is RunState => r !== null);
}

export async function fetchChronicle(start = 0): Promise<ChronicleEntry[]> {
  const raw = await withRpcRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_chronicle',
      args: [start],
    }),
  );
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeChronicle);
}

export async function fetchStats(): Promise<Stats> {
  const raw = await withRpcRetry(() =>
    readClient.readContract({
      address: CONTRACT_ADDRESS,
      functionName: 'get_stats',
      args: [],
    }),
  );
  return {
    runs: num(readField(raw, 'runs')),
    actions: num(readField(raw, 'actions')),
    deaths: num(readField(raw, 'deaths')),
    escapes: num(readField(raw, 'escapes')),
    descents: num(readField(raw, 'descents')),
    chronicle: num(readField(raw, 'chronicle')),
  };
}

export const shortAddr = (a: string) => (a && a.length > 12 ? `${a.slice(0, 6)}..${a.slice(-4)}` : a);
