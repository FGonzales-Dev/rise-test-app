import { useReadContract } from 'wagmi';
import { USDC_ADDRESS, EURC_ADDRESS } from '@/config/web3';

// Aave V3 Pool Data Provider on Base
const POOL_DATA_PROVIDER_ADDRESS = '0x2d8A3C5677189723C4cB8873CfC9C8976FDF38Ac' as `0x${string}`;

// Simplified ABI - only the function we need
const POOL_DATA_PROVIDER_ABI = [
  {
    inputs: [{ name: 'asset', type: 'address' }],
    name: 'getReserveData',
    outputs: [
      { name: 'unbacked', type: 'uint256' },
      { name: 'accruedToTreasuryScaled', type: 'uint256' },
      { name: 'totalAToken', type: 'uint256' },
      { name: 'totalStableDebt', type: 'uint256' },
      { name: 'totalVariableDebt', type: 'uint256' },
      { name: 'liquidityRate', type: 'uint256' },
      { name: 'variableBorrowRate', type: 'uint256' },
      { name: 'stableBorrowRate', type: 'uint256' },
      { name: 'averageStableBorrowRate', type: 'uint256' },
      { name: 'liquidityIndex', type: 'uint256' },
      { name: 'variableBorrowIndex', type: 'uint256' },
      { name: 'lastUpdateTimestamp', type: 'uint40' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

// RAY = 10^27 (Aave uses RAY for rate precision)
const RAY = 10n ** 27n;

/**
 * Convert Aave's liquidityRate (in RAY) to APY percentage
 * liquidityRate is the current liquidity rate in RAY units
 * APY = liquidityRate / RAY * 100
 */
const rayToPercent = (rayValue: bigint): number => {
  // Convert to percentage with 4 decimal precision
  return Number((rayValue * 10000n) / RAY) / 100;
};

type ReserveDataResult = readonly [
  bigint, bigint, bigint, bigint, bigint, 
  bigint, bigint, bigint, bigint, bigint, 
  bigint, number
];

export const useAaveAPY = () => {
  // Fetch USDC reserve data
  const { data: usdcData, isLoading: usdcLoading } = useReadContract({
    address: POOL_DATA_PROVIDER_ADDRESS,
    abi: POOL_DATA_PROVIDER_ABI,
    functionName: 'getReserveData',
    args: [USDC_ADDRESS as `0x${string}`],
  });

  // Fetch EURC reserve data
  const { data: eurcData, isLoading: eurcLoading } = useReadContract({
    address: POOL_DATA_PROVIDER_ADDRESS,
    abi: POOL_DATA_PROVIDER_ABI,
    functionName: 'getReserveData',
    args: [EURC_ADDRESS as `0x${string}`],
  });

  // Extract liquidity rates (index 5 in the return tuple)
  const usdcResult = usdcData as ReserveDataResult | undefined;
  const eurcResult = eurcData as ReserveDataResult | undefined;

  const usdcApy = usdcResult?.[5] ? rayToPercent(usdcResult[5]) : 0;
  const eurcApy = eurcResult?.[5] ? rayToPercent(eurcResult[5]) : 0;

  return {
    usdcApy,
    eurcApy,
    isLoading: usdcLoading || eurcLoading,
  };
};
