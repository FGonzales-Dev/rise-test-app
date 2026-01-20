import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useAavePool } from "@/hooks/useAavePool";
import { useAUSDCBalance } from "@/hooks/useAUSDCBalance";
import { useUSDCBalance } from "@/hooks/useUSDCBalance";
import { useAUSDCTransactions } from "@/hooks/useAUSDCTransactions";
import { AUSDCTransactionHistory } from "@/components/AUSDCTransactionHistory";
import { useAccount } from "wagmi";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, TrendingUp, ArrowDownToLine, ArrowUpFromLine, RefreshCw, Info, Calculator, History } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface AaveStakeDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export const AaveStakeDialog = ({ open, onOpenChange, onSuccess }: AaveStakeDialogProps) => {
  const { address } = useAccount();
  const { balance: usdcBalance, refetch: refetchUsdc } = useUSDCBalance(address);
  const { balance: ausdcBalance, apy, refetch: refetchAusdc } = useAUSDCBalance(address);
  const {
    approveMax,
    supply,
    withdraw,
    withdrawAll,
    isApproving,
    isApproveConfirming,
    isApproveSuccess,
    isSupplying,
    isSupplyConfirming,
    isSupplySuccess,
    isWithdrawing,
    isWithdrawConfirming,
    isWithdrawSuccess,
    supplyHash,
    withdrawHash,
  } = useAavePool();

  const [depositAmount, setDepositAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [needsApproval, setNeedsApproval] = useState(true);
  const [projectionOpen, setProjectionOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [autoCompound, setAutoCompound] = useState(() => {
    const saved = localStorage.getItem("aave-auto-compound");
    return saved !== null ? saved === "true" : true; // Default to true
  });
  
  // Guards to prevent duplicate transaction recording
  const [depositRecorded, setDepositRecorded] = useState(false);
  const [withdrawalRecorded, setWithdrawalRecorded] = useState(false);
  
  const { addTransaction } = useAUSDCTransactions(address);

  // Calculate yield projections
  const projections = useMemo(() => {
    const principal = ausdcBalance;
    const rate = apy / 100;
    
    // Compound interest formula: A = P(1 + r/n)^(nt)
    // For continuous compounding (Aave rebases): A = P * e^(rt)
    const calculate = (years: number) => {
      if (autoCompound) {
        return principal * Math.exp(rate * years);
      }
      // Simple interest if not compounding
      return principal * (1 + rate * years);
    };

    return {
      oneMonth: calculate(1/12) - principal,
      threeMonths: calculate(3/12) - principal,
      sixMonths: calculate(6/12) - principal,
      oneYear: calculate(1) - principal,
      threeYears: calculate(3) - principal,
    };
  }, [ausdcBalance, apy, autoCompound]);

  // Save auto-compound preference
  useEffect(() => {
    localStorage.setItem("aave-auto-compound", String(autoCompound));
  }, [autoCompound]);

  const handleAutoCompoundToggle = (enabled: boolean) => {
    setAutoCompound(enabled);
    toast.success(enabled ? "Auto-compound enabled" : "Auto-compound disabled");
  };

  // Handle successful approval
  useEffect(() => {
    if (isApproveSuccess) {
      toast.success("Approval successful! You can now deposit.");
      setNeedsApproval(false);
    }
  }, [isApproveSuccess]);

  // Handle successful supply
  useEffect(() => {
    const recordDeposit = async () => {
      // Guard to prevent duplicate recording
      if (isSupplySuccess && address && depositAmount && !depositRecorded) {
        setDepositRecorded(true); // Set immediately to prevent race conditions
        toast.success("Deposit successful! Your USDC is now earning yield.");
        
        // Record transaction in database
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const amount = parseFloat(depositAmount);
          const newBalance = ausdcBalance + amount;
          addTransaction.mutate({
            user_id: user.id,
            wallet_address: address,
            type: 'deposit',
            amount,
            balance_after: newBalance,
            tx_hash: supplyHash ?? null,
          });
        }
        
        setDepositAmount("");
        refetchUsdc();
        refetchAusdc();
        onSuccess?.();
      }
    };
    recordDeposit();
  }, [isSupplySuccess, depositRecorded]);

  // Handle successful withdraw
  useEffect(() => {
    const recordWithdrawal = async () => {
      // Guard to prevent duplicate recording
      if (isWithdrawSuccess && address && withdrawAmount && !withdrawalRecorded) {
        setWithdrawalRecorded(true); // Set immediately to prevent race conditions
        toast.success("Withdrawal successful!");
        
        // Record transaction in database
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const amount = parseFloat(withdrawAmount);
          const newBalance = Math.max(0, ausdcBalance - amount);
          addTransaction.mutate({
            user_id: user.id,
            wallet_address: address,
            type: 'withdrawal',
            amount,
            balance_after: newBalance,
            tx_hash: withdrawHash ?? null,
          });
        }
        
        setWithdrawAmount("");
        refetchUsdc();
        refetchAusdc();
        onSuccess?.();
      }
    };
    recordWithdrawal();
  }, [isWithdrawSuccess, withdrawalRecorded]);

  const handleDeposit = async () => {
    if (!address || !depositAmount) return;
    
    const amount = parseFloat(depositAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (amount > usdcBalance) {
      toast.error("Insufficient USDC balance");
      return;
    }

    setDepositRecorded(false); // Reset flag before new deposit
    if (needsApproval) {
      await approveMax();
    } else {
      await supply(depositAmount, address);
    }
  };

  const handleWithdraw = async () => {
    if (!address || !withdrawAmount) return;
    
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid amount");
      return;
    }
    if (amount > ausdcBalance) {
      toast.error("Insufficient aUSDC balance");
      return;
    }

    setWithdrawalRecorded(false); // Reset flag before new withdrawal
    await withdraw(withdrawAmount, address);
  };

  const handleWithdrawAll = async () => {
    if (!address) return;
    setWithdrawalRecorded(false); // Reset flag before new withdrawal
    setWithdrawAmount(ausdcBalance.toString()); // Set amount for proper recording
    await withdrawAll(address);
  };

  const isLoading = isApproving || isApproveConfirming || isSupplying || isSupplyConfirming || isWithdrawing || isWithdrawConfirming;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Aave USDC Balance
          </DialogTitle>
        </DialogHeader>

        <div className="bg-muted/50 rounded-lg p-4 mb-4 space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Current APY</span>
            <span className="text-lg font-bold text-primary">{apy.toFixed(2)}%</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-sm text-muted-foreground">Your aUSDC</span>
            <span className="font-medium">${ausdcBalance.toFixed(2)}</span>
          </div>
          
          {/* Auto-Compound Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-border/50">
            <div className="flex items-center gap-2">
              <RefreshCw className={`w-4 h-4 ${autoCompound ? 'text-primary animate-spin' : 'text-muted-foreground'}`} style={{ animationDuration: '3s' }} />
              <Label htmlFor="auto-compound" className="text-sm font-medium cursor-pointer">
                Auto-Compound
              </Label>
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Info className="w-3.5 h-3.5 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-[250px]">
                    <p>When enabled, your earned interest is automatically reinvested to maximize yields. Aave's aUSDC rebases continuously.</p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </div>
            <Switch
              id="auto-compound"
              checked={autoCompound}
              onCheckedChange={handleAutoCompoundToggle}
            />
          </div>
        </div>

        {/* Yield Projection Calculator */}
        <Collapsible open={projectionOpen} onOpenChange={setProjectionOpen}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between mb-2 text-sm">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4" />
                Yield Projections
              </div>
              <span className="text-muted-foreground text-xs">
                {projectionOpen ? "Hide" : "Show"}
              </span>
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="bg-muted/30 rounded-lg p-3 mb-4 space-y-2">
              <div className="text-xs text-muted-foreground mb-2">
                Estimated earnings on ${ausdcBalance.toFixed(2)} at {apy.toFixed(2)}% APY
                {autoCompound && " (compounded)"}
              </div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex justify-between p-2 bg-background/50 rounded">
                  <span className="text-muted-foreground">1 Month</span>
                  <span className="font-medium text-primary">+${projections.oneMonth.toFixed(2)}</span>
                </div>
                <div className="flex justify-between p-2 bg-background/50 rounded">
                  <span className="text-muted-foreground">3 Months</span>
                  <span className="font-medium text-primary">+${projections.threeMonths.toFixed(2)}</span>
                </div>
                <div className="flex justify-between p-2 bg-background/50 rounded">
                  <span className="text-muted-foreground">6 Months</span>
                  <span className="font-medium text-primary">+${projections.sixMonths.toFixed(2)}</span>
                </div>
                <div className="flex justify-between p-2 bg-background/50 rounded">
                  <span className="text-muted-foreground">1 Year</span>
                  <span className="font-medium text-primary">+${projections.oneYear.toFixed(2)}</span>
                </div>
              </div>
              <div className="flex justify-between p-2 bg-primary/10 rounded border border-primary/20 mt-2">
                <span className="text-muted-foreground">3 Years</span>
                <span className="font-bold text-primary">+${projections.threeYears.toFixed(2)}</span>
              </div>
              <p className="text-[10px] text-muted-foreground/70 mt-2">
                * Projections assume constant APY. Actual yields may vary.
              </p>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Transaction History */}
        <Collapsible open={historyOpen} onOpenChange={setHistoryOpen}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between mb-2 text-sm">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4" />
                Transaction History
              </div>
              <span className="text-muted-foreground text-xs">
                {historyOpen ? "Hide" : "Show"}
              </span>
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mb-4">
              <AUSDCTransactionHistory walletAddress={address} />
            </div>
          </CollapsibleContent>
        </Collapsible>

        <Tabs defaultValue="deposit" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="deposit" className="flex items-center gap-1">
              <ArrowDownToLine className="w-4 h-4" />
              Deposit
            </TabsTrigger>
            <TabsTrigger value="withdraw" className="flex items-center gap-1">
              <ArrowUpFromLine className="w-4 h-4" />
              Withdraw
            </TabsTrigger>
          </TabsList>

          <TabsContent value="deposit" className="space-y-4 mt-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Amount</span>
                <span className="text-muted-foreground">
                  Balance: ${usdcBalance.toFixed(2)}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="0.00"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDepositAmount(usdcBalance.toString())}
                >
                  Max
                </Button>
              </div>
            </div>

            <Button
              className="w-full"
              onClick={handleDeposit}
              disabled={isLoading || !depositAmount}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isApproving || isApproveConfirming ? "Approving..." : "Depositing..."}
                </>
              ) : needsApproval ? (
                "Approve & Deposit"
              ) : (
                "Deposit USDC"
              )}
            </Button>
          </TabsContent>

          <TabsContent value="withdraw" className="space-y-4 mt-4">
            <div>
              <div className="flex justify-between text-sm mb-2">
                <span className="text-muted-foreground">Amount</span>
                <span className="text-muted-foreground">
                  Staked: ${ausdcBalance.toFixed(2)}
                </span>
              </div>
              <div className="flex gap-2">
                <Input
                  type="number"
                  placeholder="0.00"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setWithdrawAmount(ausdcBalance.toString())}
                >
                  Max
                </Button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                className="flex-1"
                onClick={handleWithdraw}
                disabled={isLoading || !withdrawAmount}
              >
                {isWithdrawing || isWithdrawConfirming ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Withdrawing...
                  </>
                ) : (
                  "Withdraw"
                )}
              </Button>
              <Button
                variant="outline"
                onClick={handleWithdrawAll}
                disabled={isLoading || ausdcBalance === 0}
              >
                Withdraw All
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};
