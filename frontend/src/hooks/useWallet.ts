'use client';

import { useCallback, useEffect, useState } from 'react';
import { CHAIN_ID_HEX } from '@/lib/contract';

const BRADBURY_PARAMS = {
  chainId: CHAIN_ID_HEX,
  chainName: 'GenLayer Bradbury Testnet',
  nativeCurrency: { name: 'GEN', symbol: 'GEN', decimals: 18 },
  rpcUrls: ['https://rpc-bradbury.genlayer.com'],
  blockExplorerUrls: ['https://explorer-bradbury.genlayer.com/'],
};

interface Eth {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
}

function getEth(): Eth | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { ethereum?: Eth }).ethereum ?? null;
}

export function useWallet() {
  const [address, setAddress] = useState<`0x${string}` | null>(null);
  const [chainId, setChainId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasWallet = typeof window !== 'undefined' && !!getEth();
  const onCorrectChain = chainId !== null && chainId.toLowerCase() === CHAIN_ID_HEX.toLowerCase();

  const refreshChain = useCallback(async () => {
    const eth = getEth();
    if (!eth) return;
    try {
      const cid = (await eth.request({ method: 'eth_chainId' })) as string;
      setChainId(cid);
    } catch {
      /* ignore */
    }
  }, []);

  const connect = useCallback(async () => {
    const eth = getEth();
    if (!eth) {
      setError('No wallet detected. Install MetaMask to descend.');
      return;
    }
    setConnecting(true);
    setError(null);
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as string[];
      try {
        await eth.request({ method: 'wallet_addEthereumChain', params: [BRADBURY_PARAMS] });
      } catch {
        /* chain may already exist */
      }
      try {
        await eth.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: CHAIN_ID_HEX }],
        });
      } catch {
        /* user may decline switch */
      }
      setAddress((accounts[0] as `0x${string}`) ?? null);
      await refreshChain();
    } catch (e) {
      const msg = String(e);
      if (/user rejected|denied/i.test(msg)) setError('Connection cancelled.');
      else setError('Could not connect wallet.');
    } finally {
      setConnecting(false);
    }
  }, [refreshChain]);

  const disconnect = useCallback(() => {
    setAddress(null);
  }, []);

  useEffect(() => {
    const eth = getEth();
    if (!eth || !eth.on) return;
    const onAccounts = (...args: unknown[]) => {
      const accs = args[0] as string[];
      if (!accs || accs.length === 0) setAddress(null);
      else setAddress(accs[0] as `0x${string}`);
    };
    const onChain = (...args: unknown[]) => setChainId(args[0] as string);
    eth.on('accountsChanged', onAccounts);
    eth.on('chainChanged', onChain);
    refreshChain();
    return () => {
      eth.removeListener?.('accountsChanged', onAccounts);
      eth.removeListener?.('chainChanged', onChain);
    };
  }, [refreshChain]);

  return { address, chainId, connecting, error, hasWallet, onCorrectChain, connect, disconnect, setError };
}
