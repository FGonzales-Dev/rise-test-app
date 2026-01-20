import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeftRight, Search, Loader2, Download, User, X, RefreshCw } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { exportToCSV } from '@/lib/csvExport';
import { DateRangeFilter } from './DateRangeFilter';
import { TablePagination } from './TablePagination';
import { usePagination } from '@/hooks/usePagination';
import { StatusFilter } from './StatusFilter';
import { SortableTableHead } from './SortableTableHead';
import { TimezoneTableHead } from './TimezoneTableHead';
import { useTableSort } from '@/hooks/useTableSort';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatYMDInAppTz, formatDateTimeInAdminTz, getTimezoneLabel } from '@/lib/timezone';
import { useTimezone } from '@/contexts/TimezoneContext';

interface RemittanceTransaction {
  id: string;
  user_id: string;
  recipient_id: string;
  amount_usdc: number;
  amount_php: number;
  fx_rate: number;
  fee_usdc: number | null;
  status: string;
  created_at: string;
  tx_hash: string | null;
  disbursement_method: string | null;
}

interface AaveTransaction {
  id: string;
  user_id: string;
  wallet_address: string;
  amount: number;
  balance_after: number;
  type: string;
  created_at: string;
  tx_hash: string | null;
}

interface TokenSwap {
  id: string;
  user_id: string;
  wallet_address: string;
  from_token: string;
  to_token: string;
  amount_in: number;
  amount_out: number;
  exchange_rate: number;
  slippage: number;
  created_at: string;
  tx_hash: string | null;
}

interface UnifiedTransaction {
  id: string;
  user_id: string;
  sender_name: string;
  sender_email: string;
  type: 'remittance' | 'aave_deposit' | 'aave_withdrawal' | 'token_swap';
  amount: number;
  status: string;
  created_at: string;
  tx_hash: string | null;
  details: string;
}

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-500/10 text-yellow-500',
  processing: 'bg-blue-500/10 text-blue-500',
  completed: 'bg-green-500/10 text-green-500',
  failed: 'bg-red-500/10 text-red-500',
  cancelled: 'bg-gray-500/10 text-gray-500',
  kyc_required: 'bg-orange-500/10 text-orange-500',
  ctr_report: 'bg-purple-500/10 text-purple-500',
  str_flagged: 'bg-red-500/10 text-red-500',
  deposit: 'bg-green-500/10 text-green-500',
  withdrawal: 'bg-amber-500/10 text-amber-500',
  interest: 'bg-blue-500/10 text-blue-500',
};

const typeColors: Record<string, string> = {
  remittance: 'bg-primary/10 text-primary',
  aave_deposit: 'bg-green-500/10 text-green-500',
  aave_withdrawal: 'bg-amber-500/10 text-amber-500',
  token_swap: 'bg-blue-500/10 text-blue-500',
};

const typeLabels: Record<string, string> = {
  remittance: 'Remittance',
  aave_deposit: 'Aave Deposit',
  aave_withdrawal: 'Aave Withdrawal',
  token_swap: 'Token Swap',
};

const transactionStatusOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'processing', label: 'Processing' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'kyc_required', label: 'KYC Required' },
  { value: 'ctr_report', label: 'CTR Report' },
  { value: 'str_flagged', label: 'STR Flagged' },
  { value: 'deposit', label: 'Deposit' },
  { value: 'withdrawal', label: 'Withdrawal' },
];

export const AdminTransactionHistory = () => {
  const { preference: tzPreference } = useTimezone();
  const [transactions, setTransactions] = useState<UnifiedTransaction[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [senderFilter, setSenderFilter] = useState('');

  const refreshTransactions = () => {
    setLoading(true);
    fetchTransactions();
  };

  useEffect(() => {
    fetchTransactions();

    // Subscribe to real-time updates for all transaction tables
    const ausdcChannel = supabase
      .channel('admin-ausdc-transactions')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'ausdc_transactions'
        },
        (payload) => {
          console.log('New aUSDC transaction:', payload);
          fetchTransactions(); // Refetch to get complete data with profile info
        }
      )
      .subscribe((status) => {
        console.log('aUSDC channel status:', status);
      });

    const remittanceChannel = supabase
      .channel('admin-remittance-transactions')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'remittance_transactions'
        },
        (payload) => {
          console.log('Remittance transaction update:', payload);
          fetchTransactions();
        }
      )
      .subscribe((status) => {
        console.log('Remittance channel status:', status);
      });

    const swapsChannel = supabase
      .channel('admin-token-swaps')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'token_swaps'
        },
        (payload) => {
          console.log('Token swap update:', payload);
          fetchTransactions();
        }
      )
      .subscribe((status) => {
        console.log('Token swaps channel status:', status);
      });

    return () => {
      supabase.removeChannel(ausdcChannel);
      supabase.removeChannel(remittanceChannel);
      supabase.removeChannel(swapsChannel);
    };
  }, []);

  const fetchTransactions = async () => {
    try {
      // Fetch remittance transactions
      const { data: remittanceData, error: remittanceError } = await supabase
        .from('remittance_transactions')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (remittanceError) throw remittanceError;

      // Fetch Aave deposit/withdrawal transactions only (exclude interest)
      const { data: aaveData, error: aaveError } = await supabase
        .from('ausdc_transactions')
        .select('*')
        .in('type', ['deposit', 'withdrawal'])
        .order('created_at', { ascending: false })
        .limit(100);

      if (aaveError) throw aaveError;

      // Fetch token swaps
      const { data: swapsData, error: swapsError } = await supabase
        .from('token_swaps')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (swapsError) throw swapsError;

      // Get unique user IDs to fetch profiles
      const userIds = new Set<string>();
      (remittanceData || []).forEach((tx: RemittanceTransaction) => userIds.add(tx.user_id));
      (aaveData || []).forEach((tx: AaveTransaction) => userIds.add(tx.user_id));
      (swapsData || []).forEach((tx: TokenSwap) => userIds.add(tx.user_id));

      // Fetch profiles for all users
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, email, full_name, first_name, last_name')
        .in('id', Array.from(userIds));

      // Create a map of user_id to profile
      const profilesMap = new Map<string, Profile>();
      (profilesData || []).forEach((profile: Profile) => {
        profilesMap.set(profile.id, profile);
      });

      const getSenderName = (userId: string): string => {
        const profile = profilesMap.get(userId);
        if (!profile) return 'Unknown';
        if (profile.full_name) return profile.full_name;
        if (profile.first_name || profile.last_name) {
          return [profile.first_name, profile.last_name].filter(Boolean).join(' ');
        }
        return profile.email?.split('@')[0] || 'Unknown';
      };

      const getSenderEmail = (userId: string): string => {
        const profile = profilesMap.get(userId);
        return profile?.email || '';
      };

      // Transform remittance transactions
      const remittanceTransactions: UnifiedTransaction[] = (remittanceData || []).map((tx: RemittanceTransaction) => ({
        id: tx.id,
        user_id: tx.user_id,
        sender_name: getSenderName(tx.user_id),
        sender_email: getSenderEmail(tx.user_id),
        type: 'remittance' as const,
        amount: tx.amount_usdc,
        status: tx.status,
        created_at: tx.created_at,
        tx_hash: tx.tx_hash,
        details: `${tx.amount_usdc.toFixed(2)} USDC → ₱${tx.amount_php.toLocaleString()} (${tx.disbursement_method || 'N/A'})`,
      }));

      // Transform Aave transactions - map database types to our unified types
      const aaveTransactions: UnifiedTransaction[] = (aaveData || []).map((tx: AaveTransaction) => {
        const unifiedType: 'aave_deposit' | 'aave_withdrawal' = tx.type === 'deposit' ? 'aave_deposit' : 'aave_withdrawal';
        
        return {
          id: tx.id,
          user_id: tx.user_id,
          sender_name: getSenderName(tx.user_id),
          sender_email: getSenderEmail(tx.user_id),
          type: unifiedType,
          amount: tx.amount,
          status: tx.type,
          created_at: tx.created_at,
          tx_hash: tx.tx_hash,
          details: `${tx.amount < 0.01 ? tx.amount.toFixed(8) : tx.amount.toFixed(2)} USDC (Balance: ${tx.balance_after.toFixed(2)} aUSDC)`,
        };
      });

      // Transform token swaps
      const swapTransactions: UnifiedTransaction[] = (swapsData || []).map((tx: TokenSwap) => ({
        id: tx.id,
        user_id: tx.user_id,
        sender_name: getSenderName(tx.user_id),
        sender_email: getSenderEmail(tx.user_id),
        type: 'token_swap' as const,
        amount: tx.amount_in,
        status: 'completed',
        created_at: tx.created_at,
        tx_hash: tx.tx_hash,
        details: `${tx.amount_in.toFixed(2)} ${tx.from_token} → ${tx.amount_out.toFixed(2)} ${tx.to_token} @ ${tx.exchange_rate.toFixed(4)}`,
      }));

      // Combine and sort by date
      const allTransactions = [...remittanceTransactions, ...aaveTransactions, ...swapTransactions].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

      setTransactions(allTransactions);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredTransactions = useMemo(() => {
    return transactions.filter(tx => {
      const matchesSearch = tx.id.toLowerCase().includes(search.toLowerCase()) ||
        tx.tx_hash?.toLowerCase().includes(search.toLowerCase()) ||
        tx.status.toLowerCase().includes(search.toLowerCase()) ||
        tx.details.toLowerCase().includes(search.toLowerCase());
      
      const matchesSender = !senderFilter || 
        tx.sender_name.toLowerCase().includes(senderFilter.toLowerCase()) ||
        tx.sender_email.toLowerCase().includes(senderFilter.toLowerCase());
      
      const txTime = new Date(tx.created_at);
      const txDay = formatYMDInAppTz(txTime);
      const startDay = startDate ? formatYMDInAppTz(startDate) : null;
      const endDay = endDate ? formatYMDInAppTz(endDate) : null;

      const matchesStartDate = !startDay || txDay >= startDay;
      const matchesEndDate = !endDay || txDay <= endDay;
      const matchesStatus = statusFilter === 'all' || tx.status === statusFilter;
      const matchesType = typeFilter === 'all' || tx.type === typeFilter;
      
      return matchesSearch && matchesSender && matchesStartDate && matchesEndDate && matchesStatus && matchesType;
    });
  }, [transactions, search, senderFilter, startDate, endDate, statusFilter, typeFilter]);

  const { sortedItems, sortConfig, requestSort } = useTableSort(filteredTransactions, 'created_at');
  const pagination = usePagination(sortedItems, { pageSize: 10 });

  const handleExport = () => {
    const exportData = filteredTransactions.map(tx => ({
      ...tx,
      created_at: formatDateTimeInAdminTz(new Date(tx.created_at)),
      type: typeLabels[tx.type],
    }));
    
    exportToCSV(exportData, 'transactions', [
      { key: 'created_at', header: 'Date' },
      { key: 'sender_name', header: 'Sender' },
      { key: 'sender_email', header: 'Email' },
      { key: 'type', header: 'Type' },
      { key: 'amount', header: 'Amount (USDC)' },
      { key: 'status', header: 'Status' },
      { key: 'details', header: 'Details' },
      { key: 'tx_hash', header: 'TX Hash' },
      { key: 'id', header: 'Transaction ID' },
    ]);
  };

  const remittanceCount = transactions.filter(tx => tx.type === 'remittance').length;
  const aaveCount = transactions.filter(tx => tx.type.startsWith('aave_')).length;
  const swapCount = transactions.filter(tx => tx.type === 'token_swap').length;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5" />
            Transaction History
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={refreshTransactions} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} disabled={filteredTransactions.length === 0}>
              <Download className="h-4 w-4 mr-2" />
              Export CSV
            </Button>
          </div>
        </div>
        <div className="flex flex-col gap-4 mt-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by ID, tx hash, details..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <div className="relative w-full sm:w-[200px]">
              <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Filter by sender..."
                value={senderFilter}
                onChange={(e) => setSenderFilter(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Transaction type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="remittance">Remittance</SelectItem>
                <SelectItem value="aave_deposit">Aave Deposit</SelectItem>
                <SelectItem value="aave_withdrawal">Aave Withdrawal</SelectItem>
                <SelectItem value="token_swap">Token Swap</SelectItem>
              </SelectContent>
            </Select>
            <StatusFilter
              value={statusFilter}
              onChange={setStatusFilter}
              options={transactionStatusOptions}
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <DateRangeFilter
              startDate={startDate}
              endDate={endDate}
              onStartDateChange={setStartDate}
              onEndDateChange={setEndDate}
            />
            {(search || senderFilter || statusFilter !== 'all' || typeFilter !== 'all' || startDate || endDate) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('');
                  setSenderFilter('');
                  setStatusFilter('all');
                  setTypeFilter('all');
                  setStartDate(undefined);
                  setEndDate(undefined);
                }}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4 mr-1" />
                Clear filters
              </Button>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TimezoneTableHead preference={tzPreference} sortKey="created_at" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Date</TimezoneTableHead>
                  <SortableTableHead sortKey="sender_name" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Sender</SortableTableHead>
                  <SortableTableHead sortKey="type" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Type</SortableTableHead>
                  <SortableTableHead sortKey="amount" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Amount (USDC)</SortableTableHead>
                  <SortableTableHead sortKey="status" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Status</SortableTableHead>
                  <SortableTableHead sortKey="details" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>Details</SortableTableHead>
                  <SortableTableHead sortKey="tx_hash" currentSortKey={sortConfig.key as string} direction={sortConfig.direction} onSort={(key) => requestSort(key as keyof UnifiedTransaction)}>TX Hash</SortableTableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.paginatedItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No transactions found
                    </TableCell>
                  </TableRow>
                ) : (
                  pagination.paginatedItems.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell>{formatDateTimeInAdminTz(new Date(tx.created_at), tzPreference)}</TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium">{tx.sender_name}</span>
                          <span className="text-xs text-muted-foreground">{tx.sender_email}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={typeColors[tx.type] || 'bg-gray-500/10 text-gray-500'}>
                          {typeLabels[tx.type]}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-medium">{tx.amount < 0.01 ? `$${tx.amount.toFixed(8)}` : `$${tx.amount.toFixed(2)}`}</TableCell>
                      <TableCell>
                        <Badge className={statusColors[tx.status] || 'bg-gray-500/10 text-gray-500'}>
                          {tx.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{tx.details}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {tx.tx_hash ? `${tx.tx_hash.slice(0, 8)}...` : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
            <TablePagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.goToPage}
              hasNextPage={pagination.hasNextPage}
              hasPreviousPage={pagination.hasPreviousPage}
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
