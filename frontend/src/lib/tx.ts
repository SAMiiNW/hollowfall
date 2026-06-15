import { makeWalletClient, CONTRACT_ADDRESS } from './contract';

const STATUS_NAME: Record<string, string> = {
  '1': 'PENDING',
  '2': 'PROPOSING',
  '3': 'COMMITTING',
  '4': 'REVEALING',
  '5': 'ACCEPTED',
  '6': 'UNDETERMINED',
  '7': 'FINALIZED',
  '8': 'CANCELED',
  '12': 'VALIDATORS_TIMEOUT',
  '13': 'LEADER_TIMEOUT',
  '14': 'LEADER_TIMEOUT',
};

export const statusName = (s: unknown) => STATUS_NAME[String(s)] ?? String(s).toUpperCase();

// LEADER_TIMEOUT / VALIDATORS_TIMEOUT are deliberately absent: keep polling.
const TERMINAL = new Set(['ACCEPTED', 'FINALIZED', 'UNDETERMINED', 'CANCELED']);

export interface LeaderDraft {
  ruling: string;
  peril?: number;
  damage?: number;
  narration?: string;
}

function pick(obj: unknown, key: string): unknown {
  if (obj instanceof Map) return obj.get(key);
  if (obj && typeof obj === 'object') return (obj as Record<string, unknown>)[key];
  return undefined;
}

export function extractLeaderDraft(tx: unknown): LeaderDraft | null {
  try {
    const receipts = pick(pick(tx, 'consensus_data'), 'leader_receipt');
    const first = Array.isArray(receipts) ? receipts[0] : receipts;
    const eq = pick(first, 'eq_outputs');
    let b64: unknown = pick(eq, '0');
    if (typeof b64 !== 'string' && eq instanceof Map) b64 = eq.get(0);
    if (typeof b64 !== 'string' || b64.length === 0) return null;
    const text = atob(b64);
    for (let i = text.length - 1; i >= 0; i--) {
      if (text[i] !== '{') continue;
      try {
        const obj = JSON.parse(text.slice(i));
        if (obj && typeof obj === 'object' && 'ruling' in obj) return obj as LeaderDraft;
      } catch {
        /* keep scanning */
      }
    }
    return null;
  } catch {
    return null;
  }
}

type WalletClient = ReturnType<typeof makeWalletClient>;

export async function pollUntilDecided(
  client: WalletClient,
  hash: `0x${string}`,
  onUpdate?: (status: string, draft: LeaderDraft | null) => void,
): Promise<{ status: string; draft: LeaderDraft | null }> {
  let draft: LeaderDraft | null = null;
  for (let i = 0; i < 160; i++) {
    const tx = await client
      .getTransaction({ hash } as Parameters<typeof client.getTransaction>[0])
      .catch(() => null);
    const status = statusName(tx ? (tx as { status?: unknown }).status : 'PENDING');
    const peek = tx ? extractLeaderDraft(tx) : null;
    if (peek) draft = peek;
    onUpdate?.(status, draft);
    if (TERMINAL.has(status)) return { status, draft };
    await new Promise((r) => setTimeout(r, 8000));
  }
  return { status: 'TIMEOUT', draft };
}

export async function sendStartRun(client: WalletClient, runId: string) {
  return client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'start_run',
    args: [runId],
    value: 0n,
  });
}

export async function sendTakeAction(client: WalletClient, runId: string, action: string) {
  return client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName: 'take_action',
    args: [runId, action],
    value: 0n,
  });
}
