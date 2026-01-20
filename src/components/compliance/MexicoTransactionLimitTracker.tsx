import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { getKYCTierInfo, type RemittanceCountry } from "@/lib/compliance/unifiedComplianceEngine";
import { CheckCircle2, AlertCircle, ArrowRight } from "lucide-react";

interface MexicoTransactionLimitTrackerProps {
  level: string;
  monthlyUsed: number;
  monthlyLimit: number;
  country?: RemittanceCountry;
}

export const MexicoTransactionLimitTracker = ({
  level,
  monthlyUsed,
  monthlyLimit,
  country = "MX",
}: MexicoTransactionLimitTrackerProps) => {
  const tierInfo = getKYCTierInfo(country, level);
  const percentUsed = monthlyLimit === Infinity ? 0 : (monthlyUsed / monthlyLimit) * 100;
  const remaining = monthlyLimit === Infinity ? Infinity : monthlyLimit - monthlyUsed;

  const isNearLimit = percentUsed >= 80;
  const isAtLimit = percentUsed >= 100;

  const formatCurrency = (amount: number) => {
    if (amount === Infinity) return "No limit";
    return new Intl.NumberFormat("es-MX", {
      style: "currency",
      currency: tierInfo.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium">
            {country === "MX" ? "Mexico" : "Philippines"} Monthly Limit
          </CardTitle>
          <Badge variant={isAtLimit ? "destructive" : isNearLimit ? "secondary" : "outline"}>
            {tierInfo.displayName}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Used this month</span>
            <span className="font-medium">{formatCurrency(monthlyUsed)}</span>
          </div>
          {monthlyLimit !== Infinity && (
            <Progress 
              value={Math.min(percentUsed, 100)} 
              className={isAtLimit ? "[&>div]:bg-destructive" : isNearLimit ? "[&>div]:bg-yellow-500" : ""}
            />
          )}
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Remaining</span>
            <span className={isNearLimit ? "text-yellow-600 font-medium" : ""}>
              {formatCurrency(remaining)}
            </span>
          </div>
        </div>

        {isNearLimit && !isAtLimit && (
          <div className="flex items-center gap-2 text-sm text-yellow-600 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Approaching limit. Consider upgrading to {level === "level_1" ? "Level 2" : "Level 3"}.</span>
          </div>
        )}

        {isAtLimit && (
          <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-2 rounded">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Monthly limit reached. Upgrade KYC to continue sending.</span>
          </div>
        )}

        {/* Requirements for next level */}
        {level !== "level_3" && (
          <div className="border-t pt-3 mt-3">
            <div className="flex items-center gap-1 text-sm text-muted-foreground mb-2">
              <span>Upgrade to {level === "level_1" ? "Level 2" : "Level 3"}</span>
              <ArrowRight className="h-3 w-3" />
            </div>
            <ul className="text-xs text-muted-foreground space-y-1">
              {getKYCTierInfo(country, level === "level_1" ? "level_2" : "level_3").requirements.map((req, i) => (
                <li key={i} className="flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-muted-foreground" />
                  {req}
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
