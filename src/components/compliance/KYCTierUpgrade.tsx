import { useState, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { 
  Upload, 
  FileCheck, 
  AlertTriangle, 
  Shield, 
  Loader2,
  X,
  CheckCircle
} from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface KYCTierUpgradeProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipientId: string;
  currentTier: "tier_1" | "tier_2" | "tier_3";
  requiredTier: "tier_2" | "tier_3";
  onUpgradeComplete?: () => void;
}

interface DocumentUpload {
  file: File | null;
  uploading: boolean;
  uploaded: boolean;
  error: string | null;
}

const TIER_LIMITS = {
  tier_1: 50000,
  tier_2: 500000,
  tier_3: 1000000,
};

const TIER_REQUIREMENTS = {
  tier_2: {
    title: "Standard (Tier 2)",
    limit: "PHP 500,000/month",
    documents: ["Government ID", "Proof of Address"],
  },
  tier_3: {
    title: "Premium (Tier 3)",
    limit: "PHP 1,000,000/month",
    documents: ["Government ID", "Proof of Address", "Source of Wealth"],
  },
};

export const KYCTierUpgrade = ({
  open,
  onOpenChange,
  recipientId,
  currentTier,
  requiredTier,
  onUpgradeComplete,
}: KYCTierUpgradeProps) => {
  const { toast } = useToast();
  const [govId, setGovId] = useState<DocumentUpload>({
    file: null,
    uploading: false,
    uploaded: false,
    error: null,
  });
  const [proofOfAddress, setProofOfAddress] = useState<DocumentUpload>({
    file: null,
    uploading: false,
    uploaded: false,
    error: null,
  });
  const [sourceOfWealth, setSourceOfWealth] = useState<DocumentUpload>({
    file: null,
    uploading: false,
    uploaded: false,
    error: null,
  });
  const [employer, setEmployer] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const uploadDocument = useCallback(
    async (
      file: File,
      documentType: string,
      setDocState: React.Dispatch<React.SetStateAction<DocumentUpload>>
    ) => {
      setDocState((prev) => ({ ...prev, uploading: true, error: null }));

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const fileExt = file.name.split(".").pop();
        const filePath = `${user.id}/${recipientId}/${documentType}_${Date.now()}.${fileExt}`;

        const { error: uploadError } = await supabase.storage
          .from("kyc-documents")
          .upload(filePath, file);

        if (uploadError) throw uploadError;

        // Save document record
        const { error: dbError } = await supabase.from("kyc_documents").insert({
          recipient_id: recipientId,
          user_id: user.id,
          document_type: documentType,
          file_path: filePath,
          file_name: file.name,
        });

        if (dbError) throw dbError;

        setDocState({
          file,
          uploading: false,
          uploaded: true,
          error: null,
        });

        toast({
          title: "Document uploaded",
          description: `${file.name} uploaded successfully`,
        });
      } catch (error: any) {
        setDocState((prev) => ({
          ...prev,
          uploading: false,
          error: error.message,
        }));
        toast({
          title: "Upload failed",
          description: error.message,
          variant: "destructive",
        });
      }
    },
    [recipientId, toast]
  );

  const handleFileSelect = (
    e: React.ChangeEvent<HTMLInputElement>,
    documentType: string,
    setDocState: React.Dispatch<React.SetStateAction<DocumentUpload>>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file size (10MB max)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Maximum file size is 10MB",
        variant: "destructive",
      });
      return;
    }

    setDocState((prev) => ({ ...prev, file }));
    uploadDocument(file, documentType, setDocState);
  };

  const handleSubmit = async () => {
    // Validate required documents
    const needsGovId = !govId.uploaded;
    const needsProofOfAddress = !proofOfAddress.uploaded;
    const needsSourceOfWealth = requiredTier === "tier_3" && !sourceOfWealth.uploaded;

    if (needsGovId || needsProofOfAddress || needsSourceOfWealth) {
      toast({
        title: "Missing documents",
        description: "Please upload all required documents",
        variant: "destructive",
      });
      return;
    }

    if (requiredTier === "tier_2" && (!employer.trim() || !jobTitle.trim())) {
      toast({
        title: "Missing information",
        description: "Please provide employer and job title",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Update recipient KYC record
      const { error } = await supabase
        .from("recipient_kyc")
        .update({
          tier: requiredTier,
          gov_id_verified: true,
          monthly_limit_php: TIER_LIMITS[requiredTier],
          employer: employer || null,
          job_title: jobTitle || null,
          sow_verified: requiredTier === "tier_3",
        })
        .eq("recipient_id", recipientId);

      if (error) throw error;

      toast({
        title: "KYC Upgrade Submitted",
        description: `Upgraded to ${TIER_REQUIREMENTS[requiredTier].title}. New limit: ${TIER_REQUIREMENTS[requiredTier].limit}`,
      });

      onUpgradeComplete?.();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "Upgrade failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const requirements = TIER_REQUIREMENTS[requiredTier];

  const uploadProgress = () => {
    let total = 2;
    let completed = 0;
    if (govId.uploaded) completed++;
    if (proofOfAddress.uploaded) completed++;
    if (requiredTier === "tier_3") {
      total = 3;
      if (sourceOfWealth.uploaded) completed++;
    }
    return (completed / total) * 100;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" />
            KYC Tier Upgrade Required
          </DialogTitle>
          <DialogDescription>
            Your transaction exceeds the {currentTier === "tier_1" ? "PHP 50,000" : "PHP 500,000"} monthly limit. 
            Upgrade to {requirements.title} to continue.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Upload Progress</span>
              <span className="font-medium">{Math.round(uploadProgress())}%</span>
            </div>
            <Progress value={uploadProgress()} className="h-2" />
          </div>

          {/* Tier Info */}
          <div className="rounded-lg border border-border bg-muted/50 p-4">
            <h4 className="font-medium mb-2">{requirements.title}</h4>
            <p className="text-sm text-muted-foreground mb-3">
              Monthly limit: {requirements.limit}
            </p>
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Required Documents:</p>
              <ul className="text-sm space-y-1">
                {requirements.documents.map((doc) => (
                  <li key={doc} className="flex items-center gap-2">
                    <CheckCircle className="w-3 h-3 text-muted-foreground" />
                    {doc}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Government ID Upload */}
          <div className="space-y-2">
            <Label>Government ID (PhilID, Passport, UMID)</Label>
            <div className="border-2 border-dashed border-border rounded-lg p-4 hover:border-primary/50 transition-colors">
              {govId.uploaded ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <FileCheck className="w-4 h-4 text-green-500" />
                    <span className="truncate max-w-[200px]">{govId.file?.name}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setGovId({ file: null, uploading: false, uploaded: false, error: null })
                    }
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : govId.uploading ? (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Uploading...</span>
                </div>
              ) : (
                <label className="flex flex-col items-center cursor-pointer py-2">
                  <Upload className="w-6 h-6 text-muted-foreground mb-2" />
                  <span className="text-sm text-muted-foreground">Click to upload</span>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,application/pdf"
                    onChange={(e) => handleFileSelect(e, "gov_id", setGovId)}
                  />
                </label>
              )}
              {govId.error && (
                <p className="text-xs text-destructive mt-2 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {govId.error}
                </p>
              )}
            </div>
          </div>

          {/* Proof of Address Upload */}
          <div className="space-y-2">
            <Label>Proof of Address (Utility Bill, Bank Statement)</Label>
            <div className="border-2 border-dashed border-border rounded-lg p-4 hover:border-primary/50 transition-colors">
              {proofOfAddress.uploaded ? (
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <FileCheck className="w-4 h-4 text-green-500" />
                    <span className="truncate max-w-[200px]">{proofOfAddress.file?.name}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setProofOfAddress({ file: null, uploading: false, uploaded: false, error: null })
                    }
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ) : proofOfAddress.uploading ? (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm text-muted-foreground">Uploading...</span>
                </div>
              ) : (
                <label className="flex flex-col items-center cursor-pointer py-2">
                  <Upload className="w-6 h-6 text-muted-foreground mb-2" />
                  <span className="text-sm text-muted-foreground">Click to upload</span>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*,application/pdf"
                    onChange={(e) => handleFileSelect(e, "proof_of_address", setProofOfAddress)}
                  />
                </label>
              )}
              {proofOfAddress.error && (
                <p className="text-xs text-destructive mt-2 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {proofOfAddress.error}
                </p>
              )}
            </div>
          </div>

          {/* Source of Wealth (Tier 3 only) */}
          {requiredTier === "tier_3" && (
            <div className="space-y-2">
              <Label>Source of Wealth (ITR, Payslips, Business Permit)</Label>
              <div className="border-2 border-dashed border-border rounded-lg p-4 hover:border-primary/50 transition-colors">
                {sourceOfWealth.uploaded ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <FileCheck className="w-4 h-4 text-green-500" />
                      <span className="truncate max-w-[200px]">{sourceOfWealth.file?.name}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setSourceOfWealth({ file: null, uploading: false, uploaded: false, error: null })
                      }
                    >
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                ) : sourceOfWealth.uploading ? (
                  <div className="flex items-center justify-center gap-2 py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="text-sm text-muted-foreground">Uploading...</span>
                  </div>
                ) : (
                  <label className="flex flex-col items-center cursor-pointer py-2">
                    <Upload className="w-6 h-6 text-muted-foreground mb-2" />
                    <span className="text-sm text-muted-foreground">Click to upload</span>
                    <input
                      type="file"
                      className="hidden"
                      accept="image/*,application/pdf"
                      onChange={(e) => handleFileSelect(e, "source_of_wealth", setSourceOfWealth)}
                    />
                  </label>
                )}
                {sourceOfWealth.error && (
                  <p className="text-xs text-destructive mt-2 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {sourceOfWealth.error}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Employment Info (Tier 2+) */}
          {(requiredTier === "tier_2" || requiredTier === "tier_3") && (
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="employer">Employer</Label>
                <Input
                  id="employer"
                  placeholder="Company name"
                  value={employer}
                  onChange={(e) => setEmployer(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="jobTitle">Job Title</Label>
                <Input
                  id="jobTitle"
                  placeholder="Your position"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                />
              </div>
            </div>
          )}

          <Button
            onClick={handleSubmit}
            className="w-full bg-gradient-primary hover:opacity-90"
            size="lg"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              "Submit KYC Upgrade"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
