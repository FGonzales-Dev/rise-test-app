import { useAUSDCTransactions } from '@/hooks/useAUSDCTransactions';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { ArrowDownLeft, ArrowUpRight, Sparkles, ExternalLink, Info, TrendingUp } from 'lucide-react';
import { formatDateTimeInAppTz } from '@/lib/timezone';
import { useTimezone } from '@/contexts/TimezoneContext';

interface AUSDCTransactionHistoryProps {
  walletAddress?: string;
}

export const AUSDCTransactionHistory = ({ walletAddress }: AUSDCTransactionHistoryProps) => {
  const { transactions, totalInterestEarned, isLoading } = useAUSDCTransactions(walletAddress);
  const { preference } = useTimezone();

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'deposit':
        return <ArrowDownLeft className="w-4 h-4 text-green-500" />;
      case 'withdrawal':
        return <ArrowUpRight className="w-4 h-4 text-red-500" />;
      case 'interest':
        return <Sparkles className="w-4 h-4 text-yellow-500" />;
      default:
        return null;
    }
  };

  const getTypeBadge = (type: string) => {
    const variants: Record<string, string> = {
      deposit: 'bg-green-500/20 text-green-400 border-green-500/30',
      withdrawal: 'bg-red-500/20 text-red-400 border-red-500/30',
      interest: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    };
    return variants[type] || '';
  };

  const formatAmount = (amount: number, type: string) => {
    const sign = type === 'withdrawal' ? '-' : '+';
    return `${sign}$${Math.abs(amount).toLocaleString('en-US', { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 6 
    })}`;
  };

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-white/5 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Sparkles className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No transactions yet</p>
        <p className="text-xs opacity-70">Your aUSDC activity will appear here</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Cumulative Interest Earned */}
      {totalInterestEarned > 0 && (
        <div className="flex items-center justify-between p-3 bg-gradient-to-r from-yellow-500/10 to-amber-500/10 rounded-lg border border-yellow-500/20">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-yellow-500/20 rounded-full">
              <TrendingUp className="w-4 h-4 text-yellow-500" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Interest Earned</p>
              <p className="font-mono font-semibold text-yellow-400">
                +${totalInterestEarned.toLocaleString('en-US', { 
                  minimumFractionDigits: 2, 
                  maximumFractionDigits: 6 
                })}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400 border-yellow-500/30">
            <Sparkles className="w-3 h-3 mr-1" />
            Yield
          </Badge>
        </div>
      )}

      <div className="flex items-center justify-end">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="text-xs text-muted-foreground flex items-center gap-1 cursor-help">
                <Info className="h-3 w-3" />
                Interest shown every 6 hours
              </span>
            </TooltipTrigger>
            <TooltipContent>
              <p>Interest entries are sampled every 6 hours for readability</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <ScrollArea className="h-[300px] pr-4">
        <div className="space-y-3">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="flex items-start justify-between gap-3 p-3 bg-white/5 rounded-lg border border-white/10 hover:bg-white/10 transition-colors"
          >
            <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-shrink">
              <div className="p-1.5 sm:p-2 bg-white/10 rounded-full flex-shrink-0">
                {getTypeIcon(tx.type)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={`${getTypeBadge(tx.type)} text-xs`}>
                    {tx.type.charAt(0).toUpperCase() + tx.type.slice(1)}
                  </Badge>
                  {tx.tx_hash && (
                    <a
                      href={`https://basescan.org/tx/${tx.tx_hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-glow hover:underline flex-shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
                <p className="text-[10px] sm:text-xs text-muted-foreground mt-1 truncate">
                  {formatDateTimeInAppTz(new Date(tx.created_at), preference)}
                </p>
              </div>
            </div>
            <div className="text-right flex-shrink-0">
              <p className={`font-mono text-sm sm:text-base font-medium ${
                tx.type === 'withdrawal' ? 'text-red-400' : 'text-green-400'
              }`}>
                {formatAmount(tx.amount, tx.type)}
              </p>
              <p className="text-[10px] sm:text-xs text-muted-foreground font-mono whitespace-nowrap">
                Balance: ${tx.balance_after.toLocaleString('en-US', { 
                  minimumFractionDigits: 2, 
                  maximumFractionDigits: 6 
                })}
              </p>
            </div>
          </div>
        ))}
        </div>
      </ScrollArea>
    </div>
  );
};
