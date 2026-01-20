import { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, ArrowRight, CheckCircle2, AlertCircle, Building2 } from 'lucide-react';
import { useCircleSettlement, CIRCLE_MINT_USDC_ADDRESS } from '@/hooks/useCircleSettlement';

interface CircleSettlementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  token: 'USDC' | 'EURC';
  unsettledAmount: number;
  threshold: number;
  onSettlementComplete?: () => void;
}

export function CircleSettlementDialog({
  open,
  onOpenChange,
  token,
  unsettledAmount,
  threshold,
  onSettlementComplete,
}: CircleSettlementDialogProps) {
  const {
    executeSettlement,
    completeSettlement,
    isSettling,
    isTransferring,
    isConfirming,
    isConfirmed,
    txHash,
    reset,
  } = useCircleSettlement();

  const [settlementId, setSettlementId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'processing' | 'confirming' | 'completed' | 'error'>('idle');

  // Handle settlement confirmation
  useEffect(() => {
    if (isConfirmed && txHash && settlementId) {
      completeSettlement(settlementId, txHash, token);
      setStatus('completed');
      onSettlementComplete?.();
    }
  }, [isConfirmed, txHash, settlementId, token, completeSettlement, onSettlementComplete]);

  // Update status based on transfer state
  useEffect(() => {
    if (isTransferring || isSettling) {
      setStatus('processing');
    } else if (isConfirming) {
      setStatus('confirming');
    }
  }, [isTransferring, isSettling, isConfirming]);

  const handleSettle = async () => {
    setError(null);
    setStatus('processing');
    
    const result = await executeSettlement(token);
    
    if (result.success && 'settlementId' in result && result.settlementId) {
      setSettlementId(result.settlementId);
    } else if (!result.success) {
      setError(result.error || 'Settlement failed');
      setStatus('error');
    }
  };

  const handleClose = () => {
    if (status === 'completed') {
      reset();
      setSettlementId(null);
      setStatus('idle');
    }
    onOpenChange(false);
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const isProcessing = status === 'processing' || status === 'confirming';

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-primary" />
            Circle Mint Settlement
          </DialogTitle>
          <DialogDescription>
            Your unsettled balance has reached the threshold. Please confirm the transfer to Circle Mint.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Settlement Details */}
          <div className="rounded-lg border bg-muted/50 p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Unsettled Amount</span>
              <span className="font-semibold text-lg">
                {unsettledAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })} {token}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Threshold</span>
              <Badge variant="secondary">
                ${threshold.toLocaleString()}
              </Badge>
            </div>
            <div className="border-t pt-3">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Recipient:</span>
                <code className="bg-background px-2 py-1 rounded text-xs">
                  {formatAddress(CIRCLE_MINT_USDC_ADDRESS)}
                </code>
                <Badge variant="outline" className="text-xs">Circle Mint</Badge>
              </div>
            </div>
          </div>

          {/* Status Display */}
          {status === 'processing' && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Please confirm the transaction in your wallet...</span>
            </div>
          )}

          {status === 'confirming' && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-yellow-50 dark:bg-yellow-950 text-yellow-700 dark:text-yellow-300">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-sm">Waiting for blockchain confirmation...</span>
            </div>
          )}

          {status === 'completed' && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300">
              <CheckCircle2 className="h-5 w-5" />
              <div className="flex-1">
                <span className="text-sm font-medium">Settlement Complete!</span>
                {txHash && (
                  <p className="text-xs mt-1 opacity-75">
                    TX: {formatAddress(txHash)}
                  </p>
                )}
              </div>
            </div>
          )}

          {status === 'error' && error && (
            <div className="flex items-center gap-3 p-3 rounded-lg bg-destructive/10 text-destructive">
              <AlertCircle className="h-5 w-5" />
              <span className="text-sm">{error}</span>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          {status === 'completed' ? (
            <Button onClick={handleClose} className="w-full sm:w-auto">
              Done
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={handleClose}
                disabled={isProcessing}
              >
                {status === 'error' ? 'Close' : 'Later'}
              </Button>
              <Button
                onClick={handleSettle}
                disabled={isProcessing}
                className="gap-2"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    Transfer to Circle
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
