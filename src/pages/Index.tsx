import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowUpRight, ArrowDownRight, ArrowLeftRight, Shield, Key, Lock, Settings, Clock } from "lucide-react";
import riseLogo from "@/assets/rise-logo.png";
import { getTimezoneLabel } from "@/lib/timezone";
import { useTimezone } from "@/contexts/TimezoneContext";
import { useAccount } from 'wagmi';
import { supabase } from "@/integrations/supabase/client";
import { Session } from "@supabase/supabase-js";
import { WalletCard } from "@/components/WalletCard";
import { TransactionList } from "@/components/TransactionList";
import { CashOutDialog } from "@/components/CashOutDialog";
import { CashInDialog } from "@/components/CashInDialog";
import { SwapDialog } from "@/components/SwapDialog";
import { AdCarousel } from "@/components/AdCarousel";

import { AccountMenu } from "@/components/AccountMenu";
import { Button } from "@/components/ui/button";
import { useUSDCBalance } from "@/hooks/useUSDCBalance";
import { useEURCBalance } from "@/hooks/useEURCBalance";
import { useAdminRole } from "@/hooks/useAdminRole";
import { useWalletReconnect } from "@/hooks/useWalletReconnect";

const Index = () => {
  const { address } = useAccount();
  const { balance, refetch: refetchUsdc } = useUSDCBalance(address);
  const { balance: eurcBalance, refetch: refetchEurc } = useEURCBalance(address);
  const [cashOutOpen, setCashOutOpen] = useState(false);
  const [cashInOpen, setCashInOpen] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const navigate = useNavigate();
  const { isAdmin } = useAdminRole();
  const { preference: tzPreference } = useTimezone();
  
  // Auto-reconnect to last used wallet on login
  const { storedWalletAddress, isReconnecting, clearWalletAddress } = useWalletReconnect();

  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session) {
        navigate("/auth");
      } else {
        setSession(session);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  // Show loading state while checking authentication
  if (!session) {
    return null;
  }


  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              <img src={riseLogo} alt="RISE" className="h-10 w-auto" />
            </div>
            <div className="flex items-center gap-3">
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  asChild
                >
                  <Link to="/admin" className="flex items-center gap-2">
                    <Settings className="w-4 h-4" />
                    Admin
                  </Link>
                </Button>
              )}
              <AccountMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto space-y-8">
          {/* Wallet Card */}
          <WalletCard 
            balance={balance} 
            eurcBalance={eurcBalance} 
            storedWalletAddress={storedWalletAddress} 
            isReconnecting={isReconnecting} 
            onClearWallet={clearWalletAddress}
            onSwapClick={() => setSwapOpen(true)}
            onBalanceChange={() => {
              refetchUsdc();
              refetchEurc();
            }}
          />

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              size="lg"
              variant="outline"
              className="h-14 gap-2"
              onClick={() => setCashInOpen(true)}
            >
              <ArrowDownRight className="w-5 h-5" />
              Receive
            </Button>
            <Button
              size="lg"
              className="h-14 gap-2 bg-gradient-primary hover:opacity-90 transition-opacity"
              onClick={() => setCashOutOpen(true)}
            >
              <ArrowUpRight className="w-5 h-5" />
              Send
            </Button>
          </div>

          {/* Ad Carousel */}
          <AdCarousel />

          {/* Transaction History */}
          <TransactionList />

          {/* Self-Custody Info */}
          <div className="rounded-xl border border-border bg-card/50 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Shield className="w-5 h-5 text-primary" />
              <h3 className="font-semibold text-foreground">Self-Custodial Wallet</h3>
            </div>
            <p className="text-sm text-muted-foreground mb-4">
              RISE on BASE is a self-custodial application. You maintain full control of your funds at all times.
            </p>
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <Key className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Your keys, your crypto.</span> We never have access to your private keys or seed phrase.
                </p>
              </div>
              <div className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">Direct blockchain transactions.</span> All transfers are signed by your wallet and executed on-chain.
                </p>
              </div>
            </div>
          </div>

          {/* Timezone Indicator */}
          <div className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground py-2">
            <Clock className="w-3 h-3" />
            <span>All times displayed in {getTimezoneLabel(tzPreference)}</span>
          </div>
        </div>
      </main>

      {/* Cash In Dialog */}
      <CashInDialog
        open={cashInOpen}
        onOpenChange={setCashInOpen}
        walletAddress={address}
      />

      {/* Cash Out Dialog */}
      <CashOutDialog
        open={cashOutOpen}
        onOpenChange={setCashOutOpen}
        usdcBalance={balance}
        eurcBalance={eurcBalance}
      />

      {/* Swap Dialog */}
      <SwapDialog
        open={swapOpen}
        onOpenChange={setSwapOpen}
        onSuccess={() => {
          refetchUsdc();
          refetchEurc();
        }}
      />

    </div>
  );
};

export default Index;
