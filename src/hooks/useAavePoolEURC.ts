import { useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { AAVE_POOL_ADDRESS, EURC_ADDRESS } from '@/config/web3';
import { parseUnits, maxUint256 } from 'viem';
import { base } from 'wagmi/chains';

const AAVE_POOL_ABI = [
  {
    inputs: [
      { name: 'asset', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'onBehalfOf', type: 'address' },
      { name: 'referralCode', type: 'uint16' },
    ],
    name: 'supply',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [
      { name: 'asset', type: 'address' },
      { name: 'amount', type: 'uint256' },
      { name: 'to', type: 'address' },
    ],
    name: 'withdraw',
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

const ERC20_ABI = [
  {
    inputs: [
      { name: 'spender', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    name: 'approve',
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'nonpayable',
    type: 'function',
  },
] as const;

export const useAavePoolEURC = () => {
  const { address: account } = useAccount();
  
  const { writeContract: writeApprove, data: approveHash, isPending: isApproving } = useWriteContract();
  const { writeContract: writeSupply, data: supplyHash, isPending: isSupplying } = useWriteContract();
  const { writeContract: writeWithdraw, data: withdrawHash, isPending: isWithdrawing } = useWriteContract();

  const { isLoading: isApproveConfirming, isSuccess: isApproveSuccess } = useWaitForTransactionReceipt({
    hash: approveHash,
  });

  const { isLoading: isSupplyConfirming, isSuccess: isSupplySuccess } = useWaitForTransactionReceipt({
    hash: supplyHash,
  });

  const { isLoading: isWithdrawConfirming, isSuccess: isWithdrawSuccess } = useWaitForTransactionReceipt({
    hash: withdrawHash,
  });

  const approve = (amount: string) => {
    if (!account) return;
    const amountInUnits = parseUnits(amount, 6);
    writeApprove({
      address: EURC_ADDRESS as `0x${string}`,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [AAVE_POOL_ADDRESS as `0x${string}`, amountInUnits],
      chain: base,
      account,
    });
  };

  const approveMax = () => {
    if (!account) return;
    writeApprove({
      address: EURC_ADDRESS as `0x${string}`,
      abi: ERC20_ABI,
      functionName: 'approve',
      args: [AAVE_POOL_ADDRESS as `0x${string}`, maxUint256],
      chain: base,
      account,
    });
  };

  const supply = (amount: string, onBehalfOf: `0x${string}`) => {
    if (!account) return;
    const amountInUnits = parseUnits(amount, 6);
    writeSupply({
      address: AAVE_POOL_ADDRESS as `0x${string}`,
      abi: AAVE_POOL_ABI,
      functionName: 'supply',
      args: [EURC_ADDRESS as `0x${string}`, amountInUnits, onBehalfOf, 0],
      chain: base,
      account,
    });
  };

  const withdraw = (amount: string, to: `0x${string}`) => {
    if (!account) return;
    const amountInUnits = parseUnits(amount, 6);
    writeWithdraw({
      address: AAVE_POOL_ADDRESS as `0x${string}`,
      abi: AAVE_POOL_ABI,
      functionName: 'withdraw',
      args: [EURC_ADDRESS as `0x${string}`, amountInUnits, to],
      chain: base,
      account,
    });
  };

  const withdrawAll = (to: `0x${string}`) => {
    if (!account) return;
    writeWithdraw({
      address: AAVE_POOL_ADDRESS as `0x${string}`,
      abi: AAVE_POOL_ABI,
      functionName: 'withdraw',
      args: [EURC_ADDRESS as `0x${string}`, maxUint256, to],
      chain: base,
      account,
    });
  };

  return {
    approve,
    approveMax,
    supply,
    withdraw,
    withdrawAll,
    isApproving,
    isApproveConfirming,
    isApproveSuccess,
    isSupplying,
    isSupplyConfirming,
    isSupplySuccess,
    isWithdrawing,
    isWithdrawConfirming,
    isWithdrawSuccess,
    approveHash,
    supplyHash,
    withdrawHash,
  };
};
