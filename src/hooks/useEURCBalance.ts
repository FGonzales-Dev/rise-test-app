import { useReadContract } from 'wagmi';
import { EURC_ADDRESS } from '@/config/web3';
import { formatUnits } from 'viem';

const EURC_ABI = [
  {
    constant: true,
    inputs: [{ name: '_owner', type: 'address' }],
    name: 'balanceOf',
    outputs: [{ name: 'balance', type: 'uint256' }],
    type: 'function',
  },
] as const;

export const useEURCBalance = (address?: `0x${string}`) => {
  const { data, isLoading, refetch } = useReadContract({
    address: EURC_ADDRESS as `0x${string}`,
    abi: EURC_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address,
    },
  });

  const balance = data ? parseFloat(formatUnits(data as bigint, 6)) : 0;

  return { balance, isLoading, refetch };
};
