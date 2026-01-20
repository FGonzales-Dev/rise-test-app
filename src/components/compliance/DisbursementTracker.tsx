import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  CheckCircle,
  Clock,
  AlertCircle,
  ArrowRight,
  RefreshCw,
  Building2,
  Wallet,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface DisbursementTrackerProps {
  transactionId: string;
  className?: string;
}

interface DisbursementStatus {
  id: string;
  status: string;
  rail: string;
  bank_reference: string | null;
  status_message: string | null;
  created_at: string;
  updated_at: string;
}

const STATUS_STEPS = [
  { key: "initiated", label: "Initiated", icon: Wallet },
  { key: "processing", label: "Processing", icon: RefreshCw },
  { key: "sent_to_bank", label: "Sent to Bank", icon: Building2 },
  { key: "completed", label: "Completed", icon: CheckCircle },
];

const RAIL_LABELS: Record<string, string> = {
  instapay: "InstaPay",
  pesonet: "PESONet",
  gcash: "GCash",
  spei: "SPEI",
  oxxo: "OXXO",
};

export const DisbursementTracker = ({
  transactionId,
  className,
}: DisbursementTrackerProps) => {
  const [tracking, setTracking] = useState<DisbursementStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTracking = async () => {
      try {
        const { data, error } = await supabase
          .from("disbursement_tracking")
          .select("*")
          .eq("transaction_id", transactionId)
          .order("created_at", { ascending: false })
          .limit(1)
          .single();

        if (error && error.code !== "PGRST116") {
          console.error("Error fetching tracking:", error);
        }
        setTracking(data);
      } catch (error) {
        console.error("Error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTracking();

    // Subscribe to realtime updates
    const channel = supabase
      .channel(`disbursement-${transactionId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "disbursement_tracking",
          filter: `transaction_id=eq.${transactionId}`,
        },
        (payload) => {
          if (payload.new) {
            setTracking(payload.new as DisbursementStatus);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [transactionId]);

  if (loading) {
    return (
      <div className={cn("flex items-center justify-center py-8", className)}>
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!tracking) {
    return (
      <div className={cn("text-center py-8 text-muted-foreground", className)}>
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No tracking information available</p>
      </div>
    );
  }

  const currentStepIndex = STATUS_STEPS.findIndex((s) => s.key === tracking.status);
  const isFailed = tracking.status === "failed";

  return (
    <div className={cn("space-y-6", className)}>
      {/* Rail Badge */}
      <div className="flex items-center justify-between">
        <span className="text-sm text-muted-foreground">Payment Rail</span>
        <span className="text-sm font-medium bg-primary/10 text-primary px-3 py-1 rounded-full">
          {RAIL_LABELS[tracking.rail] || tracking.rail}
        </span>
      </div>

      {/* Status Steps */}
      <div className="relative">
        {/* Progress Line */}
        <div className="absolute top-5 left-5 right-5 h-0.5 bg-border">
          <div
            className={cn(
              "h-full transition-all duration-500",
              isFailed ? "bg-destructive" : "bg-primary"
            )}
            style={{
              width: isFailed
                ? "100%"
                : `${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%`,
            }}
          />
        </div>

        {/* Steps */}
        <div className="relative flex justify-between">
          {STATUS_STEPS.map((step, index) => {
            const isCompleted = index <= currentStepIndex && !isFailed;
            const isCurrent = index === currentStepIndex && !isFailed;
            const Icon = step.icon;

            return (
              <div
                key={step.key}
                className="flex flex-col items-center"
              >
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300",
                    isCompleted
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground",
                    isCurrent && "ring-4 ring-primary/20"
                  )}
                >
                  {isCurrent ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </div>
                <span
                  className={cn(
                    "text-xs mt-2 text-center max-w-[60px]",
                    isCompleted ? "text-foreground font-medium" : "text-muted-foreground"
                  )}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Failed State */}
      {isFailed && (
        <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-destructive">Disbursement Failed</p>
              <p className="text-sm text-muted-foreground mt-1">
                {tracking.status_message || "An error occurred during disbursement"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Bank Reference */}
      {tracking.bank_reference && (
        <div className="rounded-lg border border-border bg-muted/50 p-4">
          <p className="text-xs text-muted-foreground mb-1">Bank Reference</p>
          <p className="font-mono text-sm font-medium">{tracking.bank_reference}</p>
        </div>
      )}

      {/* Status Message */}
      {tracking.status_message && !isFailed && (
        <p className="text-sm text-muted-foreground text-center">
          {tracking.status_message}
        </p>
      )}

      {/* Timestamp */}
      <p className="text-xs text-muted-foreground text-center">
        Last updated: {new Date(tracking.updated_at).toLocaleString()}
      </p>
    </div>
  );
};
