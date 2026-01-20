import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { AlertTriangle, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface TransactionLimitTrackerProps {
  recipientId?: string;
  className?: string;
}

interface LimitData {
  dailyTotal: number;
  monthlyTotal: number;
  tier: "tier_1" | "tier_2" | "tier_3";
  dailyLimit: number;
  monthlyLimit: number;
}

const TIER_LIMITS = {
  tier_1: { daily: 50000, monthly: 50000 },
  tier_2: { daily: 500000, monthly: 500000 },
  tier_3: { daily: 1000000, monthly: 1000000 },
};

export const TransactionLimitTracker = ({
  recipientId,
  className,
}: TransactionLimitTrackerProps) => {
  const [limitData, setLimitData] = useState<LimitData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLimits = async () => {
      if (!recipientId) {
        setLoading(false);
        return;
      }

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        // Get recipient KYC tier
        const { data: kycData } = await supabase
          .from("recipient_kyc")
          .select("tier, monthly_limit_php")
          .eq("recipient_id", recipientId)
          .single();

        const tier = (kycData?.tier as "tier_1" | "tier_2" | "tier_3") || "tier_1";

        // Get current usage
        const today = new Date().toISOString().split("T")[0];
        const monthYear = new Date().toISOString().slice(0, 7);

        const { data: usageData } = await supabase
          .from("user_transaction_limits")
          .select("daily_total_php, monthly_total_php")
          .eq("user_id", user.id)
          .eq("recipient_id", recipientId)
          .eq("date", today)
          .single();

        setLimitData({
          dailyTotal: usageData?.daily_total_php || 0,
          monthlyTotal: usageData?.monthly_total_php || 0,
          tier,
          dailyLimit: TIER_LIMITS[tier].daily,
          monthlyLimit: TIER_LIMITS[tier].monthly,
        });
      } catch (error) {
        console.error("Error fetching limits:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchLimits();
  }, [recipientId]);

  if (loading || !limitData) {
    return null;
  }

  const dailyPercentage = (limitData.dailyTotal / limitData.dailyLimit) * 100;
  const monthlyPercentage = (limitData.monthlyTotal / limitData.monthlyLimit) * 100;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-PH", {
      style: "currency",
      currency: "PHP",
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getTierLabel = (tier: string) => {
    switch (tier) {
      case "tier_1":
        return "Basic";
      case "tier_2":
        return "Standard";
      case "tier_3":
        return "Premium";
      default:
        return "Basic";
    }
  };

  return (
    <div className={cn("rounded-lg border border-border bg-card p-4 space-y-4", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-primary" />
          <span className="font-medium text-sm">Transaction Limits</span>
        </div>
        <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
          {getTierLabel(limitData.tier)}
        </span>
      </div>

      {/* Daily Limit */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">Daily</span>
          <span className={cn(dailyPercentage >= 80 ? "text-destructive" : "text-foreground")}>
            {formatCurrency(limitData.dailyTotal)} / {formatCurrency(limitData.dailyLimit)}
          </span>
        </div>
        <Progress
          value={Math.min(dailyPercentage, 100)}
          className={cn("h-1.5", dailyPercentage >= 80 && "[&>div]:bg-destructive")}
        />
        {dailyPercentage >= 80 && (
          <p className="text-xs text-destructive flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Approaching daily limit
          </p>
        )}
      </div>

      {/* Monthly Limit */}
      <div className="space-y-2">
        <div className="flex justify-between text-xs">
          <span className="text-muted-foreground">Monthly</span>
          <span className={cn(monthlyPercentage >= 80 ? "text-destructive" : "text-foreground")}>
            {formatCurrency(limitData.monthlyTotal)} / {formatCurrency(limitData.monthlyLimit)}
          </span>
        </div>
        <Progress
          value={Math.min(monthlyPercentage, 100)}
          className={cn("h-1.5", monthlyPercentage >= 80 && "[&>div]:bg-destructive")}
        />
        {monthlyPercentage >= 80 && (
          <p className="text-xs text-destructive flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" />
            Approaching monthly limit - upgrade KYC for higher limits
          </p>
        )}
      </div>
    </div>
  );
};
