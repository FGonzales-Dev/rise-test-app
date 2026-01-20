import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { DollarSign, Euro, TrendingUp, Landmark, Unplug, Wallet, ChevronDown, ArrowLeftRight } from "lucide-react";
import { useAccount, useEnsName, useDisconnect } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAUSDCBalance } from "@/hooks/useAUSDCBalance";
import { useAEURCBalance } from "@/hooks/useAEURCBalance";
import { useInterestTracking } from "@/hooks/useInterestTracking";
import { useAEURCInterestTracking } from "@/hooks/useAEURCInterestTracking";
import { AaveStakeDialog } from "@/components/AaveStakeDialog";
import { AaveStakeEURCDialog } from "@/components/AaveStakeEURCDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface WalletCardProps {
  balance: number;
  eurcBalance: number;
  storedWalletAddress?: string | null;
  isReconnecting?: boolean;
  onClearWallet?: () => Promise<void>;
  onSwapClick?: () => void;
  onBalanceChange?: () => void;
}

export const WalletCard = ({ balance, eurcBalance, storedWalletAddress, isReconnecting, onClearWallet, onSwapClick, onBalanceChange }: WalletCardProps) => {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();

  const handleDisconnect = async () => {
    disconnect();
    if (onClearWallet) {
      await onClearWallet();
    }
  };
  
  // Use connected address, or fall back to stored address while reconnecting
  const effectiveAddress = address || (storedWalletAddress as `0x${string}` | undefined);
  
  // Resolve ENS for effective address (works even before reconnection completes)
  const { data: ensName } = useEnsName({
    address: effectiveAddress,
    chainId: 1,
  });
  const { balance: ausdcBalance, balanceRaw: ausdcBalanceRaw, apy: aaveApy, isLoading: aaveLoading } = useAUSDCBalance(address);
  const { balance: aeurcBalance, balanceRaw: aeurcBalanceRaw, apy: eurcApy } = useAEURCBalance(address);
  const [stakeDialogOpen, setStakeDialogOpen] = useState(false);
  const [eurcStakeDialogOpen, setEurcStakeDialogOpen] = useState(false);
  const [showSwap, setShowSwap] = useState(() => {
    const saved = localStorage.getItem('showSwapSection');
    return saved === 'true';
  });
  const [showStaking, setShowStaking] = useState(() => {
    const saved = localStorage.getItem('showAaveStaking');
    return saved === 'true';
  });

  const handleSwapToggle = (open: boolean) => {
    setShowSwap(open);
    localStorage.setItem('showSwapSection', String(open));
  };

  const handleStakingToggle = (open: boolean) => {
    setShowStaking(open);
    localStorage.setItem('showAaveStaking', String(open));
  };
  
  // Enable automatic interest tracking
  useInterestTracking();
  useAEURCInterestTracking();

  // Format balance with full precision (up to 18 decimal places, trimming trailing zeros)
  const formatFullPrecision = (rawValue: string, symbol: string = '$') => {
    const [whole, decimal] = rawValue.split('.');
    if (!decimal) return `${symbol}${parseInt(whole).toLocaleString()}`;
    const trimmedDecimal = decimal.replace(/0+$/, '');
    if (!trimmedDecimal) return `${symbol}${parseInt(whole).toLocaleString()}`;
    return `${symbol}${parseInt(whole).toLocaleString()}.${trimmedDecimal}`;
  };

  const displayAddress = effectiveAddress 
    ? `${effectiveAddress.slice(0, 6)}...${effectiveAddress.slice(-4)}`
    : '';

  // Display ENS name if available, otherwise show truncated address
  const displayName = ensName || displayAddress;

  // Total balance including aave
  const totalUsdValue = balance + ausdcBalance;

  return (
    <>
      <Card className="px-5 py-3 sm:px-6 sm:py-5 md:px-8 md:py-6 bg-gradient-card shadow-glow border-0 animate-in fade-in duration-700">
        <div className="space-y-2 sm:space-y-3">
          <div className="space-y-2 sm:space-y-3">
            {/* USDC Balance */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-white/70 text-xs">
                <DollarSign className="w-3 h-3" />
                <span>USDC</span>
              </div>
              {isReconnecting ? (
                <Skeleton className="h-8 sm:h-10 w-48 bg-white/10" />
              ) : (
                <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight">
                  ${balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              )}
            </div>

            {/* EURC Balance */}
            <div className="space-y-1 pt-2 sm:pt-3 border-t border-white/10">
              <div className="flex items-center gap-2 text-white/70 text-xs">
                <Euro className="w-3 h-3" />
                <span>EURC</span>
              </div>
              {isReconnecting ? (
                <Skeleton className="h-8 sm:h-10 w-40 bg-white/10" />
              ) : (
                <div className="text-2xl sm:text-3xl md:text-4xl font-bold text-white tracking-tight">
                  €{eurcBalance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
              )}
            </div>

            {/* Collapsible Swap Section */}
            <Collapsible open={showSwap} onOpenChange={handleSwapToggle}>
              <CollapsibleTrigger asChild>
                <button className="w-full pt-2 sm:pt-3 border-t border-white/10 flex items-center justify-between text-white/70 hover:text-white/90 transition-colors">
                  <div className="flex items-center gap-2 text-xs">
                    <ArrowLeftRight className="w-3 h-3" />
                    <span>Swap</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showSwap ? 'rotate-180' : ''}`} />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-3">
                <button
                  onClick={onSwapClick}
                  className="w-full flex items-center justify-between py-2.5 px-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors group"
                >
                  <div className="flex items-center gap-2">
                    <ArrowLeftRight className="w-4 h-4 text-primary" />
                    <span className="text-sm font-medium text-white">USDC ↔ EURC</span>
                  </div>
                  <span className="text-xs text-white/60 group-hover:text-white/80 transition-colors">
                    Tap to swap
                  </span>
                </button>
              </CollapsibleContent>
            </Collapsible>

            {/* Collapsible Staking Section */}
            <Collapsible open={showStaking} onOpenChange={handleStakingToggle}>
              <CollapsibleTrigger asChild>
                <button className="w-full pt-2 sm:pt-3 border-t border-white/10 flex items-center justify-between text-white/70 hover:text-white/90 transition-colors">
                  <div className="flex items-center gap-2 text-xs">
                    <Landmark className="w-3 h-3" />
                    <span>Placements</span>
                    {!showStaking && (ausdcBalance > 0 || aeurcBalance > 0) && (
                      <span className="text-primary-glow ml-1">
                        ${ausdcBalance.toFixed(2)} · €{aeurcBalance.toFixed(2)}
                      </span>
                    )}
                  </div>
                  <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${showStaking ? 'rotate-180' : ''}`} />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-3 pt-3">
                {/* Aave aUSDC Balance */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white/70 text-xs">
                      <DollarSign className="w-3 h-3" />
                      <span>aUSDC Balance</span>
                    </div>
                    <div className="flex items-center gap-1 text-primary-glow text-xs">
                      <TrendingUp className="w-3 h-3" />
                      <span>{aaveApy.toFixed(2)}% APY</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    {isReconnecting ? (
                      <Skeleton className="h-8 w-32 bg-white/10" />
                    ) : (
                      <div className="text-2xl font-bold text-white tracking-tight font-mono break-all">
                        {formatFullPrecision(ausdcBalanceRaw)}
                      </div>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-xs border-primary/30 text-primary hover:bg-primary/10"
                      onClick={() => setStakeDialogOpen(true)}
                    >
                      Manage
                    </Button>
                  </div>
                </div>

                {/* Aave aEURC Balance */}
                <div className="space-y-2 pt-3 border-t border-white/10">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white/70 text-xs">
                      <Euro className="w-3 h-3" />
                      <span>aEURC Balance</span>
                    </div>
                    <div className="flex items-center gap-1 text-primary-glow text-xs">
                      <TrendingUp className="w-3 h-3" />
                      <span>{eurcApy.toFixed(2)}% APY</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    {isReconnecting ? (
                      <Skeleton className="h-8 w-32 bg-white/10" />
                    ) : (
                      <div className="text-2xl font-bold text-white tracking-tight font-mono break-all">
                        {formatFullPrecision(aeurcBalanceRaw, '€')}
                      </div>
                    )}
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="text-xs border-primary/30 text-primary hover:bg-primary/10"
                      onClick={() => setEurcStakeDialogOpen(true)}
                    >
                      Manage
                    </Button>
                  </div>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </div>

          <div className="pt-2 sm:pt-3 border-t border-white/10 flex justify-between items-center text-sm">
            <div>
              <div className="text-white/60">Network</div>
              <div className="text-white font-medium">BASE</div>
            </div>
            <ConnectButton.Custom>
              {({ account, chain, openConnectModal, mounted }) => {
                const connected = mounted && account && chain;
                const showReconnecting = isReconnecting && !connected && storedWalletAddress;

                return (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        className="text-white hover:bg-white/10 gap-2"
                      >
                        <Wallet className={`w-4 h-4 ${showReconnecting ? 'animate-pulse' : ''}`} />
                        {connected ? "Wallet" : showReconnecting ? (
                          <span className="animate-pulse">Reconnecting...</span>
                        ) : "No Wallet Connected"}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" className="w-48 bg-card border-border">
                      {connected ? (
                        <DropdownMenuItem
                          onClick={handleDisconnect}
                          className="text-destructive focus:text-destructive cursor-pointer"
                        >
                          <Unplug className="mr-2 h-4 w-4" />
                          Disconnect Wallet
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={openConnectModal}
                          className="cursor-pointer"
                        >
                          <Wallet className="mr-2 h-4 w-4" />
                          Connect Wallet
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              }}
            </ConnectButton.Custom>
          </div>
        </div>
      </Card>

      <AaveStakeDialog open={stakeDialogOpen} onOpenChange={setStakeDialogOpen} onSuccess={onBalanceChange} />
      <AaveStakeEURCDialog open={eurcStakeDialogOpen} onOpenChange={setEurcStakeDialogOpen} onSuccess={onBalanceChange} />
    </>
  );
};
