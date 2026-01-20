import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAccount } from 'wagmi';
import { useEffect } from 'react';

export type RecentTransaction = {
  id: string;
  type: 'send' | 'receive' | 'deposit' | 'withdrawal' | 'interest' | 'bill_payment';
  amount: number;
  currency: string;
  date: string;
  description: string;
  status?: string;
  txHash?: string;
};

const PAGE_SIZE = 10;

export const useRecentTransactions = () => {
  const { address } = useAccount();
  const queryClient = useQueryClient();

  // Set up real-time subscriptions
  useEffect(() => {
    const channels: ReturnType<typeof supabase.channel>[] = [];

    const setupSubscriptions = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Subscribe to remittance transactions
      const remittanceChannel = supabase
        .channel('user-remittance-transactions')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'remittance_transactions',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            console.log('Remittance transaction updated');
            queryClient.invalidateQueries({ queryKey: ['recent-transactions', address] });
          }
        )
        .subscribe();
      channels.push(remittanceChannel);

      // Subscribe to bill payments
      const billChannel = supabase
        .channel('user-bill-payments')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'bill_payments',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            console.log('Bill payment updated');
            queryClient.invalidateQueries({ queryKey: ['recent-transactions', address] });
          }
        )
        .subscribe();
      channels.push(billChannel);

      // Subscribe to token transfers
      const tokenChannel = supabase
        .channel('user-token-transfers')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'token_transfers',
            filter: `user_id=eq.${user.id}`
          },
          () => {
            console.log('Token transfer updated');
            queryClient.invalidateQueries({ queryKey: ['recent-transactions', address] });
          }
        )
        .subscribe();
      channels.push(tokenChannel);

      // Subscribe to aUSDC transactions by wallet address
      if (address) {
        const ausdcChannel = supabase
          .channel('user-ausdc-transactions')
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'ausdc_transactions',
              filter: `wallet_address=eq.${address}`
            },
            () => {
              console.log('aUSDC transaction updated');
              queryClient.invalidateQueries({ queryKey: ['recent-transactions', address] });
            }
          )
          .subscribe();
        channels.push(ausdcChannel);

        // Subscribe to aEURC transactions by wallet address
        const aeurcChannel = supabase
          .channel('user-aeurc-transactions')
          .on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'aeurc_transactions',
              filter: `wallet_address=eq.${address}`
            },
            () => {
              console.log('aEURC transaction updated');
              queryClient.invalidateQueries({ queryKey: ['recent-transactions', address] });
            }
          )
          .subscribe();
        channels.push(aeurcChannel);
      }
    };

    setupSubscriptions();

    return () => {
      channels.forEach(channel => supabase.removeChannel(channel));
    };
  }, [address, queryClient]);

  return useInfiniteQuery({
    queryKey: ['recent-transactions', address],
    queryFn: async ({ pageParam = 0 }) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return { transactions: [], nextPage: undefined };

      const transactions: RecentTransaction[] = [];
      const offset = pageParam * PAGE_SIZE;
      const fetchLimit = PAGE_SIZE + 1; // Fetch one extra to check if there's more

      // Fetch remittance transactions
      const { data: remittances } = await supabase
        .from('remittance_transactions')
        .select(`
          id,
          amount_usdc,
          amount_local_currency,
          local_currency,
          status,
          created_at,
          recipient:recipients(name)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(offset, offset + fetchLimit - 1);

      if (remittances) {
        remittances.forEach((tx) => {
          transactions.push({
            id: tx.id,
            type: 'send',
            amount: tx.amount_usdc,
            currency: 'USDC',
            date: tx.created_at,
            description: `Sent to ${(tx.recipient as any)?.name || 'Recipient'}`,
            status: tx.status,
          });
        });
      }

      // Fetch bill payments
      const { data: billPayments } = await supabase
        .from('bill_payments')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(offset, offset + fetchLimit - 1);

      if (billPayments) {
        billPayments.forEach((tx) => {
          transactions.push({
            id: tx.id,
            type: 'bill_payment',
            amount: tx.source_amount,
            currency: tx.source_token,
            date: tx.created_at,
            description: `${tx.merchant} Bill Payment`,
            status: tx.status,
          });
        });
      }

      // Fetch token transfers (USDC/EURC sent by user)
      const { data: tokenTransfers } = await supabase
        .from('token_transfers')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(offset, offset + fetchLimit - 1);

      if (tokenTransfers) {
        tokenTransfers.forEach((tx: any) => {
          transactions.push({
            id: tx.id,
            type: tx.direction === 'in' ? 'receive' : 'send',
            amount: tx.amount,
            currency: tx.token,
            date: tx.created_at,
            description: tx.direction === 'in' 
              ? `Received ${tx.token}${tx.sender_address ? ` from ${tx.sender_address.slice(0, 6)}...${tx.sender_address.slice(-4)}` : ''}`
              : `Sent ${tx.token}${tx.recipient_address ? ` to ${tx.recipient_address.slice(0, 6)}...${tx.recipient_address.slice(-4)}` : ''}`,
            status: tx.status,
            txHash: tx.tx_hash,
          });
        });
      }

      // Fetch incoming transfers from blockchain via Alchemy
      if (address) {
        try {
          const { data: alchemyData, error: alchemyError } = await supabase.functions.invoke('get-wallet-transfers', {
            body: { walletAddress: address },
          });

          if (!alchemyError && alchemyData?.transfers) {
            // Get existing tx hashes to avoid duplicates
            const existingHashes = new Set(transactions.map(t => t.txHash).filter(Boolean));
            
            alchemyData.transfers.forEach((tx: any) => {
              // Skip if we already have this transaction
              if (existingHashes.has(tx.txHash)) return;
              
              transactions.push({
                id: `alchemy-${tx.id}`,
                type: 'receive' as const,
                amount: tx.amount,
                currency: tx.currency,
                date: tx.date,
                description: tx.description,
                status: tx.status,
                txHash: tx.txHash,
              });
            });
          }
        } catch (error) {
          console.error('Error fetching from Alchemy:', error);
        }
      }

      // Fetch aUSDC transactions (deposits, withdrawals)
      if (address) {
        const { data: ausdcTx } = await supabase
          .from('ausdc_transactions')
          .select('*')
          .eq('wallet_address', address)
          .neq('type', 'interest')
          .order('created_at', { ascending: false })
          .range(offset, offset + fetchLimit - 1);

        if (ausdcTx) {
          ausdcTx.forEach((tx) => {
            transactions.push({
              id: tx.id,
              type: tx.type as 'deposit' | 'withdrawal',
              amount: tx.amount,
              currency: 'aUSDC',
              date: tx.created_at,
              description: tx.type === 'deposit' 
                ? 'Deposited USDC to Aave' 
                : 'Withdrawn USDC from Aave',
              txHash: tx.tx_hash ?? undefined,
            });
          });
        }
      }

      // Fetch aEURC transactions (deposits, withdrawals)
      if (address) {
        const { data: aeurcTx } = await supabase
          .from('aeurc_transactions')
          .select('*')
          .eq('wallet_address', address)
          .neq('type', 'interest')
          .order('created_at', { ascending: false })
          .range(offset, offset + fetchLimit - 1);

        if (aeurcTx) {
          aeurcTx.forEach((tx) => {
            transactions.push({
              id: tx.id,
              type: tx.type as 'deposit' | 'withdrawal',
              amount: tx.amount,
              currency: 'aEURC',
              date: tx.created_at,
              description: tx.type === 'deposit' 
                ? 'Deposited EURC to Aave' 
                : 'Withdrawn EURC from Aave',
              txHash: tx.tx_hash ?? undefined,
            });
          });
        }
      }

      // Sort all transactions by date
      transactions.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      // De-dupe: remove blockchain "receive" entries that correspond to an Aave withdrawal
      const ausdcWithdrawals = transactions
        .filter((t) => t.type === 'withdrawal' && t.currency === 'aUSDC')
        .map((t) => ({ amount: t.amount, dateMs: new Date(t.date).getTime() }));

      const aeurcWithdrawals = transactions
        .filter((t) => t.type === 'withdrawal' && t.currency === 'aEURC')
        .map((t) => ({ amount: t.amount, dateMs: new Date(t.date).getTime() }));

      const seenHashes = new Set<string>();
      const deduped: RecentTransaction[] = [];

      for (const tx of transactions) {
        // 1) Prefer the explicit Aave record over the underlying on-chain USDC transfer
        if (tx.id.startsWith('alchemy-') && tx.type === 'receive' && tx.currency === 'USDC') {
          const txMs = new Date(tx.date).getTime();
          const matchesAaveWithdrawal = ausdcWithdrawals.some((w) => {
            const timeDiffMs = Math.abs(w.dateMs - txMs);
            const amountDiff = Math.abs(w.amount - tx.amount);
            return timeDiffMs <= 2 * 60 * 1000 && amountDiff <= 0.01;
          });

          if (matchesAaveWithdrawal) continue;
        }

        // 2) Prefer the explicit Aave record over the underlying on-chain EURC transfer
        if (tx.id.startsWith('alchemy-') && tx.type === 'receive' && tx.currency === 'EURC') {
          const txMs = new Date(tx.date).getTime();
          const matchesAaveWithdrawal = aeurcWithdrawals.some((w) => {
            const timeDiffMs = Math.abs(w.dateMs - txMs);
            const amountDiff = Math.abs(w.amount - tx.amount);
            return timeDiffMs <= 2 * 60 * 1000 && amountDiff <= 0.01;
          });

          if (matchesAaveWithdrawal) continue;
        }

        // 2) Generic txHash de-dupe (keeps first occurrence)
        if (tx.txHash) {
          if (seenHashes.has(tx.txHash)) continue;
          seenHashes.add(tx.txHash);
        }

        deduped.push(tx);
      }

      // Check if there are more transactions
      const hasMore = deduped.length > PAGE_SIZE;
      const pageTransactions = deduped.slice(0, PAGE_SIZE);

      return {
        transactions: pageTransactions,
        nextPage: hasMore ? pageParam + 1 : undefined,
      };
    },
    initialPageParam: 0,
    getNextPageParam: (lastPage) => lastPage.nextPage,
    refetchInterval: 30000,
  });
};
