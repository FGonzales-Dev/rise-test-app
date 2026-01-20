import { useWriteContract, useWaitForTransactionReceipt, useAccount } from 'wagmi';
import { parseUnits, type Address } from 'viem';
import { base } from 'wagmi/chains';
import { USDC_ADDRESS, EURC_ADDRESS } from '@/config/web3';
import { supabase } from '@/integrations/supabase/client';

// ERC20 transfer ABI
const ERC20_TRANSFER_ABI = [
  {
    name: 'transfer',
    type: 'function',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'to', type: 'address' },
      { name: 'amount', type: 'uint256' },
    ],
    outputs: [{ type: 'bool' }],
  },
] as const;

export function useTokenTransfer() {
  const { address: account } = useAccount();
  
  const { 
    writeContract, 
    data: txHash, 
    isPending: isTransferring,
    error: transferError,
    reset 
  } = useWriteContract();

  const { 
    isLoading: isConfirming, 
    isSuccess: isConfirmed,
    error: confirmError 
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const transfer = (
    token: 'USDC' | 'EURC',
    recipientAddress: string,
    amount: number
  ): { success: boolean; error?: string } => {
    if (!account) {
      return { success: false, error: 'Wallet not connected' };
    }

    // Validate recipient address
    if (!recipientAddress.startsWith('0x') || recipientAddress.length !== 42) {
      return { success: false, error: 'Invalid recipient address' };
    }

    if (recipientAddress.toLowerCase() === account.toLowerCase()) {
      return { success: false, error: 'Cannot transfer to yourself' };
    }

    const tokenAddress = token === 'USDC' ? USDC_ADDRESS : EURC_ADDRESS;
    const decimals = 6; // Both USDC and EURC use 6 decimals
    const parsedAmount = parseUnits(amount.toString(), decimals);

    try {
      writeContract({
        address: tokenAddress as Address,
        abi: ERC20_TRANSFER_ABI,
        functionName: 'transfer',
        args: [recipientAddress as Address, parsedAmount],
        account,
        chain: base,
      });
      
      return { success: true };
    } catch (error: any) {
      console.error('Transfer error:', error);
      return { success: false, error: error.message || 'Transfer failed' };
    }
  };

  const recordTransfer = async (
    token: 'USDC' | 'EURC',
    recipientAddress: string,
    amount: number,
    hash: string
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('token_transfers').insert({
        user_id: user.id,
        token,
        amount,
        direction: 'out',
        recipient_address: recipientAddress,
        sender_address: account,
        tx_hash: hash,
        status: 'completed',
      });
    } catch (error) {
      console.error('Error recording transfer:', error);
    }
  };

  return {
    transfer,
    recordTransfer,
    txHash,
    isTransferring,
    isConfirming,
    isConfirmed,
    transferError,
    confirmError,
    reset,
  };
}
