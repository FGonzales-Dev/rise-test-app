import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowUpRight, ArrowDownRight, Landmark, Sparkles, Receipt, Loader2, RefreshCw, ExternalLink, ChevronDown, History } from "lucide-react";
import { useRecentTransactions, RecentTransaction } from "@/hooks/useRecentTransactions";
import { useEffect, useRef, useCallback } from "react";
import { formatDateTimeInAppTz } from "@/lib/timezone";
import { useTimezone } from "@/contexts/TimezoneContext";

export const TransactionList = () => {
  const { preference: tzPreference } = useTimezone();
  const { 
    data, 
    isLoading, 
    fetchNextPage, 
    hasNextPage, 
    isFetchingNextPage,
    refetch,
    isFetching 
  } = useRecentTransactions();
  
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [isPulling, setIsPulling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showTransactions, setShowTransactions] = useState(() => {
    const saved = localStorage.getItem('showRecentTransactions');
    return saved === 'true';
  });
  const startYRef = useRef(0);
  const PULL_THRESHOLD = 80;

  const handleTransactionsToggle = (open: boolean) => {
    setShowTransactions(open);
    localStorage.setItem('showRecentTransactions', String(open));
  };

  // Pull-to-refresh handlers
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (containerRef.current?.scrollTop === 0) {
      startYRef.current = e.touches[0].clientY;
      setIsPulling(true);
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isPulling || isRefreshing) return;
    
    const currentY = e.touches[0].clientY;
    const diff = currentY - startYRef.current;
    
    if (diff > 0 && containerRef.current?.scrollTop === 0) {
      // Apply resistance to pull
      const resistance = 0.4;
      setPullDistance(Math.min(diff * resistance, PULL_THRESHOLD * 1.5));
    }
  }, [isPulling, isRefreshing]);

  const handleTouchEnd = useCallback(async () => {
    if (pullDistance >= PULL_THRESHOLD && !isRefreshing) {
      setIsRefreshing(true);
      await refetch();
      setIsRefreshing(false);
    }
    setPullDistance(0);
    setIsPulling(false);
  }, [pullDistance, isRefreshing, refetch]);

  // Infinite scroll observer
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const transactions = data?.pages.flatMap(page => page.transactions) ?? [];

  const getIcon = (type: RecentTransaction['type']) => {
    switch (type) {
      case 'send':
        return <ArrowUpRight className="w-5 h-5" />;
      case 'receive':
        return <ArrowDownRight className="w-5 h-5" />;
      case 'deposit':
        return <Landmark className="w-5 h-5" />;
      case 'withdrawal':
        return <Landmark className="w-5 h-5" />;
      case 'interest':
        return <Sparkles className="w-5 h-5" />;
      case 'bill_payment':
        return <Receipt className="w-5 h-5" />;
      default:
        return <ArrowUpRight className="w-5 h-5" />;
    }
  };

  const getTypeColor = (type: RecentTransaction['type']) => {
    switch (type) {
      case 'receive':
      case 'interest':
        return 'bg-green-500/10 text-green-500';
      case 'send':
      case 'withdrawal':
      case 'bill_payment':
        return 'bg-red-500/10 text-red-500';
      case 'deposit':
        return 'bg-primary/10 text-primary';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getAmountPrefix = (type: RecentTransaction['type']) => {
    switch (type) {
      case 'receive':
      case 'interest':
        return '+';
      case 'send':
      case 'withdrawal':
      case 'bill_payment':
        return '-';
      case 'deposit':
        return '';
      default:
        return '';
    }
  };

  const getCurrencySymbol = (currency: string) => {
    switch (currency) {
      case 'EURC':
      case 'aEURC':
        return '€';
      case 'USDC':
      case 'aUSDC':
      default:
        return '$';
    }
  };

  const getStatusBadge = (status?: string) => {
    if (!status) return null;
    const variants: Record<string, string> = {
      completed: 'bg-green-500/20 text-green-400 border-green-500/30',
      pending: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
      processing: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
      failed: 'bg-red-500/20 text-red-400 border-red-500/30',
    };
    return (
      <Badge variant="outline" className={`text-[10px] ${variants[status] || ''}`}>
        {status}
      </Badge>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
        <div className="flex items-center gap-2 text-muted-foreground">
          <History className="w-5 h-5" />
          <span className="text-xl font-semibold text-foreground">Recent Transactions</span>
          <Loader2 className="w-4 h-4 animate-spin ml-2" />
        </div>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
        <Collapsible open={showTransactions} onOpenChange={handleTransactionsToggle}>
          <CollapsibleTrigger asChild>
            <button className="w-full flex items-center justify-between text-muted-foreground hover:text-foreground transition-colors">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5" />
                <span className="text-xl font-semibold text-foreground">Recent Transactions</span>
                {!showTransactions && (
                  <span className="text-sm text-muted-foreground ml-2">No transactions</span>
                )}
              </div>
              <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${showTransactions ? 'rotate-180' : ''}`} />
            </button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Card className="p-8 text-center mt-4">
              <Receipt className="w-10 h-10 mx-auto mb-3 text-muted-foreground/50" />
              <p className="text-muted-foreground">No transactions yet</p>
              <p className="text-sm text-muted-foreground/70">Your activity will appear here</p>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300">
      <Collapsible open={showTransactions} onOpenChange={handleTransactionsToggle}>
        <CollapsibleTrigger asChild>
          <button className="w-full flex items-center justify-between text-muted-foreground hover:text-foreground transition-colors">
            <div className="flex items-center gap-2">
              <History className="w-5 h-5" />
              <span className="text-xl font-semibold text-foreground">Recent Transactions</span>
            </div>
            <div className="flex items-center gap-2">
              {(isFetching && !isFetchingNextPage) || isRefreshing ? (
                <RefreshCw className="w-4 h-4 animate-spin text-muted-foreground" />
              ) : null}
              <ChevronDown className={`w-5 h-5 transition-transform duration-200 ${showTransactions ? 'rotate-180' : ''}`} />
            </div>
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-4">
      <div 
        className="flex justify-center items-center overflow-hidden transition-all duration-200"
        style={{ height: pullDistance > 0 ? pullDistance : 0 }}
      >
        <div 
          className="flex items-center gap-2 text-muted-foreground"
          style={{ 
            opacity: Math.min(pullDistance / PULL_THRESHOLD, 1),
            transform: `rotate(${(pullDistance / PULL_THRESHOLD) * 360}deg)`
          }}
        >
          <RefreshCw className={`w-5 h-5 ${isRefreshing ? 'animate-spin' : ''}`} />
        </div>
        {pullDistance >= PULL_THRESHOLD && !isRefreshing && (
          <span className="text-xs text-muted-foreground ml-2">Release to refresh</span>
        )}
      </div>
      
      <div 
        ref={containerRef}
        className="space-y-2 touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {transactions.map((tx) => (
          <Card key={tx.id} className="p-4 shadow-card hover:shadow-glow transition-all duration-300 hover:scale-[1.02]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${getTypeColor(tx.type)}`}>
                  {getIcon(tx.type)}
                </div>
                
                <div>
                  <div className="font-medium flex items-center gap-2">
                    {tx.description}
                    {getStatusBadge(tx.status)}
                  </div>
                  <div className="text-[10px] sm:text-xs text-muted-foreground flex items-center gap-1 sm:gap-2 flex-wrap">
                    {formatDateTimeInAppTz(new Date(tx.date), tzPreference)}
                    {tx.txHash && (
                      <a 
                        href={`https://basescan.org/tx/${tx.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span className="text-xs">View</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="text-right">
                <div className={`text-lg font-semibold ${
                  ['receive', 'interest'].includes(tx.type) ? 'text-green-500' : 
                  ['send', 'withdrawal', 'bill_payment'].includes(tx.type) ? 'text-red-500' : 
                  'text-primary'
                }`}>
                  {getAmountPrefix(tx.type)}{getCurrencySymbol(tx.currency)}{tx.amount.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground">{tx.currency}</div>
              </div>
            </div>
          </Card>
        ))}

        {/* Infinite scroll trigger */}
        <div ref={loadMoreRef} className="py-4 flex justify-center">
          {isFetchingNextPage && (
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          )}
        </div>
        </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
};
