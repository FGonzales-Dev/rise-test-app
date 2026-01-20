import { useState, useEffect } from "react";
import { formatYMDInAppTz } from "@/lib/timezone";
import { FileCheck, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { TERMS_LAST_UPDATED } from "@/config/termsVersion";
import { toast } from "@/hooks/use-toast";

interface TermsReacceptanceDialogProps {
  userId: string;
  termsAcceptedAt: string | null;
  onAccepted: () => void;
}

export function TermsReacceptanceDialog({
  userId,
  termsAcceptedAt,
  onAccepted,
}: TermsReacceptanceDialogProps) {
  const [open, setOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check if re-acceptance is needed
    if (!termsAcceptedAt) {
      setOpen(true);
      return;
    }

    const acceptedDate = new Date(termsAcceptedAt);
    if (acceptedDate < TERMS_LAST_UPDATED) {
      setOpen(true);
    }
  }, [termsAcceptedAt]);

  const handleAccept = async () => {
    if (!accepted) {
      toast({
        title: "Please accept the terms",
        description: "You must accept the Terms of Service and Privacy Policy to continue.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const now = new Date().toISOString();

      // Update the profile with the new acceptance timestamp
      const { error } = await supabase
        .from("profiles")
        .update({ terms_accepted_at: now })
        .eq("id", userId);

      if (error) throw error;

      toast({
        title: "Terms accepted",
        description: "Thank you for accepting our updated terms.",
      });

      setOpen(false);
      onAccepted();
    } catch (error) {
      console.error("Error updating terms acceptance:", error);
      toast({
        title: "Error",
        description: "Failed to save your acceptance. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileCheck className="h-5 w-5 text-primary" />
            Updated Terms & Conditions
          </DialogTitle>
          <DialogDescription>
            Our Terms of Service and Privacy Policy have been updated as of{" "}
            <strong>{formatYMDInAppTz(TERMS_LAST_UPDATED)}</strong>.
            Please review and accept to continue using the app.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="flex flex-col gap-2 text-sm">
            <Link
              to="/terms-of-service"
              target="_blank"
              className="flex items-center gap-1 text-primary hover:underline"
            >
              Terms of Service <ExternalLink className="h-3 w-3" />
            </Link>
            <Link
              to="/privacy-policy"
              target="_blank"
              className="flex items-center gap-1 text-primary hover:underline"
            >
              Privacy Policy <ExternalLink className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex items-start space-x-2 pt-2">
            <Checkbox
              id="terms-reaccept"
              checked={accepted}
              onCheckedChange={(checked) => setAccepted(checked === true)}
            />
            <Label
              htmlFor="terms-reaccept"
              className="text-sm leading-relaxed cursor-pointer"
            >
              I have read and agree to the updated Terms of Service and Privacy Policy
            </Label>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleAccept} disabled={loading || !accepted}>
            {loading ? "Saving..." : "Accept & Continue"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
