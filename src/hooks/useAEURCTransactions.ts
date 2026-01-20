import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export type AEURCTransaction = {
  id: string;
  user_id: string;
  wallet_address: string;
  type: 'deposit' | 'withdrawal' | 'interest';
  amount: number;
  balance_after: number;
  tx_hash: string | null;
  created_at: string;
};

export const useAEURCTransactions = (walletAddress?: string) => {
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['aeurc-transactions', walletAddress],
    queryFn: async () => {
      if (!walletAddress) return { transactions: [], totalInterestEarned: 0 };
      
      // Fetch deposits and withdrawals
      const { data: depositWithdrawData, error: dwError } = await supabase
        .from('aeurc_transactions')
        .select('*')
        .eq('wallet_address', walletAddress)
        .in('type', ['deposit', 'withdrawal'])
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (dwError) throw dwError;

      // Use RPC to get accurate total interest (bypasses row limits)
      const { data: totalInterestEarned, error: rpcError } = await supabase
        .rpc('get_total_aeurc_interest_for_wallet', { p_wallet_address: walletAddress });
      
      if (rpcError) throw rpcError;

      // Fetch recent interest transactions for display only
       const { data: recentInterestData, error: recentIntError } = await supabase
         .from('aeurc_transactions')
         .select('*')
         .eq('wallet_address', walletAddress)
         .eq('type', 'interest')
         .lt('amount', 0.01)
         .order('created_at', { ascending: false })
         .limit(200);
      
      if (recentIntError) throw recentIntError;

      // Bucket interest to ~every 6 hours for display (latest tx per 6-hour window)
      const bucketedInterest: AEURCTransaction[] = [];
      const seenBuckets = new Set<string>();
      const windowMs = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

      for (const tx of recentInterestData || []) {
        const t = new Date(tx.created_at).getTime();
        const bucketStart = Math.floor(t / windowMs) * windowMs;
        const bucketKey = new Date(bucketStart).toISOString();

        if (seenBuckets.has(bucketKey)) continue;
        seenBuckets.add(bucketKey);
        bucketedInterest.push(tx as AEURCTransaction);

        if (bucketedInterest.length >= 20) break;
      }

      // Combine and sort by date
      const allTransactions = [...(depositWithdrawData || []), ...bucketedInterest]
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        .slice(0, 50);

      return {
        transactions: allTransactions as AEURCTransaction[],
        totalInterestEarned,
      };
    },
    enabled: !!walletAddress,
  });

  const addTransaction = useMutation({
    mutationFn: async (transaction: Omit<AEURCTransaction, 'id' | 'created_at'>) => {
      const { data, error } = await supabase
        .from('aeurc_transactions')
        .insert(transaction)
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['aeurc-transactions', walletAddress] });
    },
  });

  return {
    transactions: data?.transactions || [],
    totalInterestEarned: data?.totalInterestEarned || 0,
    isLoading,
    refetch,
    addTransaction,
  };
};
