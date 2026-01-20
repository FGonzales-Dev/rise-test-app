import { useState, useEffect, useCallback } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ArrowDownUp, Loader2, CheckCircle2, ExternalLink, AlertCircle, RefreshCw } from 'lucide-react';
import { useTokenSwap, SwapQuote } from '@/hooks/useTokenSwap';
import { useUSDCBalance } from '@/hooks/useUSDCBalance';
import { useEURCBalance } from '@/hooks/useEURCBalance';
import { useAccount } from 'wagmi';
import { toast } from 'sonner';

interface SwapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function SwapDialog({ open, onOpenChange, onSuccess }: SwapDialogProps) {
  const { address } = useAccount();
  const { balance: usdcBalance, refetch: refetchUsdc } = useUSDCBalance(address);
  const { balance: eurcBalance, refetch: refetchEurc } = useEURCBalance(address);
  
  const [fromToken, setFromToken] = useState<'USDC' | 'EURC'>('USDC');
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);

  const {
    swap,
    getQuote,
    step,
    error,
    txHash,
    lastSwapDetails,
    reset,
    isLoading,
    isSuccess,
    isError,
  } = useTokenSwap();

  const toToken = fromToken === 'USDC' ? 'EURC' : 'USDC';
  const fromBalance = fromToken === 'USDC' ? usdcBalance : eurcBalance;
  const fromSymbol = fromToken === 'USDC' ? '$' : '€';
  const toSymbol = toToken === 'USDC' ? '$' : '€';

  // Debounced quote fetching
  useEffect(() => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      setQuote(null);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoadingQuote(true);
      const newQuote = await getQuote(fromToken, numAmount);
      setQuote(newQuote);
      setIsLoadingQuote(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [amount, fromToken, getQuote]);

  // Handle swap direction toggle
  const toggleDirection = useCallback(() => {
    setFromToken(prev => prev === 'USDC' ? 'EURC' : 'USDC');
    setAmount('');
    setQuote(null);
  }, []);

  // Handle max button
  const handleMax = useCallback(() => {
    if (fromBalance) {
      // Leave a small buffer for gas
      const maxAmount = Math.max(0, fromBalance - 0.01);
      setAmount(maxAmount.toFixed(2));
    }
  }, [fromBalance]);

  // Handle swap execution
  const handleSwap = useCallback(async () => {
    const numAmount = parseFloat(amount);
    if (!numAmount || numAmount <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }

    if (numAmount > (fromBalance || 0)) {
      toast.error(`Insufficient ${fromToken} balance`);
      return;
    }

    const success = await swap(fromToken, numAmount, 0.5, quote);

    if (success) {
      toast.success(`Swapped ${numAmount} ${fromToken} successfully!`);
      refetchUsdc();
      refetchEurc();
      onSuccess?.();
    }
  }, [amount, fromBalance, fromToken, quote, swap, refetchUsdc, refetchEurc, onSuccess]);

  // Handle dialog close
  const handleClose = useCallback((newOpen: boolean) => {
    if (!isLoading) {
      if (!newOpen) {
        reset();
        setAmount('');
        setQuote(null);
      }
      onOpenChange(newOpen);
    }
  }, [isLoading, reset, onOpenChange]);

  // Handle new swap after success
  const handleNewSwap = useCallback(() => {
    reset();
    setAmount('');
    setQuote(null);
  }, [reset]);

  const getButtonText = () => {
    switch (step) {
      case 'approving':
        return 'Approving...';
      case 'swapping':
        return 'Swapping...';
      case 'confirming':
        return 'Confirming...';
      default:
        return `Swap ${fromToken} → ${toToken}`;
    }
  };

  const numAmount = parseFloat(amount) || 0;
  const hasInsufficientBalance = numAmount > (fromBalance || 0);
  const isSaneRate = !!quote && quote.exchangeRate > 0.5 && quote.exchangeRate < 2;
  const displayRate = quote ? (isSaneRate ? quote.exchangeRate : (fromToken === 'USDC' ? 0.92 : 1.08)) : null;
  const displayAmountOut = quote ? (isSaneRate ? quote.amountOut : numAmount * (displayRate ?? 0)) : null;
  const canSwap = numAmount > 0 && !hasInsufficientBalance && quote && !isLoading;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ArrowDownUp className="h-5 w-5" />
            Swap Tokens
          </DialogTitle>
        </DialogHeader>

        {isSuccess && lastSwapDetails ? (
          // Success state
          <div className="flex flex-col items-center py-6 space-y-4">
            <div className="rounded-full bg-green-500/10 p-3">
              <CheckCircle2 className="h-10 w-10 text-green-500" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="font-semibold text-lg">Swap Successful!</h3>
              <p className="text-sm text-muted-foreground">
                {lastSwapDetails.amountIn.toFixed(2)} {lastSwapDetails.fromToken} → {lastSwapDetails.amountOut.toFixed(2)} {lastSwapDetails.toToken}
              </p>
            </div>
            {txHash && (
              <a
                href={`https://basescan.org/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-sm text-primary hover:underline"
              >
                View on BaseScan
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
            <div className="flex gap-2 w-full pt-2">
              <Button variant="outline" className="flex-1" onClick={() => handleClose(false)}>
                Close
              </Button>
              <Button className="flex-1" onClick={handleNewSwap}>
                New Swap
              </Button>
            </div>
          </div>
        ) : (
          // Swap form
          <div className="space-y-4 py-2">
            {/* From Token */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <Label>From</Label>
                <span className="text-xs text-muted-foreground">
                  Balance: {fromSymbol}{fromBalance?.toFixed(2) || '0.00'}
                </span>
              </div>
              <div className="flex gap-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted min-w-[100px]">
                  <span className="font-semibold">{fromToken}</span>
                </div>
                <div className="relative flex-1">
                  <Input
                    type="number"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="pr-16"
                    disabled={isLoading}
                  />
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-7 text-xs text-primary hover:text-primary"
                    onClick={handleMax}
                    disabled={isLoading}
                  >
                    MAX
                  </Button>
                </div>
              </div>
              {hasInsufficientBalance && (
                <p className="text-xs text-destructive flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  Insufficient {fromToken} balance
                </p>
              )}
            </div>

            {/* Swap Direction Button */}
            <div className="flex justify-center">
              <Button
                size="icon"
                variant="outline"
                className="rounded-full h-10 w-10"
                onClick={toggleDirection}
                disabled={isLoading}
              >
                <ArrowDownUp className="h-4 w-4" />
              </Button>
            </div>

            {/* To Token */}
            <div className="space-y-2">
              <Label>To (estimated)</Label>
              <div className="flex gap-2">
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted min-w-[100px]">
                  <span className="font-semibold">{toToken}</span>
                </div>
                <div className="relative flex-1">
                  <Input
                    type="text"
                    placeholder="0.00"
                    value={quote ? quote.amountOut.toFixed(2) : ''}
                    className="bg-muted"
                    disabled
                  />
                  {isLoadingQuote && (
                    <RefreshCw className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </div>
              </div>
            </div>

            {/* Rate Info */}
            {quote && (
              <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Rate</span>
                  <span>1 {fromToken} = {quote.exchangeRate.toFixed(4)} {toToken}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Source</span>
                  <span>Aerodrome DEX</span>
                </div>
                {quote.priceImpact > 0.5 && (
                  <div className="flex justify-between text-sm text-amber-500">
                    <span>Price Impact</span>
                    <span>{quote.priceImpact.toFixed(2)}%</span>
                  </div>
                )}
              </div>
            )}

            {/* Error Display */}
            {isError && error && (
              <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3">
                <p className="text-sm text-destructive flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 flex-shrink-0" />
                  {error}
                </p>
              </div>
            )}

            {/* Swap Button */}
            <Button
              className="w-full h-12 text-base"
              onClick={handleSwap}
              disabled={!canSwap}
            >
              {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {getButtonText()}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
