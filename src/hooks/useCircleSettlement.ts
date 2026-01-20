import { useState, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { supabase } from '@/integrations/supabase/client';
import { useTokenTransfer } from './useTokenTransfer';
import { useToast } from './use-toast';

// Circle Mint wallet address on Base for USDC
export const CIRCLE_MINT_USDC_ADDRESS = '0x7d3312a438644e7eaff42f262b824f91438e630d';

// Default threshold for triggering settlement (in USD)
const DEFAULT_THRESHOLD = 100;

interface SettlementQueue {
  id: string;
  user_id: string;
  token: 'USDC' | 'EURC';
  unsettled_amount: number;
  threshold_amount: number;
  updated_at: string;
}

interface SettlementResult {
  shouldSettle: boolean;
  unsettledAmount: number;
  threshold: number;
}

export function useCircleSettlement() {
  const { address: account } = useAccount();
  const { transfer, txHash, isTransferring, isConfirming, isConfirmed, reset } = useTokenTransfer();
  const { toast } = useToast();
  const [isChecking, setIsChecking] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [pendingSettlement, setPendingSettlement] = useState<SettlementResult | null>(null);

  // Add transaction amount to the settlement queue
  const addToQueue = useCallback(async (
    token: 'USDC' | 'EURC',
    amount: number,
    transactionId?: string
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Upsert the queue entry
      const { data: existing } = await supabase
        .from('settlement_queue')
        .select('*')
        .eq('user_id', user.id)
        .eq('token', token)
        .single();

      if (existing) {
        // Update existing queue
        const newAmount = Number(existing.unsettled_amount) + amount;
        await supabase
          .from('settlement_queue')
          .update({ 
            unsettled_amount: newAmount,
            updated_at: new Date().toISOString()
          })
          .eq('id', existing.id);
      } else {
        // Create new queue entry
        await supabase
          .from('settlement_queue')
          .insert({
            user_id: user.id,
            token,
            unsettled_amount: amount,
            threshold_amount: DEFAULT_THRESHOLD
          });
      }

      console.log(`Added ${amount} ${token} to settlement queue`);
    } catch (error) {
      console.error('Error adding to settlement queue:', error);
    }
  }, []);

  // Check if threshold is reached
  const checkThreshold = useCallback(async (token: 'USDC' | 'EURC'): Promise<SettlementResult> => {
    setIsChecking(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { shouldSettle: false, unsettledAmount: 0, threshold: DEFAULT_THRESHOLD };
      }

      const { data: queue } = await supabase
        .from('settlement_queue')
        .select('*')
        .eq('user_id', user.id)
        .eq('token', token)
        .single();

      if (!queue) {
        return { shouldSettle: false, unsettledAmount: 0, threshold: DEFAULT_THRESHOLD };
      }

      const unsettledAmount = Number(queue.unsettled_amount);
      const threshold = Number(queue.threshold_amount);
      const shouldSettle = unsettledAmount >= threshold;

      const result = { shouldSettle, unsettledAmount, threshold };
      
      if (shouldSettle) {
        setPendingSettlement(result);
      }

      return result;
    } catch (error) {
      console.error('Error checking threshold:', error);
      return { shouldSettle: false, unsettledAmount: 0, threshold: DEFAULT_THRESHOLD };
    } finally {
      setIsChecking(false);
    }
  }, []);

  // Execute settlement transfer to Circle Mint
  const executeSettlement = useCallback(async (token: 'USDC' | 'EURC') => {
    if (!account) {
      toast({
        title: 'Wallet not connected',
        description: 'Please connect your wallet to proceed with settlement.',
        variant: 'destructive',
      });
      return { success: false, error: 'Wallet not connected' };
    }

    setIsSettling(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        return { success: false, error: 'User not authenticated' };
      }

      // Get current queue
      const { data: queue } = await supabase
        .from('settlement_queue')
        .select('*')
        .eq('user_id', user.id)
        .eq('token', token)
        .single();

      if (!queue || Number(queue.unsettled_amount) <= 0) {
        return { success: false, error: 'No unsettled amount to transfer' };
      }

      const amount = Number(queue.unsettled_amount);

      // Create pending settlement record
      const { data: settlement, error: insertError } = await supabase
        .from('circle_settlements')
        .insert({
          user_id: user.id,
          token,
          amount,
          circle_wallet: CIRCLE_MINT_USDC_ADDRESS,
          status: 'pending'
        })
        .select()
        .single();

      if (insertError || !settlement) {
        console.error('Error creating settlement record:', insertError);
        return { success: false, error: 'Failed to create settlement record' };
      }

      // Initiate the transfer
      const result = transfer(token, CIRCLE_MINT_USDC_ADDRESS, amount);

      if (!result.success) {
        // Update settlement as failed
        await supabase
          .from('circle_settlements')
          .update({ status: 'failed' })
          .eq('id', settlement.id);
        
        return result;
      }

      return { success: true, settlementId: settlement.id };
    } catch (error: any) {
      console.error('Settlement error:', error);
      return { success: false, error: error.message || 'Settlement failed' };
    } finally {
      setIsSettling(false);
    }
  }, [account, transfer, toast]);

  // Complete settlement after transaction confirmation
  const completeSettlement = useCallback(async (
    settlementId: string,
    txHashValue: string,
    token: 'USDC' | 'EURC'
  ) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Update settlement record
      await supabase
        .from('circle_settlements')
        .update({
          tx_hash: txHashValue,
          status: 'completed',
          completed_at: new Date().toISOString()
        })
        .eq('id', settlementId);

      // Reset the queue
      await supabase
        .from('settlement_queue')
        .update({
          unsettled_amount: 0,
          updated_at: new Date().toISOString()
        })
        .eq('user_id', user.id)
        .eq('token', token);

      setPendingSettlement(null);

      toast({
        title: 'Settlement Complete',
        description: `Successfully transferred funds to Circle Mint.`,
      });

      console.log(`Settlement completed: ${txHashValue}`);
    } catch (error) {
      console.error('Error completing settlement:', error);
    }
  }, [toast]);

  // Get settlement history
  const getSettlementHistory = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return [];

      const { data, error } = await supabase
        .from('circle_settlements')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Error fetching settlement history:', error);
      return [];
    }
  }, []);

  // Get current queue status
  const getQueueStatus = useCallback(async (token: 'USDC' | 'EURC') => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      const { data, error } = await supabase
        .from('settlement_queue')
        .select('*')
        .eq('user_id', user.id)
        .eq('token', token)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data;
    } catch (error) {
      console.error('Error fetching queue status:', error);
      return null;
    }
  }, []);

  return {
    addToQueue,
    checkThreshold,
    executeSettlement,
    completeSettlement,
    getSettlementHistory,
    getQueueStatus,
    pendingSettlement,
    isChecking,
    isSettling,
    isTransferring,
    isConfirming,
    isConfirmed,
    txHash,
    reset,
    CIRCLE_MINT_ADDRESS: CIRCLE_MINT_USDC_ADDRESS,
  };
}
