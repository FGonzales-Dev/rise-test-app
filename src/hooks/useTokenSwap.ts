import { useState, useCallback } from 'react';
import { useWriteContract, useWaitForTransactionReceipt, useAccount, useReadContract } from 'wagmi';
import { parseUnits, formatUnits, encodeFunctionData, decodeFunctionResult, type Address } from 'viem';
import { base } from 'wagmi/chains';
import { USDC_ADDRESS, EURC_ADDRESS, AERODROME_ROUTER, WETH_ADDRESS } from '@/config/web3';
import { supabase } from '@/integrations/supabase/client';
// ERC20 ABI for approval and allowance
const ERC20_ABI = [
  {
    name: 'approve',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
  {
    name: 'allowance',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'owner', type: 'address' },
      { name: 'spender', type: 'address' },
    ],
    outputs: [{ type: 'uint256' }],
  },
] as const;

// Aerodrome Router ABI for swapping
const AERODROME_ROUTER_ABI = [
  {
    name: 'swapExactTokensForTokens',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      { name: 'amountOutMin', type: 'uint256' },
      {
        name: 'routes',
        type: 'tuple[]',
        components: [
          { name: 'from', type: 'address' },
          { name: 'to', type: 'address' },
          { name: 'stable', type: 'bool' },
          { name: 'factory', type: 'address' },
        ],
      },
      { name: 'to', type: 'address' },
      { name: 'deadline', type: 'uint256' },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
  {
    name: 'getAmountsOut',
    type: 'function',
    stateMutability: 'view',
    inputs: [
      { name: 'amountIn', type: 'uint256' },
      {
        name: 'routes',
        type: 'tuple[]',
        components: [
          { name: 'from', type: 'address' },
          { name: 'to', type: 'address' },
          { name: 'stable', type: 'bool' },
          { name: 'factory', type: 'address' },
        ],
      },
    ],
    outputs: [{ name: 'amounts', type: 'uint256[]' }],
  },
] as const;

// Aerodrome factory address on Base
const AERODROME_FACTORY = '0x420DD381b31aEf6683db6B902084cB0FFECe40Da';

type AerodromeRoute = {
  from: Address;
  to: Address;
  stable: boolean;
  factory: Address;
};

export interface SwapQuote {
  amountIn: number;
  amountOut: number;
  exchangeRate: number;
  priceImpact: number;
  minAmountOut: number;
  routes: AerodromeRoute[];
}

export type SwapStep = 'idle' | 'approving' | 'swapping' | 'confirming' | 'success' | 'error';

export function useTokenSwap() {
  const { address: account } = useAccount();
  const [step, setStep] = useState<SwapStep>('idle');
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [lastSwapDetails, setLastSwapDetails] = useState<{
    fromToken: 'USDC' | 'EURC';
    toToken: 'USDC' | 'EURC';
    amountIn: number;
    amountOut: number;
    exchangeRate: number;
  } | null>(null);

  const { writeContractAsync } = useWriteContract();

  // Check allowance for a token
  const checkAllowance = useCallback(async (
    token: 'USDC' | 'EURC',
    amount: bigint
  ): Promise<boolean> => {
    if (!account) return false;

    const tokenAddress = token === 'USDC' ? USDC_ADDRESS : EURC_ADDRESS;

    try {
      const response = await fetch(`https://mainnet.base.org`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_call',
          params: [{
            to: tokenAddress,
            data: `0xdd62ed3e000000000000000000000000${account.slice(2).toLowerCase()}000000000000000000000000${AERODROME_ROUTER.slice(2).toLowerCase()}`
          }, 'latest']
        })
      });

      const data = await response.json();
      const allowance = BigInt(data.result || '0');
      return allowance >= amount;
    } catch (error) {
      console.error('Error checking allowance:', error);
      return false;
    }
  }, [account]);

  const isReasonableStablecoinRate = (rate: number) => rate > 0.5 && rate < 2;

  const fetchAmountsOut = useCallback(async (
    amountIn: bigint,
    routes: AerodromeRoute[]
  ): Promise<bigint[] | null> => {
    try {
      const callData = encodeFunctionData({
        abi: AERODROME_ROUTER_ABI,
        functionName: 'getAmountsOut',
        args: [amountIn, routes],
      });

      const response = await fetch(`https://mainnet.base.org`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'eth_call',
          params: [
            { to: AERODROME_ROUTER, data: callData },
            'latest',
          ],
        }),
      });

      const data = await response.json();
      if (data?.error) return null;

      const result = data?.result as `0x${string}` | undefined;
      if (!result || result === '0x') return null;

      const decoded = decodeFunctionResult({
        abi: AERODROME_ROUTER_ABI,
        functionName: 'getAmountsOut',
        data: result,
      }) as bigint[];

      if (!Array.isArray(decoded) || decoded.length < 2) return null;
      return decoded;
    } catch {
      return null;
    }
  }, []);

  // Get quote for swap (auto-selects the first route that produces a sane stablecoin FX rate)
  const getQuote = useCallback(async (
    fromToken: 'USDC' | 'EURC',
    amount: number,
    slippage: number = 0.5
  ): Promise<SwapQuote | null> => {
    if (!amount || amount <= 0) return null;

    const fromAddress = (fromToken === 'USDC' ? USDC_ADDRESS : EURC_ADDRESS) as Address;
    const toAddress = (fromToken === 'USDC' ? EURC_ADDRESS : USDC_ADDRESS) as Address;

    // USDC & EURC are both 6 decimals on Base
    const amountIn = parseUnits(amount.toString(), 6);

    // Reference EUR/USD range; used only for impact display + fallback
    const expectedRate = fromToken === 'USDC' ? 0.92 : 1.08;

    const directStable: AerodromeRoute[] = [
      { from: fromAddress, to: toAddress, stable: true, factory: AERODROME_FACTORY as Address },
    ];

    const directVolatile: AerodromeRoute[] = [
      { from: fromAddress, to: toAddress, stable: false, factory: AERODROME_FACTORY as Address },
    ];

    const viaWeth: AerodromeRoute[] = [
      { from: fromAddress, to: WETH_ADDRESS as Address, stable: false, factory: AERODROME_FACTORY as Address },
      { from: WETH_ADDRESS as Address, to: toAddress, stable: false, factory: AERODROME_FACTORY as Address },
    ];

    const candidates: AerodromeRoute[][] = [directStable, directVolatile, viaWeth];

    const tryRoute = async (routes: AerodromeRoute[]) => {
      const amounts = await fetchAmountsOut(amountIn, routes);
      if (!amounts) return null;

      const outRaw = amounts[amounts.length - 1];
      const amountOut = Number(formatUnits(outRaw, 6));
      const exchangeRate = amountOut / amount;

      if (!isReasonableStablecoinRate(exchangeRate)) return null;
      return { amountOut, exchangeRate, routes };
    };

    try {
      const results = await Promise.all(candidates.map(tryRoute));
      const best = results.filter(Boolean).sort((a, b) => (b!.amountOut - a!.amountOut))[0] ?? null;

      if (!best) return null;

      const priceImpact = Math.abs((best.exchangeRate - expectedRate) / expectedRate) * 100;
      const minAmountOut = best.amountOut * (1 - slippage / 100);

      return {
        amountIn: amount,
        amountOut: best.amountOut,
        exchangeRate: best.exchangeRate,
        priceImpact,
        minAmountOut,
        routes: best.routes,
      };
    } catch (error) {
      console.error('Error getting quote:', error);
      return null;
    }
  }, [fetchAmountsOut]);
  // Execute swap
  const swap = useCallback(async (
    fromToken: 'USDC' | 'EURC',
    amount: number,
    slippage: number = 0.5,
    precomputedQuote?: SwapQuote | null
  ): Promise<boolean> => {
    if (!account) {
      setError('Wallet not connected');
      setStep('error');
      return false;
    }

    const toToken = fromToken === 'USDC' ? 'EURC' : 'USDC';
    const fromAddress = fromToken === 'USDC' ? USDC_ADDRESS : EURC_ADDRESS;
    const toAddress = fromToken === 'USDC' ? EURC_ADDRESS : USDC_ADDRESS;
    const amountIn = parseUnits(amount.toString(), 6);

    try {
      setError(null);

      // Step 1: Check and approve if needed
      setStep('approving');
      const hasAllowance = await checkAllowance(fromToken, amountIn);

      if (!hasAllowance) {
        // Approve max amount for better UX
        const maxAmount = parseUnits('1000000000', 6); // 1 billion

        await writeContractAsync({
          address: fromAddress as Address,
          abi: ERC20_ABI,
          functionName: 'approve',
          args: [AERODROME_ROUTER as Address, maxAmount],
          account,
          chain: base,
        });

        // Wait a moment for approval to be confirmed
        await new Promise(resolve => setTimeout(resolve, 2000));
      }

      // Step 2: Use the already-selected quote/route when provided
      const quote = precomputedQuote ?? (await getQuote(fromToken, amount, slippage));
      if (!quote) {
        throw new Error('No valid Aerodrome route found for this swap');
      }

      const minAmountOut = parseUnits(quote.minAmountOut.toFixed(6), 6);

      // Step 3: Execute swap
      setStep('swapping');

      const routes = quote.routes;
      const deadline = BigInt(Math.floor(Date.now() / 1000) + 1800); // 30 minutes

      const hash = await writeContractAsync({
        address: AERODROME_ROUTER as Address,
        abi: AERODROME_ROUTER_ABI,
        functionName: 'swapExactTokensForTokens',
        args: [amountIn, minAmountOut, routes, account, deadline],
        account,
        chain: base,
      });

      setTxHash(hash);
      setStep('confirming');

      // Wait for confirmation
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Record the swap
      setLastSwapDetails({
        fromToken,
        toToken,
        amountIn: amount,
        amountOut: quote.amountOut,
        exchangeRate: quote.exchangeRate,
      });

      await recordSwap(fromToken, toToken, amount, quote.amountOut, quote.exchangeRate, hash);
      
      setStep('success');
      return true;
    } catch (error: any) {
      console.error('Swap error:', error);
      setError(error.shortMessage || error.message || 'Swap failed');
      setStep('error');
      return false;
    }
  }, [account, checkAllowance, getQuote, writeContractAsync]);

  // Record swap to database
  const recordSwap = async (
    fromToken: string,
    toToken: string,
    amountIn: number,
    amountOut: number,
    exchangeRate: number,
    hash: string
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('token_swaps').insert({
        user_id: user.id,
        wallet_address: account,
        from_token: fromToken,
        to_token: toToken,
        amount_in: amountIn,
        amount_out: amountOut,
        exchange_rate: exchangeRate,
        slippage: 0.5,
        tx_hash: hash,
      });
    } catch (error) {
      console.error('Error recording swap:', error);
    }
  };

  const reset = useCallback(() => {
    setStep('idle');
    setError(null);
    setTxHash(null);
    setLastSwapDetails(null);
  }, []);

  return {
    swap,
    getQuote,
    step,
    error,
    txHash,
    lastSwapDetails,
    reset,
    isIdle: step === 'idle',
    isApproving: step === 'approving',
    isSwapping: step === 'swapping',
    isConfirming: step === 'confirming',
    isSuccess: step === 'success',
    isError: step === 'error',
    isLoading: step === 'approving' || step === 'swapping' || step === 'confirming',
  };
}

// Note: Manual encoding helpers removed - now using viem's encodeFunctionData and decodeFunctionResult for proper ABI encoding
