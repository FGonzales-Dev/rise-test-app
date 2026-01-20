import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle,
  Clock,
  AlertCircle,
  Building2,
  Wallet,
  Loader2,
  RefreshCw,
  Banknote,
  Shield,
  FileCheck,
  Smartphone,
  CreditCard,
  Receipt,
  Zap,
  Store,
} from "lucide-react";
import { formatDateTimeInAdminTz } from "@/lib/timezone";
import { useTimezone } from "@/contexts/TimezoneContext";

interface DisbursementStatus {
  id: string;
  transaction_id: string;
  status: string;
  rail: string;
  bank_reference: string | null;
  status_message: string | null;
  created_at: string;
  updated_at: string;
}

// Transaction type configuration
const TRANSACTION_TYPES = {
  // Philippines
  instapay: {
    label: "InstaPay",
    country: "PH",
    icon: Zap,
    color: "text-blue-600",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/20",
    flag: "🇵🇭",
  },
  gcash: {
    label: "GCash",
    country: "PH",
    icon: Smartphone,
    color: "text-blue-500",
    bgColor: "bg-blue-500/10",
    borderColor: "border-blue-500/20",
    flag: "🇵🇭",
  },
  wallet_transfer: {
    label: "Wallet Transfer",
    country: "PH",
    icon: Wallet,
    color: "text-purple-600",
    bgColor: "bg-purple-500/10",
    borderColor: "border-purple-500/20",
    flag: "🇵🇭",
  },
  mobile_load: {
    label: "Mobile Load",
    country: "PH",
    icon: Smartphone,
    color: "text-green-600",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/20",
    flag: "🇵🇭",
  },
  pay_bills: {
    label: "Pay Bills",
    country: "PH",
    icon: Receipt,
    color: "text-orange-600",
    bgColor: "bg-orange-500/10",
    borderColor: "border-orange-500/20",
    flag: "🇵🇭",
  },
  // Mexico
  spei: {
    label: "SPEI",
    country: "MX",
    icon: Building2,
    color: "text-green-600",
    bgColor: "bg-green-500/10",
    borderColor: "border-green-500/20",
    flag: "🇲🇽",
  },
  oxxo: {
    label: "OXXO",
    country: "MX",
    icon: Store,
    color: "text-red-600",
    bgColor: "bg-red-500/10",
    borderColor: "border-red-500/20",
    flag: "🇲🇽",
  },
  recarga: {
    label: "Recarga",
    country: "MX",
    icon: Smartphone,
    color: "text-cyan-600",
    bgColor: "bg-cyan-500/10",
    borderColor: "border-cyan-500/20",
    flag: "🇲🇽",
  },
  pagar_facturas: {
    label: "Pagar Facturas",
    country: "MX",
    icon: CreditCard,
    color: "text-amber-600",
    bgColor: "bg-amber-500/10",
    borderColor: "border-amber-500/20",
    flag: "🇲🇽",
  },
} as const;

type TransactionType = keyof typeof TRANSACTION_TYPES;

// Generic status steps
const STATUS_STEPS = [
  { key: "initiated", label: "Initiated", description: "Payment started", icon: Wallet, progress: 10 },
  { key: "compliance_check", label: "Compliance", description: "Verification check", icon: Shield, progress: 25 },
  { key: "processing", label: "Processing", description: "Preparing transfer", icon: RefreshCw, progress: 40 },
  { key: "sent_to_bank", label: "Sent", description: "In transit", icon: Building2, progress: 60 },
  { key: "bank_received", label: "Received", description: "Confirmation received", icon: FileCheck, progress: 80 },
  { key: "completed", label: "Completed", description: "Funds available", icon: CheckCircle, progress: 100 },
];

const getStepIndex = (status: string) => {
  const index = STATUS_STEPS.findIndex((s) => s.key === status);
  return index >= 0 ? index : 0;
};

const getProgressValue = (status: string, isFailed: boolean) => {
  if (isFailed) return 100;
  const step = STATUS_STEPS.find((s) => s.key === status);
  return step?.progress || 10;
};

const getTypeConfig = (rail: string) => {
  return TRANSACTION_TYPES[rail as TransactionType] || {
    label: rail.toUpperCase(),
    country: "Unknown",
    icon: Banknote,
    color: "text-muted-foreground",
    bgColor: "bg-muted/10",
    borderColor: "border-muted/20",
    flag: "🌐",
  };
};

const StatusBadge = ({ status }: { status: string }) => {
  const getVariant = () => {
    switch (status) {
      case "completed":
        return "default";
      case "failed":
        return "destructive";
      case "processing":
      case "sent_to_bank":
      case "bank_received":
        return "secondary";
      default:
        return "outline";
    }
  };

  const getLabel = () => {
    const step = STATUS_STEPS.find((s) => s.key === status);
    if (step) return step.label;
    if (status === "failed") return "Failed";
    return status;
  };

  return (
    <Badge variant={getVariant()} className="font-medium">
      {getLabel()}
    </Badge>
  );
};

const TypeBadge = ({ rail }: { rail: string }) => {
  const config = getTypeConfig(rail);
  const Icon = config.icon;

  return (
    <Badge variant="outline" className={cn("gap-1", config.bgColor, config.color)}>
      <Icon className="h-3 w-3" />
      {config.label}
      <span className="ml-1">{config.flag}</span>
    </Badge>
  );
};

export const GeneralDisbursementTracker = ({ className }: { className?: string }) => {
  const { preference: tzPreference } = useTimezone();
  const [payouts, setPayouts] = useState<DisbursementStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");

  useEffect(() => {
    const fetchPayouts = async () => {
      try {
        let query = supabase
          .from("disbursement_tracking")
          .select("*")
          .order("created_at", { ascending: false });

        if (filterType !== "all") {
          query = query.eq("rail", filterType);
        }

        const { data, error } = await query;

        if (error) {
          console.error("Error fetching disbursements:", error);
        }
        setPayouts(data || []);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPayouts();

    // Subscribe to realtime updates
    const channel = supabase
      .channel("disbursements")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "disbursement_tracking",
        },
        (payload) => {
          console.log("Disbursement update:", payload);
          if (payload.eventType === "INSERT") {
            const newPayout = payload.new as DisbursementStatus;
            if (filterType === "all" || newPayout.rail === filterType) {
              setPayouts((prev) => [newPayout, ...prev]);
            }
          } else if (payload.eventType === "UPDATE") {
            const updatedPayout = payload.new as DisbursementStatus;
            setPayouts((prev) =>
              prev.map((p) => (p.id === updatedPayout.id ? updatedPayout : p))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [filterType]);

  if (loading) {
    return (
      <div className={cn("flex items-center justify-center py-8", className)}>
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Banknote className="h-5 w-5 text-primary" />
            Transaction Status Tracker
          </CardTitle>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Transactions</SelectItem>
              <SelectItem value="---ph" disabled className="font-semibold text-muted-foreground">
                🇵🇭 Philippines
              </SelectItem>
              <SelectItem value="wallet_transfer">Wallet Transfer</SelectItem>
              <SelectItem value="instapay">InstaPay</SelectItem>
              <SelectItem value="gcash">GCash</SelectItem>
              <SelectItem value="mobile_load">Mobile Load</SelectItem>
              <SelectItem value="pay_bills">Pay Bills</SelectItem>
              <SelectItem value="---mx" disabled className="font-semibold text-muted-foreground">
                🇲🇽 Mexico
              </SelectItem>
              <SelectItem value="spei">SPEI</SelectItem>
              <SelectItem value="oxxo">OXXO</SelectItem>
              <SelectItem value="recarga">Recarga</SelectItem>
              <SelectItem value="pagar_facturas">Pagar Facturas</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {payouts.length === 0 ? (
          <div className="text-center py-8">
            <Banknote className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
            <p className="text-muted-foreground">No transactions found</p>
            <p className="text-sm text-muted-foreground mt-1">
              Disbursements will appear here with real-time status updates
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {payouts.map((payout) => (
              <PayoutListItem key={payout.id} payout={payout} tzPreference={tzPreference} />
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};

const PayoutListItem = ({ payout, tzPreference }: { payout: DisbursementStatus; tzPreference: 'utc8' | 'local' }) => {
  const progress = getProgressValue(payout.status, payout.status === "failed");
  const isFailed = payout.status === "failed";
  const config = getTypeConfig(payout.rail);
  const Icon = config.icon;

  return (
    <div
      className={cn(
        "p-4 rounded-lg border transition-all hover:shadow-sm",
        isFailed ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"
      )}
    >
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className={cn("p-2 rounded-full", config.bgColor)}>
            <Icon className={cn("w-4 h-4", config.color)} />
          </div>
          <div>
            <span className="font-mono text-sm">{payout.transaction_id.slice(0, 8)}...</span>
            <div className="flex items-center gap-1 mt-0.5">
              <TypeBadge rail={payout.rail} />
            </div>
          </div>
        </div>
        <StatusBadge status={payout.status} />
      </div>

      <Progress 
        value={progress} 
        className={cn("h-1.5 mb-2", isFailed && "[&>div]:bg-destructive")} 
      />

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>{formatDateTimeInAdminTz(new Date(payout.created_at), tzPreference)}</span>
        {payout.bank_reference && (
          <span className="font-mono">{payout.bank_reference}</span>
        )}
      </div>

      {payout.status_message && (
        <p className="text-xs text-muted-foreground mt-2 truncate">
          {payout.status_message}
        </p>
      )}

      {isFailed && (
        <div className="mt-3 flex items-center gap-2 text-xs text-destructive">
          <AlertCircle className="w-3 h-3" />
          <span>Transfer failed - contact support</span>
        </div>
      )}
    </div>
  );
};
