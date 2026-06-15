import { createClient } from 'genlayer-js';
import { testnetBradbury } from 'genlayer-js/chains';

const ADDR = '0x256626a0A55e12e306562F42795B9B4d91E455a0';
const client = createClient({ chain: testnetBradbury });

try {
  const stats = await client.readContract({ address: ADDR, functionName: 'get_stats', args: [] });
  console.log('stats:', JSON.stringify(stats, (k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  const runs = await client.readContract({ address: ADDR, functionName: 'get_runs', args: [0] });
  console.log('runs count:', Array.isArray(runs) ? runs.length : 'n/a');
  const chron = await client.readContract({ address: ADDR, functionName: 'get_chronicle', args: [0] });
  console.log('chronicle count:', Array.isArray(chron) ? chron.length : 'n/a');
  console.log('READ OK');
} catch (e) {
  console.error('READ FAIL:', String(e).slice(0, 300));
  process.exit(1);
}
