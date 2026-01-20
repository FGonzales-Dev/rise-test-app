import { useEffect, useRef, useCallback } from 'react';
import { useAccount } from 'wagmi';
import { formatUnits } from 'viem';
import { useAEURCBalance } from './useAEURCBalance';
import { useAEURCTransactions } from './useAEURCTransactions';
import { supabase } from '@/integrations/supabase/client';

const TRACKING_INTERVAL = 60 * 1000; // Check every minute
const MIN_INTEREST_THRESHOLD = 0.000001; // Minimum interest to record
const MAX_INTEREST_AMOUNT = 0.01; // Guard: deposits/withdrawals should not be recorded as interest
const MIN_RECORDING_GAP = 25 * 60 * 1000; // Minimum 25 minutes between recordings

export const useAEURCInterestTracking = () => {
  const { address } = useAccount();
  const { refetch } = useAEURCBalance(address);
  const { addTransaction, transactions } = useAEURCTransactions(address);
  const lastRecordedBalanceRef = useRef<number | null>(null);
  const lastRecordedTimeRef = useRef<number | null>(null);
  const isTrackingRef = useRef(false);

  // Get last recorded balance from transactions
  const getLastRecordedBalance = useCallback(() => {
    if (transactions.length > 0) {
      return transactions[0].balance_after;
    }
    return null;
  }, [transactions]);

  const recordInterest = useCallback(async (interestAmount: number, newBalance: number) => {
    if (!address) return;
    if (interestAmount < MIN_INTEREST_THRESHOLD || interestAmount >= MAX_INTEREST_AMOUNT) return;

    // Enforce minimum gap between recordings
    const now = Date.now();
    if (lastRecordedTimeRef.current && (now - lastRecordedTimeRef.current) < MIN_RECORDING_GAP) {
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    console.log(`[aEURC Interest Tracking] Recording interest: €${interestAmount.toFixed(6)}`);

    addTransaction.mutate({
      user_id: user.id,
      wallet_address: address,
      type: 'interest',
      amount: interestAmount,
      balance_after: newBalance,
      tx_hash: null,
    });

    lastRecordedTimeRef.current = now;
  }, [address, addTransaction]);

  const checkForInterest = useCallback(async () => {
    if (!address || isTrackingRef.current) return;

    isTrackingRef.current = true;

    try {
      // Refetch latest balance and use the returned value
      const latest = await refetch();
      const latestBalance = latest.data
        ? parseFloat(formatUnits(latest.data as bigint, 6))
        : null;

      if (latestBalance === null) {
        return;
      }

      const baseline = lastRecordedBalanceRef.current ?? getLastRecordedBalance();

      // Establish baseline if we don't have one yet
      if (baseline === null) {
        lastRecordedBalanceRef.current = latestBalance;
        return;
      }

      // Calculate balance increase that is small enough to be interest
      const balanceDiff = latestBalance - baseline;

      if (balanceDiff > MIN_INTEREST_THRESHOLD && balanceDiff < MAX_INTEREST_AMOUNT) {
        console.log(`[aEURC Interest Tracking] Balance increased by €${balanceDiff.toFixed(6)}`);
        await recordInterest(balanceDiff, latestBalance);
      }

      // Always advance baseline to avoid repeatedly recording the same delta
      lastRecordedBalanceRef.current = latestBalance;
    } catch (error) {
      console.error('[aEURC Interest Tracking] Error checking for interest:', error);
    } finally {
      isTrackingRef.current = false;
    }
  }, [address, refetch, getLastRecordedBalance, recordInterest]);

  // Set up periodic tracking only - no balance-change trigger
  useEffect(() => {
    if (!address) return;

    // Initial check after a delay to let transactions load
    const initialTimeout = setTimeout(() => {
      checkForInterest();
    }, 5000);

    // Periodic checks
    const interval = setInterval(() => {
      checkForInterest();
    }, TRACKING_INTERVAL);

    return () => {
      clearTimeout(initialTimeout);
      clearInterval(interval);
    };
  }, [address, checkForInterest]);

  return {
    isTracking: !!address,
    lastRecordedBalance: lastRecordedBalanceRef.current,
  };
};
