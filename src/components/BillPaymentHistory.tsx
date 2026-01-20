import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { supabase } from "@/integrations/supabase/client";
import { Copy, Check, Receipt, History } from "lucide-react";
import { formatDateTimeInAppTz } from "@/lib/timezone";
import { useTimezone } from "@/contexts/TimezoneContext";

interface BillPayment {
  id: string;
  reference_number: string;
  merchant: string;
  account_number: string;
  amount: number;
  currency: string;
  source_token: string;
  source_amount: number;
  status: string;
  created_at: string;
}

interface BillPaymentHistoryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const BillPaymentHistory = ({ open, onOpenChange }: BillPaymentHistoryProps) => {
  const [payments, setPayments] = useState<BillPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copiedRef, setCopiedRef] = useState<string | null>(null);
  const { preference: tzPreference } = useTimezone();

  useEffect(() => {
    const fetchPayments = async () => {
      setIsLoading(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from('bill_payments')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('Error fetching bill payments:', error);
      } else {
        setPayments(data || []);
      }
      setIsLoading(false);
    };

    if (open) {
      fetchPayments();
    }
  }, [open]);

  const copyToClipboard = (refNumber: string) => {
    navigator.clipboard.writeText(refNumber);
    setCopiedRef(refNumber);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  const getCurrencySymbol = (currency: string) => {
    return currency === "PHP" ? "₱" : "$";
  };

  const getTokenSymbol = (token: string) => {
    return token === "USDC" ? "$" : "€";
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="w-5 h-5" />
            Bill Payment History
          </DialogTitle>
          <DialogDescription>
            View your previous bill payments and reference numbers
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[400px] pr-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Receipt className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No bill payments yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Your payment history will appear here
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="p-4 rounded-lg border border-border bg-card/50 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-foreground">
                      {payment.merchant}
                    </span>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      payment.status === 'completed' 
                        ? 'bg-green-500/10 text-green-500' 
                        : 'bg-yellow-500/10 text-yellow-500'
                    }`}>
                      {payment.status}
                    </span>
                  </div>
                  
                  <div className="text-sm text-muted-foreground">
                    Account: {payment.account_number}
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">
                      {getTokenSymbol(payment.source_token)}{payment.source_amount.toFixed(2)} {payment.source_token}
                    </span>
                    <span className="font-medium text-foreground">
                      {getCurrencySymbol(payment.currency)}{payment.amount.toFixed(2)} {payment.currency}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <div className="flex items-center gap-2">
                      <code className="text-xs bg-muted px-2 py-1 rounded font-mono">
                        {payment.reference_number}
                      </code>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => copyToClipboard(payment.reference_number)}
                      >
                        {copiedRef === payment.reference_number ? (
                          <Check className="w-3 h-3 text-green-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </Button>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDateTimeInAppTz(new Date(payment.created_at), tzPreference)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
};
