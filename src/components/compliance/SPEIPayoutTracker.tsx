import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  CheckCircle,
  Clock,
  AlertCircle,
  Building2,
  Wallet,
  Loader2,
  ArrowRight,
  RefreshCw,
  Banknote,
  Shield,
  FileCheck,
} from "lucide-react";
import { formatDateTimeInAdminTz } from "@/lib/timezone";
import { useTimezone } from "@/contexts/TimezoneContext";

interface SPEIPayoutTrackerProps {
  transactionId?: string;
  userId?: string;
  showAll?: boolean;
  className?: string;
}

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

// SPEI-specific status steps with Banxico processing
const SPEI_STATUS_STEPS = [
  { key: "initiated", label: "Iniciado", description: "Pago iniciado", icon: Wallet, progress: 10 },
  { key: "compliance_check", label: "Compliance", description: "Verificación CNBV", icon: Shield, progress: 25 },
  { key: "processing", label: "Procesando", description: "Preparando SPEI", icon: RefreshCw, progress: 40 },
  { key: "sent_to_bank", label: "Enviado a Banxico", description: "En tránsito SPEI", icon: Building2, progress: 60 },
  { key: "bank_received", label: "Recibido", description: "Banco receptor confirmó", icon: FileCheck, progress: 80 },
  { key: "completed", label: "Completado", description: "Fondos disponibles", icon: CheckCircle, progress: 100 },
];

const getStepIndex = (status: string) => {
  const index = SPEI_STATUS_STEPS.findIndex((s) => s.key === status);
  return index >= 0 ? index : 0;
};

const getProgressValue = (status: string, isFailed: boolean) => {
  if (isFailed) return 100;
  const step = SPEI_STATUS_STEPS.find((s) => s.key === status);
  return step?.progress || 10;
};

const SPEIStatusBadge = ({ status }: { status: string }) => {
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
    const step = SPEI_STATUS_STEPS.find((s) => s.key === status);
    if (step) return step.label;
    if (status === "failed") return "Fallido";
    return status;
  };

  return (
    <Badge variant={getVariant()} className="font-medium">
      {getLabel()}
    </Badge>
  );
};

export const SPEIPayoutTracker = ({
  transactionId,
  userId,
  showAll = false,
  className,
}: SPEIPayoutTrackerProps) => {
  const { preference: tzPreference } = useTimezone();
  const [payouts, setPayouts] = useState<DisbursementStatus[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPayouts = async () => {
      try {
        let query = supabase
          .from("disbursement_tracking")
          .select("*")
          .eq("rail", "spei")
          .order("created_at", { ascending: false });

        if (transactionId) {
          query = query.eq("transaction_id", transactionId);
        }
        if (userId && !showAll) {
          query = query.eq("user_id", userId);
        }
        if (!showAll) {
          query = query.limit(10);
        }

        const { data, error } = await query;

        if (error) {
          console.error("Error fetching SPEI payouts:", error);
        }
        setPayouts(data || []);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchPayouts();

    // Subscribe to realtime updates for SPEI payouts
    const filter = transactionId 
      ? `transaction_id=eq.${transactionId}` 
      : "rail=eq.spei";
    
    const channel = supabase
      .channel("spei-payouts")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "disbursement_tracking",
          filter,
        },
        (payload) => {
          console.log("SPEI payout update:", payload);
          if (payload.eventType === "INSERT") {
            const newPayout = payload.new as DisbursementStatus;
            if (newPayout.rail === "spei") {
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
  }, [transactionId, userId, showAll]);

  if (loading) {
    return (
      <div className={cn("flex items-center justify-center py-8", className)}>
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (payouts.length === 0) {
    return (
      <Card className={className}>
        <CardContent className="text-center py-8">
          <Banknote className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">No SPEI payouts found</p>
          <p className="text-sm text-muted-foreground mt-1">
            SPEI disbursements will appear here with real-time status updates
          </p>
        </CardContent>
      </Card>
    );
  }

  // Single payout view
  if (transactionId && payouts.length === 1) {
    const payout = payouts[0];
    return <SinglePayoutView payout={payout} className={className} tzPreference={tzPreference} />;
  }

  // Multiple payouts list view
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Banknote className="h-5 w-5 text-green-600" />
          SPEI Payouts
          <Badge variant="outline" className="ml-auto bg-green-500/10 text-green-600">
            🇲🇽 Mexico
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {payouts.map((payout) => (
          <PayoutListItem key={payout.id} payout={payout} tzPreference={tzPreference} />
        ))}
      </CardContent>
    </Card>
  );
};

const SinglePayoutView = ({
  payout,
  className,
  tzPreference,
}: {
  payout: DisbursementStatus;
  className?: string;
  tzPreference: 'utc8' | 'local';
}) => {
  const currentStepIndex = getStepIndex(payout.status);
  const isFailed = payout.status === "failed";
  const progress = getProgressValue(payout.status, isFailed);

  return (
    <Card className={cn(isFailed && "border-destructive/50", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Banknote className="h-5 w-5 text-green-600" />
            SPEI Transfer
          </CardTitle>
          <SPEIStatusBadge status={payout.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">{progress}%</span>
          </div>
          <Progress 
            value={progress} 
            className={cn("h-2", isFailed && "[&>div]:bg-destructive")} 
          />
        </div>

        {/* Status Steps */}
        <div className="space-y-3">
          {SPEI_STATUS_STEPS.map((step, index) => {
            const isCompleted = index <= currentStepIndex && !isFailed;
            const isCurrent = index === currentStepIndex && !isFailed;
            const Icon = step.icon;

            return (
              <div
                key={step.key}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-lg transition-all",
                  isCompleted ? "bg-primary/5" : "bg-muted/30",
                  isCurrent && "ring-1 ring-primary/30 bg-primary/10"
                )}
              >
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  )}
                >
                  {isCurrent ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : isCompleted ? (
                    <CheckCircle className="w-4 h-4" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className={cn(
                    "text-sm font-medium",
                    isCompleted ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {step.label}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {step.description}
                  </p>
                </div>
                {isCurrent && (
                  <Badge variant="secondary" className="text-xs">
                    En Proceso
                  </Badge>
                )}
              </div>
            );
          })}
        </div>

        {/* Failed State */}
        {isFailed && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-destructive">Transferencia Fallida</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {payout.status_message || "Error durante el proceso SPEI. Contacte soporte."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Bank Reference (CLABE tracking number) */}
        {payout.bank_reference && (
          <div className="rounded-lg border border-border bg-muted/50 p-4">
            <p className="text-xs text-muted-foreground mb-1">Clave de Rastreo SPEI</p>
            <p className="font-mono text-sm font-medium">{payout.bank_reference}</p>
          </div>
        )}

        {/* Banxico Info */}
        <div className="rounded-lg border border-green-500/20 bg-green-500/5 p-4">
          <div className="flex items-start gap-3">
            <Building2 className="w-5 h-5 text-green-600 shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-700 dark:text-green-400">
                Procesado vía Banxico SPEI
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Sistema de Pagos Electrónicos Interbancarios. Transferencias 24/7 con liquidación en segundos.
              </p>
            </div>
          </div>
        </div>

        {/* Timestamps */}
        <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t">
          <span>Creado: {formatDateTimeInAdminTz(new Date(payout.created_at), tzPreference)}</span>
          <span>Actualizado: {formatDateTimeInAdminTz(new Date(payout.updated_at), tzPreference)}</span>
        </div>
      </CardContent>
    </Card>
  );
};

const PayoutListItem = ({ payout, tzPreference }: { payout: DisbursementStatus; tzPreference: 'utc8' | 'local' }) => {
  const progress = getProgressValue(payout.status, payout.status === "failed");
  const isFailed = payout.status === "failed";

  return (
    <div
      className={cn(
        "p-4 rounded-lg border transition-all hover:shadow-sm",
        isFailed ? "border-destructive/30 bg-destructive/5" : "border-border bg-card"
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Banknote className="w-4 h-4 text-green-600" />
          <span className="font-mono text-sm">{payout.transaction_id.slice(0, 8)}...</span>
        </div>
        <SPEIStatusBadge status={payout.status} />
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
    </div>
  );
};
