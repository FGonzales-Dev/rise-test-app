import { useReadContract } from 'wagmi';
import { AEURC_ADDRESS } from '@/config/web3';
import { formatUnits } from 'viem';
import { useAaveAPY } from './useAaveAPY';

const AEURC_ABI = [
  {
    constant: true,
    inputs: [{ name: '_owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    type: 'function',
  },
] as const;

export const useAEURCBalance = (address?: `0x${string}`) => {
  const { eurcApy } = useAaveAPY();

  const { data, isLoading, refetch } = useReadContract({
    address: AEURC_ADDRESS as `0x${string}`,
    abi: AEURC_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  const balance = data ? parseFloat(formatUnits(data as bigint, 6)) : 0;
  const balanceRaw = data ? formatUnits(data as bigint, 6) : '0';

  return { balance, balanceRaw, apy: eurcApy, isLoading, refetch };
};
