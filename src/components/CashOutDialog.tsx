import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { Smartphone, UserPlus, RefreshCw, DollarSign, Euro, Loader2, Phone, Receipt, Copy, Check, History, Wallet, Send, ChevronRight, ArrowLeft, Shield, AlertTriangle, ExternalLink, CheckCircle2, Gift } from "lucide-react";
import jollibeeLogo from "@/assets/jollibee-logo.png";
import alfamartLogo from "@/assets/alfamart-logo.jpg";
import oxxoLogo from "@/assets/oxxo-logo.png";
import sevenElevenLogo from "@/assets/7-eleven-logo.png";
import circleKLogo from "@/assets/circle-k-logo.png";
import { BillPaymentHistory } from "./BillPaymentHistory";
import { supabase } from "@/integrations/supabase/client";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { KYCTierUpgrade } from "./compliance/KYCTierUpgrade";
import { TransactionLimitTracker } from "./compliance/TransactionLimitTracker";
import { 
  checkTransactionCompliance, 
  getRecipientCompliance,
  updateTransactionLimits,
  fileCTR,
  type KYCTier,
  type ComplianceCheck 
} from "@/lib/compliance/complianceEngine";
import {
  requiresTravelRule,
  generateTravelRulePacket,
  getDisbursementRail,
} from "@/lib/compliance/travelRule";
import { useSanctionsScreening } from "@/hooks/useSanctionsScreening";
import { useTokenTransfer } from "@/hooks/useTokenTransfer";
import { useCircleSettlement } from "@/hooks/useCircleSettlement";
import { CircleSettlementDialog } from "./CircleSettlementDialog";
import { IndiaKYCForm, type IndiaKYCData } from "./compliance/IndiaKYCForm";
import {
  checkIndiaTransactionCompliance,
  getIndiaRecipientCompliance,
  updateIndiaTransactionLimits,
  fileIndiaCTR,
  type IndiaKYCLevel,
} from "@/lib/compliance/indiaComplianceEngine";
import {
  requiresIndiaTravelRule,
  generateIndiaTravelRulePacket,
  getIndiaDisbursementRail,
  INDIA_TRAVEL_RULE_THRESHOLD_INR,
  type IndiaTravelRulePacket,
} from "@/lib/compliance/indiaTravelRule";

interface CashOutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  usdcBalance: number;
  eurcBalance: number;
}

interface Recipient {
  id: string;
  name: string;
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  phone_number: string;
  email: string;
  address: string;
  currency: string;
  payment_method: string;
}

// Phone validation and formatting utilities
type CountryCode = "PH" | "MX" | "IN";

const phoneConfig: Record<CountryCode, {
  countryCode: string;
  pattern: RegExp;
  displayPattern: RegExp;
  minLength: number;
  maxLength: number;
  placeholder: string;
  example: string;
  format: (phone: string) => string;
}> = {
  PH: {
    countryCode: "+63",
    // Philippine mobile: starts with 9, 10 digits total (without country code)
    pattern: /^(0?9|639|\+639)\d{9}$/,
    displayPattern: /^9\d{9}$/,
    minLength: 10,
    maxLength: 12,
    placeholder: "09XX XXX XXXX",
    example: "09171234567",
    format: (phone: string) => {
      const digits = phone.replace(/\D/g, '');
      // Remove leading 0 or 63 country code to normalize
      let normalized = digits;
      if (normalized.startsWith('63')) normalized = normalized.slice(2);
      if (normalized.startsWith('0')) normalized = normalized.slice(1);
      
      // Format as 0XXX XXX XXXX
      if (normalized.length === 10) {
        return `0${normalized.slice(0, 3)} ${normalized.slice(3, 6)} ${normalized.slice(6)}`;
      }
      return phone;
    }
  },
  MX: {
    countryCode: "+52",
    // Mexican mobile: 10 digits (area code + number)
    pattern: /^(52|\+52)?1?\d{10}$/,
    displayPattern: /^\d{10}$/,
    minLength: 10,
    maxLength: 13,
    placeholder: "XXX XXX XXXX",
    example: "5512345678",
    format: (phone: string) => {
      const digits = phone.replace(/\D/g, '');
      // Remove country code 52 and optional 1 for mobile
      let normalized = digits;
      if (normalized.startsWith('52')) normalized = normalized.slice(2);
      if (normalized.startsWith('1') && normalized.length === 11) normalized = normalized.slice(1);
      
      // Format as XXX XXX XXXX
      if (normalized.length === 10) {
        return `${normalized.slice(0, 3)} ${normalized.slice(3, 6)} ${normalized.slice(6)}`;
      }
      return phone;
    }
  },
  IN: {
    countryCode: "+91",
    // Indian mobile: 10 digits starting with 6-9
    pattern: /^(91|\+91)?[6-9]\d{9}$/,
    displayPattern: /^[6-9]\d{9}$/,
    minLength: 10,
    maxLength: 12,
    placeholder: "XXXXX XXXXX",
    example: "9876543210",
    format: (phone: string) => {
      const digits = phone.replace(/\D/g, '');
      // Remove country code 91
      let normalized = digits;
      if (normalized.startsWith('91') && normalized.length === 12) normalized = normalized.slice(2);
      
      // Format as XXXXX XXXXX
      if (normalized.length === 10) {
        return `${normalized.slice(0, 5)} ${normalized.slice(5)}`;
      }
      return phone;
    }
  }
};

const validatePhoneNumber = (phone: string, country: CountryCode): { isValid: boolean; error?: string } => {
  const config = phoneConfig[country];
  const digits = phone.replace(/\D/g, '');
  
  if (!digits) {
    return { isValid: false, error: "Phone number is required" };
  }
  
  if (digits.length < config.minLength) {
    return { 
      isValid: false, 
      error: `Phone number must be at least ${config.minLength} digits for ${country === 'PH' ? 'Philippines' : 'Mexico'}` 
    };
  }
  
  if (digits.length > config.maxLength) {
    return { 
      isValid: false, 
      error: `Phone number is too long for ${country === 'PH' ? 'Philippines' : 'Mexico'}` 
    };
  }
  
  // Country-specific validation
  if (country === 'PH') {
    // Philippine numbers should start with 9 (after removing 0 or 63)
    let normalized = digits;
    if (normalized.startsWith('63')) normalized = normalized.slice(2);
    if (normalized.startsWith('0')) normalized = normalized.slice(1);
    
    if (!normalized.startsWith('9')) {
      return { 
        isValid: false, 
        error: "Philippine mobile numbers must start with 9 (e.g., 09171234567)" 
      };
    }
    
    if (normalized.length !== 10) {
      return { 
        isValid: false, 
        error: `Philippine phone number should be 10 digits (e.g., ${config.example})` 
      };
    }
  }
  
  if (country === 'MX') {
    // Mexican numbers should be exactly 10 digits (after removing country code)
    let normalized = digits;
    if (normalized.startsWith('52')) normalized = normalized.slice(2);
    if (normalized.startsWith('1') && normalized.length === 11) normalized = normalized.slice(1);
    
    if (normalized.length !== 10) {
      return { 
        isValid: false, 
        error: `Mexican phone number should be 10 digits (e.g., ${config.example})` 
      };
    }
  }

  if (country === 'IN') {
    // Indian numbers should be exactly 10 digits starting with 6-9
    let normalized = digits;
    if (normalized.startsWith('91') && normalized.length === 12) normalized = normalized.slice(2);
    
    if (normalized.length !== 10) {
      return { 
        isValid: false, 
        error: `Indian phone number should be 10 digits (e.g., ${config.example})` 
      };
    }
    
    if (!/^[6-9]/.test(normalized)) {
      return { 
        isValid: false, 
        error: "Indian mobile numbers must start with 6, 7, 8, or 9" 
      };
    }
  }
  
  return { isValid: true };
};

const formatPhoneNumber = (phone: string, country: CountryCode): string => {
  return phoneConfig[country].format(phone);
};

// Validation helpers
const validateMiddleName = (middleName: string): { isValid: boolean; error?: string } => {
  const trimmed = middleName.trim();
  
  // Empty is valid (optional field)
  if (!trimmed) return { isValid: true };
  
  // Check max length
  if (trimmed.length > 100) {
    return { isValid: false, error: "Middle name must be less than 100 characters" };
  }
  
  // Accept single letter initials (with or without period)
  // e.g., "J", "J.", "M", "M."
  const isInitial = /^[A-Za-z]\.?$/.test(trimmed);
  
  // Accept full names with letters, spaces, hyphens, apostrophes
  // e.g., "Marie", "De La Cruz", "O'Brien"
  const isFullName = /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']*[A-Za-zÀ-ÿ]?$/.test(trimmed);
  
  if (!isInitial && !isFullName) {
    return { 
      isValid: false, 
      error: "Middle name should contain only letters (e.g., 'Marie' or 'J.')" 
    };
  }
  
  return { isValid: true };
};

const validateRecipientFields = (fields: {
  firstName: string;
  middleName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  country: CountryCode;
}): { isValid: boolean; errors: string[] } => {
  const errors: string[] = [];
  
  if (!fields.firstName.trim()) {
    errors.push("First name is required");
  } else if (fields.firstName.trim().length > 100) {
    errors.push("First name must be less than 100 characters");
  } else if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']*$/.test(fields.firstName.trim())) {
    errors.push("First name should contain only letters");
  }
  
  // Validate middle name (optional but must be properly formatted if provided)
  const middleNameValidation = validateMiddleName(fields.middleName);
  if (!middleNameValidation.isValid && middleNameValidation.error) {
    errors.push(middleNameValidation.error);
  }
  
  if (!fields.lastName.trim()) {
    errors.push("Last name is required");
  } else if (fields.lastName.trim().length > 100) {
    errors.push("Last name must be less than 100 characters");
  } else if (!/^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s\-']*$/.test(fields.lastName.trim())) {
    errors.push("Last name should contain only letters");
  }
  
  if (!fields.email.trim()) {
    errors.push("Email is required");
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    errors.push("Please enter a valid email address");
  }
  
  // Country-specific phone validation
  const phoneValidation = validatePhoneNumber(fields.phone, fields.country);
  if (!phoneValidation.isValid && phoneValidation.error) {
    errors.push(phoneValidation.error);
  }
  
  if (!fields.address.trim()) {
    errors.push("Address is required");
  }
  
  return { isValid: errors.length === 0, errors };
};

export const CashOutDialog = ({ open, onOpenChange, usdcBalance, eurcBalance }: CashOutDialogProps) => {
  const [amount, setAmount] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [sourceToken, setSourceToken] = useState<"USDC" | "EURC">("USDC");
  const [currency, setCurrency] = useState<"PHP" | "MXN" | "INR">("PHP");
  const [method, setMethod] = useState<"instapay" | "gcash" | "spei" | "oxxo" | "load" | "recarga" | "bills" | "transfer" | "vouchers" | "vales" | "upi" | "inload" | "inbills" | "invouchers" | null>(null);
  const [voucherMerchant, setVoucherMerchant] = useState<string | null>(null);
  const [mxVoucherMerchant, setMxVoucherMerchant] = useState<string | null>(null);
  const [inVoucherMerchant, setInVoucherMerchant] = useState<string | null>(null);
  const [mainMenu, setMainMenu] = useState<"main" | "transfer" | "sendpay" | "sendpay-ph" | "sendpay-mx" | "sendpay-in">("main");
  const [loadCarrier, setLoadCarrier] = useState<"smart" | "globe" | "tnt" | "dito" | "telcel" | "att" | "movistar" | "unefon" | "virgin" | "jio" | "airtel" | "vi" | "bsnl" | null>(null);
  const [billMerchant, setBillMerchant] = useState<string | null>(null);
  const [billAccountNumber, setBillAccountNumber] = useState("");
  const [generatedRefNumber, setGeneratedRefNumber] = useState<string | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [recipientFirstName, setRecipientFirstName] = useState("");
  const [recipientMiddleName, setRecipientMiddleName] = useState("");
  const [recipientLastName, setRecipientLastName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [recipientAddress, setRecipientAddress] = useState("");
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [walletAddress, setWalletAddress] = useState("");
  const [savedRecipients, setSavedRecipients] = useState<Recipient[]>([]);
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("new");
  const [isProcessing, setIsProcessing] = useState(false);
  
  // KYC and Compliance state
  const [showKYCUpgrade, setShowKYCUpgrade] = useState(false);
  const [currentRecipientTier, setCurrentRecipientTier] = useState<KYCTier>("tier_1");
  const [requiredTier, setRequiredTier] = useState<"tier_2" | "tier_3">("tier_2");
  const [complianceAlerts, setComplianceAlerts] = useState<ComplianceCheck["alerts"]>([]);
  const [showComplianceWarning, setShowComplianceWarning] = useState(false);
  const [showSanctionsBlock, setShowSanctionsBlock] = useState(false);
  const [sanctionsBlockReason, setSanctionsBlockReason] = useState("");
  const [transferSuccess, setTransferSuccess] = useState<{ hash: string; amount: string; token: string; recipient: string } | null>(null);
  
  // India KYC state
  const [showIndiaKYCForm, setShowIndiaKYCForm] = useState(false);
  const [currentIndiaKYCLevel, setCurrentIndiaKYCLevel] = useState<IndiaKYCLevel>("level_1");
  const [requiredIndiaKYCLevel, setRequiredIndiaKYCLevel] = useState<IndiaKYCLevel>("level_2");
  const [pendingIndiaTravelRulePacket, setPendingIndiaTravelRulePacket] = useState<IndiaTravelRulePacket | null>(null);
  
  // Circle Settlement state
  const [showSettlementDialog, setShowSettlementDialog] = useState(false);
  const [settlementDetails, setSettlementDetails] = useState<{ unsettledAmount: number; threshold: number } | null>(null);
  
  const { toast } = useToast();
  const { rates, isLoading: ratesLoading, error: ratesError } = useExchangeRates();
  const { checkSanctions, getCachedResult, isChecking: isSanctionsChecking } = useSanctionsScreening();
  const { 
    transfer: executeTransfer, 
    recordTransfer,
    txHash: transferTxHash,
    isTransferring, 
    isConfirming: isTransferConfirming,
    isConfirmed: isTransferConfirmed,
    transferError,
    reset: resetTransfer
  } = useTokenTransfer();
  const { addToQueue, checkThreshold } = useCircleSettlement();

  const conversionRate = sourceToken === "USDC" ? rates.USDC[currency] : rates.EURC[currency];
  const maxAmount = sourceToken === "USDC" ? usdcBalance : eurcBalance;
  const currencySymbol = currency === "PHP" ? "₱" : currency === "MXN" ? "$" : "₹";
  const tokenSymbol = sourceToken === "USDC" ? "$" : "€";

  // Fetch saved recipients
  useEffect(() => {
    const fetchRecipients = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('recipients')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching recipients:', error);
        return;
      }

      setSavedRecipients(data || []);
    };

    if (open) {
      fetchRecipients();
    }
  }, [open]);

  // Handle wallet transfer confirmation
  useEffect(() => {
    if (isTransferConfirmed && transferTxHash && method === "transfer") {
      recordTransfer(sourceToken, walletAddress, parseFloat(amount), transferTxHash);
      setTransferSuccess({
        hash: transferTxHash,
        amount: amount,
        token: sourceToken,
        recipient: walletAddress,
      });
      setIsProcessing(false);
      resetTransfer();
    }
  }, [isTransferConfirmed, transferTxHash, method, sourceToken, walletAddress, amount]);

  // Handle transfer errors
  useEffect(() => {
    if (transferError && method === "transfer") {
      toast({
        title: "Transfer Failed",
        description: transferError.message || "Transaction was rejected or failed",
        variant: "destructive",
      });
      setIsProcessing(false);
      resetTransfer();
    }
  }, [transferError, method]);

  // Handle recipient selection
  const handleRecipientSelect = (recipientId: string) => {
    setSelectedRecipientId(recipientId);
    setFormErrors([]);
    
    if (recipientId === "new") {
      setRecipientFirstName("");
      setRecipientMiddleName("");
      setRecipientLastName("");
      setRecipientEmail("");
      setRecipientAddress("");
      setPhoneNumber("");
      return;
    }

    const recipient = savedRecipients.find(r => r.id === recipientId);
    if (recipient) {
      setRecipientFirstName(recipient.first_name || "");
      setRecipientMiddleName(recipient.middle_name || "");
      setRecipientLastName(recipient.last_name || "");
      setRecipientEmail(recipient.email || "");
      setRecipientAddress(recipient.address);
      setPhoneNumber(recipient.phone_number);
      setCurrency(recipient.currency as "PHP" | "MXN" | "INR");
      setMethod(recipient.payment_method as any);
    }
  };

  const resetForm = () => {
    setAmount("");
    setPhoneNumber("");
    setRecipientFirstName("");
    setRecipientMiddleName("");
    setRecipientLastName("");
    setRecipientEmail("");
    setRecipientAddress("");
    setFormErrors([]);
    setWalletAddress("");
    setMethod(null);
    setLoadCarrier(null);
    setBillMerchant(null);
    setBillAccountNumber("");
    setGeneratedRefNumber(null);
    setSourceToken("USDC");
    setSelectedRecipientId("new");
    setMainMenu("main");
    setComplianceAlerts([]);
    setShowComplianceWarning(false);
    setShowSanctionsBlock(false);
    setSanctionsBlockReason("");
    setTransferSuccess(null);
    setVoucherMerchant(null);
    setMxVoucherMerchant(null);
    setInVoucherMerchant(null);
    setShowIndiaKYCForm(false);
    setPendingIndiaTravelRulePacket(null);
  };

  // Check India compliance before processing transaction
  const checkIndiaComplianceBeforeTransaction = async (recipientId: string, amountINR: number): Promise<boolean> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return true;

      // Get user profile for sender info
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_name, last_name, full_name, wallet_address')
        .eq('id', user.id)
        .single();

      // Get recipient info for travel rule
      const { data: recipientData } = await supabase
        .from('recipients')
        .select('*')
        .eq('id', recipientId)
        .single();

      // Get India recipient compliance info
      const recipientCompliance = await getIndiaRecipientCompliance(recipientId);
      if (!recipientCompliance) {
        return true; // No compliance record, allow transaction
      }

      // Check if amount exceeds limits
      const newMonthlyTotal = recipientCompliance.monthlyUsed + amountINR;
      const monthlyLimit = recipientCompliance.monthlyLimit;

      if (newMonthlyTotal > monthlyLimit) {
        // Determine required KYC level upgrade
        setCurrentIndiaKYCLevel(recipientCompliance.level);
        if (recipientCompliance.level === "level_1") {
          setRequiredIndiaKYCLevel("level_2");
        } else if (recipientCompliance.level === "level_2") {
          setRequiredIndiaKYCLevel("level_3");
        }
        setShowIndiaKYCForm(true);
        return false;
      }

      // Run full India compliance check
      const complianceResult = await checkIndiaTransactionCompliance({
        userId: user.id,
        recipientId,
        amountINR,
        amountUSDC: parseFloat(amount),
        dailyTotalINR: recipientCompliance.dailyUsed,
        monthlyTotalINR: recipientCompliance.monthlyUsed,
        recipientLevel: recipientCompliance.level,
        recipientMonthlyLimit: recipientCompliance.monthlyLimit,
      });

      // Handle compliance alerts
      if (complianceResult.alerts.length > 0) {
        const criticalAlerts = complianceResult.alerts.filter(a => a.severity === "critical");
        if (criticalAlerts.length > 0) {
          setComplianceAlerts(complianceResult.alerts);
          setShowComplianceWarning(true);
          return false;
        }
      }

      // Generate India Travel Rule packet if threshold exceeded (₹2,50,000)
      if (requiresIndiaTravelRule(amountINR)) {
        const transactionId = crypto.randomUUID();
        const senderName = profile?.first_name && profile?.last_name 
          ? `${profile.first_name} ${profile.last_name}` 
          : profile?.full_name || 'Unknown Sender';
        
        const travelRulePacket = generateIndiaTravelRulePacket({
          transactionId,
          amountUSDC: parseFloat(amount),
          amountINR,
          fxRate: conversionRate,
          sender: {
            name: senderName,
            address: "United States",
            wallet_address: profile?.wallet_address || "",
          },
          beneficiary: {
            name: recipientData?.name || [recipientFirstName, recipientMiddleName, recipientLastName].filter(Boolean).join(' '),
            upi_id: method === "upi" ? phoneNumber : undefined,
            account_number: recipientData?.clabe || undefined,
            ifsc_code: undefined,
            pan: undefined,
            address: recipientData?.address || recipientAddress,
            phone_number: recipientData?.phone_number || phoneNumber,
          },
          purpose: "FAMILY_MAINTENANCE",
          screeningCompleted: true,
        });

        // Store the packet for saving to database after transaction completes
        setPendingIndiaTravelRulePacket(travelRulePacket);

        console.log("[India Travel Rule] Packet generated for transaction:", transactionId);
        console.log("[India Travel Rule] Amount: ₹" + amountINR.toLocaleString() + " (threshold: ₹" + INDIA_TRAVEL_RULE_THRESHOLD_INR.toLocaleString() + ")");
        console.log("[India Travel Rule] Disbursement rail:", getIndiaDisbursementRail(method || "upi", amountINR));

        toast({
          title: "Travel Rule Compliance",
          description: `India Travel Rule packet generated for ₹${amountINR.toLocaleString()} transaction`,
        });
      } else {
        // Clear any previous packet if below threshold
        setPendingIndiaTravelRulePacket(null);
      }

      // File CTR if required
      if (complianceResult.requiresCTR) {
        await fileIndiaCTR({
          userId: user.id,
          transactionId: crypto.randomUUID(),
          amountINR,
          reason: "FIU-IND CTR - Transaction exceeds ₹10 Lakh threshold",
        });
        toast({
          title: "FIU-IND CTR Filed",
          description: "A Cash Transaction Report has been filed as per PMLA requirements",
        });
      }

      // Update India transaction limits
      await updateIndiaTransactionLimits({
        userId: user.id,
        recipientId,
        amountINR,
      });

      return true;
    } catch (error) {
      console.error("India compliance check error:", error);
      return true; // Allow transaction on error
    }
  };

  // Check compliance before processing transaction
  const checkComplianceBeforeTransaction = async (recipientId: string, amountPHP: number): Promise<ComplianceCheck | null> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Get recipient compliance info
      const recipientCompliance = await getRecipientCompliance(recipientId);
      if (!recipientCompliance) {
        // Create default KYC record for new recipient
        return null;
      }

      // Run compliance check
      const complianceResult = await checkTransactionCompliance({
        userId: user.id,
        recipientId,
        amountPHP,
        amountUSDC: parseFloat(amount),
        dailyTotalPHP: recipientCompliance.dailyUsed,
        monthlyTotalPHP: recipientCompliance.monthlyUsed,
        recipientTier: recipientCompliance.tier,
        recipientMonthlyLimit: recipientCompliance.monthlyLimit,
      });

      return complianceResult;
    } catch (error) {
      console.error("Compliance check error:", error);
      return null;
    }
  };

  const handleCashOut = async () => {
    const numAmount = parseFloat(amount);
    
    // Validation for transfer mode
    if (method === "transfer") {
      if (!walletAddress || !walletAddress.startsWith("0x") || walletAddress.length !== 42) {
        toast({
          title: "Error",
          description: "Please enter a valid BASE wallet address",
          variant: "destructive",
        });
        return;
      }
    } else {
      if (!method) {
        toast({
          title: "Error",
          description: "Please select a payment method",
          variant: "destructive",
        });
        return;
      }

      if ((method === "load" || method === "recarga") && !loadCarrier) {
        toast({
          title: "Error",
          description: "Please select a mobile carrier",
          variant: "destructive",
        });
        return;
      }

      if (method === "bills" && !billMerchant) {
        toast({
          title: "Error",
          description: "Please select a merchant/biller",
          variant: "destructive",
        });
        return;
      }

      if (method === "vouchers" && !voucherMerchant) {
        toast({
          title: "Error",
          description: "Please select a gift voucher",
          variant: "destructive",
        });
        return;
      }

      if (method === "vales" && !mxVoucherMerchant) {
        toast({
          title: "Error",
          description: "Por favor selecciona un vale digital",
          variant: "destructive",
        });
        return;
      }

      if (method === "invouchers" && !inVoucherMerchant) {
        toast({
          title: "Error",
          description: "Please select a digital voucher",
          variant: "destructive",
        });
        return;
      }

      if ((method === "bills" || method === "inbills") && !billAccountNumber.trim()) {
        toast({
          title: "Error",
          description: "Please enter bill account number",
          variant: "destructive",
        });
        return;
      }

      // Skip recipient validation for bills and vouchers payment
      if (method !== "bills" && method !== "vouchers" && method !== "vales" && method !== "inbills" && method !== "invouchers") {
        const validation = validateRecipientFields({
          firstName: recipientFirstName,
          middleName: recipientMiddleName,
          lastName: recipientLastName,
          email: recipientEmail,
          phone: phoneNumber,
          address: recipientAddress,
          country: currency === "PHP" ? "PH" : currency === "MXN" ? "MX" : "IN",
        });
        
        if (!validation.isValid) {
          setFormErrors(validation.errors);
          toast({
            title: "Validation Error",
            description: validation.errors[0],
            variant: "destructive",
          });
          return;
        }
        setFormErrors([]);
      }
    }

    if (isNaN(numAmount) || numAmount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid amount",
        variant: "destructive",
      });
      return;
    }

    if (numAmount > maxAmount) {
      toast({
        title: "Error",
        description: "Insufficient balance",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);

    try {
      // Handle transfer to BASE wallet (no compliance check needed)
      if (method === "transfer") {
        const result = executeTransfer(sourceToken, walletAddress, numAmount);
        
        if (!result.success) {
          toast({
            title: "Transfer Failed",
            description: result.error || "Failed to initiate transfer",
            variant: "destructive",
          });
          setIsProcessing(false);
          return;
        }
        
        toast({
          title: "Transfer Initiated",
          description: `Sending ${tokenSymbol}${numAmount.toFixed(2)} ${sourceToken} to ${walletAddress.slice(0, 6)}...${walletAddress.slice(-4)}. Please confirm in your wallet.`,
        });
        return;
      }

      // Skip compliance for bill payments
      if (method !== "bills" && method !== "inbills" && selectedRecipientId !== "new") {
        // STEP 1: Sanctions Screening (OFAC/AMLC/PEP)
        toast({
          title: "Checking compliance...",
          description: "Running sanctions screening",
        });
        
        // Check for cached result first
        let sanctionsResult = await getCachedResult(selectedRecipientId);
        
        // If no cached result or cache is old, run new check
        if (!sanctionsResult) {
          const fullName = [recipientFirstName, recipientMiddleName, recipientLastName].filter(Boolean).join(' ');
          sanctionsResult = await checkSanctions({
            recipientId: selectedRecipientId,
            name: fullName,
            address: recipientAddress,
          });
        }
        
        // Block transaction if sanctions match found
        if (sanctionsResult.overallStatus === "match") {
          const matchedLists = sanctionsResult.results
            .filter(r => r.result === "match")
            .map(r => r.matchDetails?.listName || r.checkType)
            .join(", ");
          
          setSanctionsBlockReason(
            `Transaction blocked: Recipient matched on ${matchedLists}. ` +
            `This transaction cannot proceed due to regulatory requirements.`
          );
          setShowSanctionsBlock(true);
          setIsProcessing(false);
          return;
        }
        
        // Warn but allow if pending (requires manual review)
        if (sanctionsResult.overallStatus === "pending") {
          toast({
            title: "Sanctions Review Required",
            description: "This transaction requires manual compliance review. Proceeding with caution.",
            variant: "destructive",
          });
        }
        
        // STEP 2: Country-specific compliance check
        if (currency === "INR") {
          // India compliance check (FIU-IND / PMLA)
          const amountINR = numAmount * conversionRate;
          const indiaCompliancePassed = await checkIndiaComplianceBeforeTransaction(selectedRecipientId, amountINR);
          
          if (!indiaCompliancePassed) {
            setIsProcessing(false);
            return;
          }
        } else {
          // Philippines/Mexico compliance check
          const amountLocal = numAmount * conversionRate;
          const complianceResult = await checkComplianceBeforeTransaction(selectedRecipientId, amountLocal);
          
          if (complianceResult) {
            // Check if KYC upgrade is required
            if (complianceResult.requiresKYCUpgrade && complianceResult.requiredTier) {
              // Get current tier from recipient KYC
              const { data: kycData } = await supabase
                .from("recipient_kyc")
                .select("tier")
                .eq("recipient_id", selectedRecipientId)
                .single();
              
              setCurrentRecipientTier((kycData?.tier as KYCTier) || "tier_1");
              setRequiredTier(complianceResult.requiredTier as "tier_2" | "tier_3");
              setIsProcessing(false);
              setShowKYCUpgrade(true);
              return;
            }

            // Show compliance warnings if any
            if (complianceResult.alerts.length > 0) {
              setComplianceAlerts(complianceResult.alerts);
              
              // Check for critical alerts
              const hasCritical = complianceResult.alerts.some(a => a.severity === "critical");
              if (hasCritical && !showComplianceWarning) {
                setShowComplianceWarning(true);
                setIsProcessing(false);
                return;
              }
            }

            // File CTR if required
            if (complianceResult.requiresCTR) {
              const { data: { user } } = await supabase.auth.getUser();
              if (user) {
                await fileCTR({
                  userId: user.id,
                  transactionId: crypto.randomUUID(),
                  amountPHP: amountLocal,
                  reason: "Covered Transaction - Amount exceeds PHP 500,000 threshold",
                });
                toast({
                  title: "CTR Report Filed",
                  description: "A Covered Transaction Report has been filed as required by regulation",
                });
              }
            }

            // Update transaction limits after successful compliance check
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
              await updateTransactionLimits({
                userId: user.id,
                recipientId: selectedRecipientId,
                amountPHP: amountLocal,
              });
            }
          }
        }
      }

      const carrierName = loadCarrier === "smart" ? "Smart" :
                         loadCarrier === "globe" ? "Globe" :
                         loadCarrier === "tnt" ? "Talk 'N Text" :
                         loadCarrier === "dito" ? "DITO" :
                         loadCarrier === "telcel" ? "Telcel" :
                         loadCarrier === "att" ? "AT&T" :
                         loadCarrier === "movistar" ? "Movistar" :
                         loadCarrier === "unefon" ? "Unefon" :
                         loadCarrier === "virgin" ? "Virgin Mobile" :
                         loadCarrier === "jio" ? "Reliance Jio" :
                         loadCarrier === "airtel" ? "Bharti Airtel" :
                         loadCarrier === "vi" ? "Vodafone Idea" :
                         loadCarrier === "bsnl" ? "BSNL" : "";
      const methodName = method === "instapay" ? "Instapay" : 
                         method === "gcash" ? "GCash" : 
                         method === "spei" ? "SPEI" : 
                         method === "oxxo" ? "OXXO" :
                         method === "upi" ? "UPI" :
                         method === "load" ? `${carrierName} Load` :
                         method === "recarga" ? `${carrierName} Recarga` :
                         method === "inload" ? `${carrierName} Recharge` :
                         method === "bills" ? `${billMerchant} Bill Payment` :
                         method === "inbills" ? `${billMerchant} BBPS Payment` : "Unknown";

      // Generate reference number for bill payments
      let refNumber = "";
      if (method === "bills" || method === "inbills") {
        refNumber = `BP${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        setGeneratedRefNumber(refNumber);
      }

    // Save new recipient if needed
    if (selectedRecipientId === "new" && method !== "bills" && method !== "inbills") {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const fullName = [recipientFirstName, recipientMiddleName, recipientLastName].filter(Boolean).join(' ');
        const { error } = await supabase
          .from('recipients')
          .insert({
            user_id: user.id,
            name: fullName,
            first_name: recipientFirstName.trim() || null,
            middle_name: recipientMiddleName.trim() || null,
            last_name: recipientLastName.trim() || null,
            phone_number: phoneNumber,
            email: recipientEmail,
            address: recipientAddress,
            currency: currency,
            payment_method: method || "",
          });

        if (error) {
          console.error('Error saving recipient:', error);
        }
      }
    }

      if (method === "bills" && refNumber) {
        // Save bill payment to database
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const { error: saveError } = await supabase
            .from('bill_payments')
            .insert({
              user_id: user.id,
              reference_number: refNumber,
              merchant: billMerchant,
              account_number: billAccountNumber,
              amount: numAmount * conversionRate,
              currency: currency,
              source_token: sourceToken,
              source_amount: numAmount,
            });

          if (saveError) {
            console.error('Error saving bill payment:', saveError);
          }
        }

        toast({
          title: "Bill Payment Submitted",
          description: `Reference: ${refNumber} | ${tokenSymbol}${numAmount.toFixed(2)} ${sourceToken} → ${currencySymbol}${(numAmount * conversionRate).toFixed(2)} ${currency} to ${billMerchant}`,
        });
        // Don't close dialog yet - show reference number
        setAmount("");
        setPhoneNumber("");
        setRecipientFirstName("");
        setRecipientMiddleName("");
        setRecipientLastName("");
        setRecipientEmail("");
        setRecipientAddress("");
        setBillAccountNumber("");
        setSourceToken("USDC");
        setSelectedRecipientId("new");
        return;
      }

      const displayName = [recipientFirstName, recipientLastName].filter(Boolean).join(' ');
      toast({
        title: "Send initiated",
        description: `${tokenSymbol}${numAmount.toFixed(2)} ${sourceToken} → ${currencySymbol}${(numAmount * conversionRate).toFixed(2)} ${currency} to ${displayName} via ${methodName}`,
      });

      // Send GCash notification email to recipient and bjadina@gmail.com
      if (method === "gcash") {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          const { data: profile } = user ? await supabase
            .from('profiles')
            .select('first_name, last_name, full_name')
            .eq('id', user.id)
            .single() : { data: null };
          
          const senderName = profile?.first_name && profile?.last_name 
            ? `${profile.first_name} ${profile.last_name}` 
            : profile?.full_name || 'RISE on BASE User';

          await supabase.functions.invoke('send-gcash-notification', {
            body: {
              recipientEmail: recipientEmail,
              recipientName: displayName,
              amountUsdc: numAmount,
              exchangeRate: conversionRate,
              sourceToken: sourceToken,
              senderName: senderName,
            },
          });
          console.log('GCash notification email sent successfully');
        } catch (emailError) {
          console.error('Failed to send GCash notification email:', emailError);
          // Don't block the transaction if email fails
        }
      }

      // Save remittance transaction with India Travel Rule packet if applicable
      if (currency === "INR" && pendingIndiaTravelRulePacket && selectedRecipientId !== "new") {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          const amountINR = numAmount * conversionRate;
          const insertData = {
            user_id: user.id,
            recipient_id: selectedRecipientId,
            amount_usdc: numAmount,
            amount_php: 0,
            amount_local_currency: amountINR,
            local_currency: 'INR',
            fx_rate: conversionRate,
            destination_country: 'IN' as const,
            status: 'completed' as const,
            travel_rule_packet: JSON.parse(JSON.stringify(pendingIndiaTravelRulePacket)),
            disbursement_method: method || 'upi',
          };
          
          const { error: remittanceError } = await supabase
            .from('remittance_transactions')
            .insert(insertData);

          if (remittanceError) {
            console.error('Error saving India remittance transaction:', remittanceError);
          } else {
            console.log('[India Travel Rule] Transaction saved with travel_rule_packet');
          }
        }
      }

      // Add to Circle Mint settlement queue after successful Send and Pay
      const isSendAndPayMethod = method === "instapay" || method === "gcash" || method === "spei" || method === "oxxo" || method === "load" || method === "recarga" || method === "upi" || method === "inload";
      if (isSendAndPayMethod) {
        await addToQueue(sourceToken, numAmount);
        
        // Check if threshold is reached for settlement
        const thresholdResult = await checkThreshold(sourceToken);
        if (thresholdResult.shouldSettle) {
          setSettlementDetails({
            unsettledAmount: thresholdResult.unsettledAmount,
            threshold: thresholdResult.threshold,
          });
          // Show settlement dialog after a brief delay
          setTimeout(() => setShowSettlementDialog(true), 500);
        }
      }

      resetForm();
      onOpenChange(false);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        {/* Back button positioned to align with X button */}
        {mainMenu !== "main" && !generatedRefNumber && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute left-4 top-4 h-8 w-8 rounded-sm opacity-70 hover:opacity-100"
            onClick={() => {
              if (mainMenu === "sendpay") {
                setMainMenu("main");
              } else if (mainMenu === "transfer") {
                setMainMenu("main");
                setMethod(null);
                setWalletAddress("");
              } else if (mainMenu === "sendpay-ph" || mainMenu === "sendpay-mx" || mainMenu === "sendpay-in") {
                setMainMenu("sendpay");
                setMethod(null);
              }
            }}
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
        )}
        <DialogHeader>
          <DialogTitle>Send</DialogTitle>
          <DialogDescription>
            Send cash, mobile top ups, digital vouchers and pay bills
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Main Menu Selection */}
          {mainMenu === "main" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>What would you like to do?</Label>
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full h-auto py-4 justify-between"
                  onClick={() => setMainMenu("sendpay")}
                >
                  <div className="flex items-center gap-3">
                    <Send className="w-5 h-5 text-primary" />
                    <div className="text-left">
                      <div className="font-medium">Send and Pay</div>
                      <div className="text-xs text-muted-foreground">Send to local payment methods</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-auto py-4 justify-between"
                  onClick={() => {
                    setMainMenu("transfer");
                    setMethod("transfer");
                  }}
                >
                  <div className="flex items-center gap-3">
                    <Wallet className="w-5 h-5 text-primary" />
                    <div className="text-left">
                      <div className="font-medium">Transfer to Another BASE Wallet</div>
                      <div className="text-xs text-muted-foreground">Send USDC/EURC to any BASE address</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {mainMenu === "sendpay" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Country</Label>
              <div className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full h-auto min-h-[76px] py-4 justify-between"
                  onClick={() => {
                    setMainMenu("sendpay-ph");
                    setCurrency("PHP");
                    setMethod(null);
                  }}
                >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-2xl shrink-0">🇵🇭</span>
                    <div className="text-left min-w-0">
                      <div className="font-medium">Philippines</div>
                      <div className="text-xs text-muted-foreground whitespace-normal break-words">InstaPay, GCash, Load, Bills, Vouchers</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-auto min-h-[76px] py-4 justify-between"
                  onClick={() => {
                    setMainMenu("sendpay-mx");
                    setCurrency("MXN");
                    setMethod(null);
                  }}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-2xl shrink-0">🇲🇽</span>
                    <div className="text-left min-w-0">
                      <div className="font-medium">Mexico</div>
                      <div className="text-xs text-muted-foreground whitespace-normal break-words">SPEI, OXXO, Recarga, Pagar Factura, Vales Digitales</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Button>
                <Button
                  variant="outline"
                  className="w-full h-auto min-h-[76px] py-4 justify-between"
                  onClick={() => {
                    setMainMenu("sendpay-in");
                    setCurrency("INR");
                    setMethod(null);
                  }}
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="text-2xl shrink-0">🇮🇳</span>
                    <div className="text-left min-w-0">
                      <div className="font-medium">India</div>
                      <div className="text-xs text-muted-foreground whitespace-normal break-words">UPI, Mobile Recharge, BBPS Bills, Vouchers</div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </Button>
              </div>
            </div>
          )}

          {/* Transfer Success Screen */}
          {mainMenu === "transfer" && transferSuccess && (
            <div className="space-y-6 py-4">
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 className="w-10 h-10 text-green-500" />
                </div>
                <div>
                  <h3 className="text-xl font-semibold text-foreground">Transfer Complete!</h3>
                  <p className="text-muted-foreground mt-1">
                    Successfully sent {transferSuccess.token}
                  </p>
                </div>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-medium">
                    {transferSuccess.token === "USDC" ? "$" : "€"}{parseFloat(transferSuccess.amount).toFixed(2)} {transferSuccess.token}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Recipient</span>
                  <span className="font-mono text-xs">
                    {transferSuccess.recipient.slice(0, 10)}...{transferSuccess.recipient.slice(-8)}
                  </span>
                </div>
                <div className="border-t border-border pt-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-muted-foreground">Transaction Hash</span>
                    <a
                      href={`https://basescan.org/tx/${transferSuccess.hash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline font-mono text-xs"
                    >
                      {transferSuccess.hash.slice(0, 10)}...{transferSuccess.hash.slice(-8)}
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    window.open(`https://basescan.org/tx/${transferSuccess.hash}`, '_blank');
                  }}
                >
                  <ExternalLink className="w-4 h-4 mr-2" />
                  View on BaseScan
                </Button>
                <Button
                  className="flex-1 bg-gradient-primary"
                  onClick={() => {
                    resetForm();
                    onOpenChange(false);
                  }}
                >
                  Done
                </Button>
              </div>
            </div>
          )}

          {mainMenu === "transfer" && !generatedRefNumber && !transferSuccess && (
            <>
              {/* Source Token Selection */}
              <div className="space-y-3">
                <Label>Send From</Label>
                <div className="grid grid-cols-2 gap-3">
                  <Button
                    variant={sourceToken === "USDC" ? "default" : "outline"}
                    className={sourceToken === "USDC" ? "bg-gradient-primary" : ""}
                    onClick={() => setSourceToken("USDC")}
                  >
                    <DollarSign className="w-4 h-4 mr-2" />
                    USDC
                    <span className="ml-1 text-xs opacity-70">({maxAmount.toFixed(2)})</span>
                  </Button>
                  <Button
                    variant={sourceToken === "EURC" ? "default" : "outline"}
                    className={sourceToken === "EURC" ? "bg-gradient-primary" : ""}
                    onClick={() => setSourceToken("EURC")}
                  >
                    <Euro className="w-4 h-4 mr-2" />
                    EURC
                    <span className="ml-1 text-xs opacity-70">({eurcBalance.toFixed(2)})</span>
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="walletAddress">Recipient BASE Wallet Address</Label>
                <Input
                  id="walletAddress"
                  type="text"
                  placeholder="0x..."
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="amount">Amount ({sourceToken})</Label>
                <Input
                  id="amount"
                  type="number"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  step="0.01"
                  min="0"
                  max={maxAmount}
                />
              </div>

              {/* Transfer Progress Indicator */}
              {(isTransferring || isTransferConfirming) && (
                <div className="p-4 rounded-lg border border-primary/20 bg-primary/5 space-y-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Transfer Progress</span>
                    <span className="text-primary font-medium">
                      {isTransferring ? "Waiting for signature..." : "Confirming on chain..."}
                    </span>
                  </div>
                  
                  {/* Progress Steps */}
                  <div className="flex items-center gap-2">
                    {/* Step 1: Initiated */}
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isTransferring || isTransferConfirming 
                          ? "bg-primary text-primary-foreground" 
                          : "bg-muted text-muted-foreground"
                      }`}>
                        <Check className="w-4 h-4" />
                      </div>
                      <span className="text-xs text-muted-foreground">Initiated</span>
                    </div>
                    
                    {/* Connector */}
                    <div className={`h-0.5 flex-1 ${isTransferring || isTransferConfirming ? "bg-primary" : "bg-muted"}`} />
                    
                    {/* Step 2: Signing */}
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isTransferring 
                          ? "bg-primary text-primary-foreground animate-pulse" 
                          : isTransferConfirming 
                            ? "bg-primary text-primary-foreground" 
                            : "bg-muted text-muted-foreground"
                      }`}>
                        {isTransferring ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Check className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">Signing</span>
                    </div>
                    
                    {/* Connector */}
                    <div className={`h-0.5 flex-1 ${isTransferConfirming ? "bg-primary" : "bg-muted"}`} />
                    
                    {/* Step 3: Confirming */}
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        isTransferConfirming 
                          ? "bg-primary text-primary-foreground animate-pulse" 
                          : "bg-muted text-muted-foreground"
                      }`}>
                        {isTransferConfirming ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RefreshCw className="w-4 h-4" />
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">Confirming</span>
                    </div>
                    
                    {/* Connector */}
                    <div className="h-0.5 flex-1 bg-muted" />
                    
                    {/* Step 4: Complete */}
                    <div className="flex flex-col items-center gap-1 flex-1">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center bg-muted text-muted-foreground">
                        <Check className="w-4 h-4" />
                      </div>
                      <span className="text-xs text-muted-foreground">Complete</span>
                    </div>
                  </div>
                  
                  <p className="text-xs text-center text-muted-foreground">
                    {isTransferring 
                      ? "Please confirm the transaction in your wallet" 
                      : "Waiting for blockchain confirmation..."}
                  </p>
                </div>
              )}

              <Button
                onClick={handleCashOut}
                className="w-full bg-gradient-primary hover:opacity-90"
                size="lg"
                disabled={isProcessing || isTransferring || isTransferConfirming}
              >
                {isProcessing || isTransferring || isTransferConfirming ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {isTransferring ? "Waiting for Wallet..." : isTransferConfirming ? "Confirming..." : "Processing..."}
                  </>
                ) : (
                  'Transfer'
                )}
              </Button>
            </>
          )}

          {mainMenu === "sendpay-ph" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Method</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={method === "instapay" ? "default" : "outline"}
                  className={method === "instapay" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("instapay"); setLoadCarrier(null); }}
                >
                  <Smartphone className="w-4 h-4 mr-2" />
                  InstaPay
                </Button>
                <Button
                  variant={method === "gcash" ? "default" : "outline"}
                  className={method === "gcash" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("gcash"); setLoadCarrier(null); }}
                >
                  <Smartphone className="w-4 h-4 mr-2" />
                  GCash
                </Button>
                <Button
                  variant={method === "load" ? "default" : "outline"}
                  className={method === "load" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("load"); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Mobile Load
                </Button>
                <Button
                  variant={method === "bills" ? "default" : "outline"}
                  className={method === "bills" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("bills"); setLoadCarrier(null); setVoucherMerchant(null); setGeneratedRefNumber(null); }}
                >
                  <Receipt className="w-4 h-4 mr-2" />
                  Pay Bills
                </Button>
                <Button
                  variant={method === "vouchers" ? "default" : "outline"}
                  className={method === "vouchers" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("vouchers"); setLoadCarrier(null); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Gift className="w-4 h-4 mr-2" />
                  Gift Vouchers
                </Button>
              </div>
            </div>
          )}

          {mainMenu === "sendpay-mx" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Seleccionar Método</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={method === "spei" ? "default" : "outline"}
                  className={method === "spei" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("spei"); setLoadCarrier(null); setBillMerchant(null); }}
                >
                  <Smartphone className="w-4 h-4 mr-2" />
                  SPEI
                </Button>
                <Button
                  variant={method === "oxxo" ? "default" : "outline"}
                  className={method === "oxxo" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("oxxo"); setLoadCarrier(null); setBillMerchant(null); }}
                >
                  <Smartphone className="w-4 h-4 mr-2" />
                  OXXO
                </Button>
                <Button
                  variant={method === "recarga" ? "default" : "outline"}
                  className={method === "recarga" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("recarga"); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Recarga
                </Button>
                <Button
                  variant={method === "bills" ? "default" : "outline"}
                  className={method === "bills" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("bills"); setLoadCarrier(null); setMxVoucherMerchant(null); setGeneratedRefNumber(null); }}
                >
                  <Receipt className="w-4 h-4 mr-2" />
                  Pagar Factura
                </Button>
                <Button
                  variant={method === "vales" ? "default" : "outline"}
                  className={method === "vales" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("vales"); setLoadCarrier(null); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Gift className="w-4 h-4 mr-2" />
                  Vales Digitales
                </Button>
              </div>
            </div>
          )}

          {mainMenu === "sendpay-in" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Method</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={method === "upi" ? "default" : "outline"}
                  className={method === "upi" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("upi"); setLoadCarrier(null); setBillMerchant(null); }}
                >
                  <Smartphone className="w-4 h-4 mr-2" />
                  UPI
                </Button>
                <Button
                  variant={method === "inload" ? "default" : "outline"}
                  className={method === "inload" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("inload"); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Phone className="w-4 h-4 mr-2" />
                  Mobile Recharge
                </Button>
                <Button
                  variant={method === "inbills" ? "default" : "outline"}
                  className={method === "inbills" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("inbills"); setLoadCarrier(null); setInVoucherMerchant(null); setGeneratedRefNumber(null); }}
                >
                  <Receipt className="w-4 h-4 mr-2" />
                  BBPS Bills
                </Button>
                <Button
                  variant={method === "invouchers" ? "default" : "outline"}
                  className={method === "invouchers" ? "bg-gradient-primary" : ""}
                  onClick={() => { setMethod("invouchers"); setLoadCarrier(null); setBillMerchant(null); setBillAccountNumber(""); setGeneratedRefNumber(null); }}
                >
                  <Gift className="w-4 h-4 mr-2" />
                  Digital Vouchers
                </Button>
              </div>
            </div>
          )}

          {/* Recipient Selection - hide for bills, vouchers, vales, and transfer */}
          {method && method !== "bills" && method !== "vouchers" && method !== "vales" && method !== "inbills" && method !== "invouchers" && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Recipient</Label>
              <Select value={selectedRecipientId} onValueChange={handleRecipientSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose recipient" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">
                    <div className="flex items-center gap-2">
                      <UserPlus className="w-4 h-4" />
                      <span>Add New Recipient</span>
                    </div>
                  </SelectItem>
                  {savedRecipients.map((recipient) => {
                    const displayName = [recipient.first_name, recipient.last_name].filter(Boolean).join(' ') || recipient.name;
                    return (
                      <SelectItem key={recipient.id} value={recipient.id}>
                        {displayName} - {recipient.phone_number}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
              
              {/* Transaction Limit Tracker for selected recipient */}
              {selectedRecipientId !== "new" && (
                <TransactionLimitTracker 
                  recipientId={selectedRecipientId} 
                  className="mt-3"
                />
              )}
            </div>
          )}

          {/* Compliance Warnings */}
          {showComplianceWarning && complianceAlerts.length > 0 && (
            <div className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span className="font-medium text-amber-500">Compliance Notice</span>
              </div>
              <div className="space-y-2">
                {complianceAlerts.map((alert, index) => (
                  <div 
                    key={index} 
                    className={`text-sm p-2 rounded ${
                      alert.severity === "critical" 
                        ? "bg-destructive/10 text-destructive" 
                        : alert.severity === "warning"
                        ? "bg-amber-500/10 text-amber-600"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {alert.severity === "critical" ? (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <Shield className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <span>{alert.message}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowComplianceWarning(false);
                    setComplianceAlerts([]);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  className="bg-amber-500 hover:bg-amber-600"
                  onClick={() => {
                    setShowComplianceWarning(false);
                    // Re-trigger handleCashOut which will now proceed
                    handleCashOut();
                  }}
                >
                  Acknowledge & Proceed
                </Button>
              </div>
            </div>
          )}

          {/* Sanctions Block Warning */}
          {showSanctionsBlock && (
            <div className="rounded-lg border border-destructive bg-destructive/10 p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-destructive" />
                <span className="font-medium text-destructive">Transaction Blocked</span>
              </div>
              <p className="text-sm text-destructive/90">
                {sanctionsBlockReason}
              </p>
              <p className="text-xs text-muted-foreground">
                If you believe this is an error, please contact compliance support.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowSanctionsBlock(false);
                  setSanctionsBlockReason("");
                  resetForm();
                }}
              >
                Close
              </Button>
            </div>
          )}

          {/* Recipient Name Fields - hide for bills, vouchers, vales, and transfer */}
          {method && method !== "bills" && method !== "vouchers" && method !== "vales" && method !== "transfer" && !generatedRefNumber && (
            <>
              {formErrors.length > 0 && (
                <div className="rounded-md border border-destructive/50 bg-destructive/10 p-3 space-y-1">
                  {formErrors.map((error, index) => (
                    <p key={index} className="text-sm text-destructive">{error}</p>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="recipientFirstName">First Name *</Label>
                <Input
                  id="recipientFirstName"
                  type="text"
                  placeholder="Enter first name"
                  value={recipientFirstName}
                  onChange={(e) => setRecipientFirstName(e.target.value)}
                  disabled={selectedRecipientId !== "new"}
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipientMiddleName">Middle Name</Label>
                <Input
                  id="recipientMiddleName"
                  type="text"
                  placeholder="Enter middle name"
                  value={recipientMiddleName}
                  onChange={(e) => setRecipientMiddleName(e.target.value)}
                  disabled={selectedRecipientId !== "new"}
                  maxLength={100}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="recipientLastName">Last Name *</Label>
                <Input
                  id="recipientLastName"
                  type="text"
                  placeholder="Enter last name"
                  value={recipientLastName}
                  onChange={(e) => setRecipientLastName(e.target.value)}
                  disabled={selectedRecipientId !== "new"}
                  maxLength={100}
                />
              </div>
            </>
          )}

          {/* Recipient Email - hide for bills, vouchers, vales, and transfer */}
          {method && method !== "bills" && method !== "vouchers" && method !== "vales" && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-2">
              <Label htmlFor="recipientEmail">Email *</Label>
              <Input
                id="recipientEmail"
                type="email"
                placeholder="Enter email address"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                disabled={selectedRecipientId !== "new"}
                maxLength={255}
              />
            </div>
          )}

          {/* Recipient Address - hide for bills, vouchers, vales, and transfer */}
          {method && method !== "bills" && method !== "vouchers" && method !== "vales" && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-2">
              <Label htmlFor="recipientAddress">Address</Label>
              <Input
                id="recipientAddress"
                type="text"
                placeholder="Enter recipient address"
                value={recipientAddress}
                onChange={(e) => setRecipientAddress(e.target.value)}
                disabled={selectedRecipientId !== "new"}
              />
            </div>
          )}

          {/* Source Token Selection - hide for transfer (already shown) and when reference shown */}
          {method && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Send From</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={sourceToken === "USDC" ? "default" : "outline"}
                  className={sourceToken === "USDC" ? "bg-gradient-primary" : ""}
                  onClick={() => setSourceToken("USDC")}
                >
                  <DollarSign className="w-4 h-4 mr-2" />
                  USDC
                  <span className="ml-1 text-xs opacity-70">({maxAmount.toFixed(2)})</span>
                </Button>
                <Button
                  variant={sourceToken === "EURC" ? "default" : "outline"}
                  className={sourceToken === "EURC" ? "bg-gradient-primary" : ""}
                  onClick={() => setSourceToken("EURC")}
                >
                  <Euro className="w-4 h-4 mr-2" />
                  EURC
                  <span className="ml-1 text-xs opacity-70">({eurcBalance.toFixed(2)})</span>
                </Button>
              </div>
            </div>
          )}

          {/* Carrier Selection for Load (PH) */}
          {method === "load" && (
            <div className="space-y-3">
              <Label>Select Carrier</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={loadCarrier === "smart" ? "default" : "outline"}
                  className={loadCarrier === "smart" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("smart")}
                >
                  Smart
                </Button>
                <Button
                  variant={loadCarrier === "globe" ? "default" : "outline"}
                  className={loadCarrier === "globe" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("globe")}
                >
                  Globe
                </Button>
                <Button
                  variant={loadCarrier === "tnt" ? "default" : "outline"}
                  className={loadCarrier === "tnt" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("tnt")}
                >
                  Talk 'N Text
                </Button>
                <Button
                  variant={loadCarrier === "dito" ? "default" : "outline"}
                  className={loadCarrier === "dito" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("dito")}
                >
                  DITO
                </Button>
              </div>
            </div>
          )}

          {/* Carrier Selection for Recarga (MX) */}
          {method === "recarga" && (
            <div className="space-y-3">
              <Label>Select Carrier</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={loadCarrier === "telcel" ? "default" : "outline"}
                  className={loadCarrier === "telcel" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("telcel")}
                >
                  Telcel
                </Button>
                <Button
                  variant={loadCarrier === "att" ? "default" : "outline"}
                  className={loadCarrier === "att" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("att")}
                >
                  AT&T
                </Button>
                <Button
                  variant={loadCarrier === "movistar" ? "default" : "outline"}
                  className={loadCarrier === "movistar" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("movistar")}
                >
                  Movistar
                </Button>
                <Button
                  variant={loadCarrier === "unefon" ? "default" : "outline"}
                  className={loadCarrier === "unefon" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("unefon")}
                >
                  Unefon
                </Button>
                <Button
                  variant={loadCarrier === "virgin" ? "default" : "outline"}
                  className={`col-span-2 ${loadCarrier === "virgin" ? "bg-gradient-primary" : ""}`}
                  onClick={() => setLoadCarrier("virgin")}
                >
                  Virgin Mobile
                </Button>
              </div>
            </div>
          )}

          {/* Carrier Selection for Mobile Recharge (IN) */}
          {method === "inload" && (
            <div className="space-y-3">
              <Label>Select Carrier</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={loadCarrier === "jio" ? "default" : "outline"}
                  className={loadCarrier === "jio" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("jio")}
                >
                  Reliance Jio
                </Button>
                <Button
                  variant={loadCarrier === "airtel" ? "default" : "outline"}
                  className={loadCarrier === "airtel" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("airtel")}
                >
                  Bharti Airtel
                </Button>
                <Button
                  variant={loadCarrier === "vi" ? "default" : "outline"}
                  className={loadCarrier === "vi" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("vi")}
                >
                  Vodafone Idea
                </Button>
                <Button
                  variant={loadCarrier === "bsnl" ? "default" : "outline"}
                  className={loadCarrier === "bsnl" ? "bg-gradient-primary" : ""}
                  onClick={() => setLoadCarrier("bsnl")}
                >
                  BSNL
                </Button>
              </div>
            </div>
          )}

          {/* Merchant Selection for Bills (PH) */}
          {method === "bills" && currency === "PHP" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Merchant/Biller</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={billMerchant === "Meralco" ? "default" : "outline"}
                  className={billMerchant === "Meralco" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Meralco")}
                >
                  Meralco
                </Button>
                <Button
                  variant={billMerchant === "Manila Water" ? "default" : "outline"}
                  className={billMerchant === "Manila Water" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Manila Water")}
                >
                  Manila Water
                </Button>
                <Button
                  variant={billMerchant === "PLDT" ? "default" : "outline"}
                  className={billMerchant === "PLDT" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("PLDT")}
                >
                  PLDT
                </Button>
                <Button
                  variant={billMerchant === "Globe" ? "default" : "outline"}
                  className={billMerchant === "Globe" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Globe")}
                >
                  Globe
                </Button>
                <Button
                  variant={billMerchant === "Smart" ? "default" : "outline"}
                  className={billMerchant === "Smart" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Smart")}
                >
                  Smart
                </Button>
                <Button
                  variant={billMerchant === "Converge" ? "default" : "outline"}
                  className={billMerchant === "Converge" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Converge")}
                >
                  Converge
                </Button>
                <Button
                  variant={billMerchant === "Maynilad" ? "default" : "outline"}
                  className={billMerchant === "Maynilad" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Maynilad")}
                >
                  Maynilad
                </Button>
                <Button
                  variant={billMerchant === "Sky Cable" ? "default" : "outline"}
                  className={billMerchant === "Sky Cable" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Sky Cable")}
                >
                  Sky Cable
                </Button>
              </div>
              <Button
                variant="ghost"
                className="w-full mt-2 text-muted-foreground"
                onClick={() => setShowHistory(true)}
              >
                <History className="w-4 h-4 mr-2" />
                View Payment History
              </Button>
            </div>
          )}

          {/* Merchant Selection for Pagar Facturas (MX) */}
          {method === "bills" && currency === "MXN" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Seleccionar Empresa</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={billMerchant === "CFE" ? "default" : "outline"}
                  className={billMerchant === "CFE" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("CFE")}
                >
                  CFE
                </Button>
                <Button
                  variant={billMerchant === "Telmex" ? "default" : "outline"}
                  className={billMerchant === "Telmex" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Telmex")}
                >
                  Telmex
                </Button>
                <Button
                  variant={billMerchant === "Izzi" ? "default" : "outline"}
                  className={billMerchant === "Izzi" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Izzi")}
                >
                  Izzi
                </Button>
                <Button
                  variant={billMerchant === "Totalplay" ? "default" : "outline"}
                  className={billMerchant === "Totalplay" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Totalplay")}
                >
                  Totalplay
                </Button>
                <Button
                  variant={billMerchant === "Megacable" ? "default" : "outline"}
                  className={billMerchant === "Megacable" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Megacable")}
                >
                  Megacable
                </Button>
                <Button
                  variant={billMerchant === "Sky" ? "default" : "outline"}
                  className={billMerchant === "Sky" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Sky")}
                >
                  Sky
                </Button>
                <Button
                  variant={billMerchant === "SADM" ? "default" : "outline"}
                  className={billMerchant === "SADM" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("SADM")}
                >
                  SADM (Agua)
                </Button>
                <Button
                  variant={billMerchant === "Naturgy" ? "default" : "outline"}
                  className={billMerchant === "Naturgy" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Naturgy")}
                >
                  Naturgy (Gas)
                </Button>
              </div>
              <Button
                variant="ghost"
                className="w-full mt-2 text-muted-foreground"
                onClick={() => setShowHistory(true)}
              >
                <History className="w-4 h-4 mr-2" />
                Ver Historial de Pagos
              </Button>
            </div>
          )}

          {/* Gift Voucher Selection (PH) */}
          {method === "vouchers" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Gift Voucher</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={voucherMerchant === "Jollibee" ? "default" : "outline"}
                  className={`h-auto py-4 ${voucherMerchant === "Jollibee" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setVoucherMerchant("Jollibee")}
                >
                  <div className="flex flex-col items-center gap-2">
                    <img src={jollibeeLogo} alt="Jollibee" className="w-16 h-16 object-contain rounded-lg" />
                    <span className="font-medium">Jollibee</span>
                  </div>
                </Button>
                <Button
                  variant={voucherMerchant === "Alfamart" ? "default" : "outline"}
                  className={`h-auto py-4 ${voucherMerchant === "Alfamart" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setVoucherMerchant("Alfamart")}
                >
                  <div className="flex flex-col items-center gap-2">
                    <img src={alfamartLogo} alt="Alfamart" className="w-16 h-16 object-contain rounded-lg" />
                    <span className="font-medium">Alfamart</span>
                  </div>
                </Button>
              </div>
            </div>
          )}

          {/* Vales Digitales Selection (MX) */}
          {method === "vales" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Seleccionar Vale Digital</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={mxVoucherMerchant === "OXXO" ? "default" : "outline"}
                  className={`h-auto py-4 ${mxVoucherMerchant === "OXXO" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setMxVoucherMerchant("OXXO")}
                >
                  <div className="flex flex-col items-center gap-2">
                    <img src={oxxoLogo} alt="OXXO" className="w-16 h-16 object-contain rounded-lg" />
                    <span className="font-medium">OXXO</span>
                  </div>
                </Button>
                <Button
                  variant={mxVoucherMerchant === "7-Eleven" ? "default" : "outline"}
                  className={`h-auto py-4 ${mxVoucherMerchant === "7-Eleven" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setMxVoucherMerchant("7-Eleven")}
                >
                  <div className="flex flex-col items-center gap-2">
                    <img src={sevenElevenLogo} alt="7-Eleven" className="w-16 h-16 object-contain rounded-lg" />
                    <span className="font-medium">7-Eleven</span>
                  </div>
                </Button>
                <Button
                  variant={mxVoucherMerchant === "Circle K" ? "default" : "outline"}
                  className={`h-auto py-4 ${mxVoucherMerchant === "Circle K" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setMxVoucherMerchant("Circle K")}
                >
                  <div className="flex flex-col items-center gap-2">
                    <img src={circleKLogo} alt="Circle K" className="w-16 h-16 object-contain rounded-lg" />
                    <span className="font-medium">Circle K</span>
                  </div>
                </Button>
              </div>
            </div>
          )}

          {/* BBPS Bill Payment Selection (IN) */}
          {method === "inbills" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Biller (via BBPS)</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={billMerchant === "Electricity" ? "default" : "outline"}
                  className={billMerchant === "Electricity" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Electricity")}
                >
                  Electricity
                </Button>
                <Button
                  variant={billMerchant === "Water" ? "default" : "outline"}
                  className={billMerchant === "Water" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Water")}
                >
                  Water
                </Button>
                <Button
                  variant={billMerchant === "Gas" ? "default" : "outline"}
                  className={billMerchant === "Gas" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Gas")}
                >
                  Gas (Piped)
                </Button>
                <Button
                  variant={billMerchant === "DTH" ? "default" : "outline"}
                  className={billMerchant === "DTH" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("DTH")}
                >
                  DTH / Cable
                </Button>
                <Button
                  variant={billMerchant === "Broadband" ? "default" : "outline"}
                  className={billMerchant === "Broadband" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Broadband")}
                >
                  Broadband
                </Button>
                <Button
                  variant={billMerchant === "Landline" ? "default" : "outline"}
                  className={billMerchant === "Landline" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Landline")}
                >
                  Landline
                </Button>
                <Button
                  variant={billMerchant === "Insurance" ? "default" : "outline"}
                  className={billMerchant === "Insurance" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("Insurance")}
                >
                  Insurance
                </Button>
                <Button
                  variant={billMerchant === "School Fees" ? "default" : "outline"}
                  className={billMerchant === "School Fees" ? "bg-gradient-primary" : ""}
                  onClick={() => setBillMerchant("School Fees")}
                >
                  School Fees
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Powered by Bharat Bill Payment System (BBPS) - Connected to 21,000+ billers
              </p>
              <Button
                variant="ghost"
                className="w-full mt-2 text-muted-foreground"
                onClick={() => setShowHistory(true)}
              >
                <History className="w-4 h-4 mr-2" />
                View Payment History
              </Button>
            </div>
          )}

          {/* Digital Vouchers Selection (IN) */}
          {method === "invouchers" && !generatedRefNumber && (
            <div className="space-y-3">
              <Label>Select Digital Voucher</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={inVoucherMerchant === "Amazon" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Amazon" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Amazon")}
                >
                  <span className="font-medium">Amazon India</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "Flipkart" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Flipkart" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Flipkart")}
                >
                  <span className="font-medium">Flipkart</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "Swiggy" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Swiggy" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Swiggy")}
                >
                  <span className="font-medium">Swiggy</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "Zomato" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Zomato" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Zomato")}
                >
                  <span className="font-medium">Zomato</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "BigBasket" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "BigBasket" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("BigBasket")}
                >
                  <span className="font-medium">BigBasket</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "JioMart" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "JioMart" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("JioMart")}
                >
                  <span className="font-medium">JioMart</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "Nykaa" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Nykaa" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Nykaa")}
                >
                  <span className="font-medium">Nykaa</span>
                </Button>
                <Button
                  variant={inVoucherMerchant === "Croma" ? "default" : "outline"}
                  className={`h-auto py-3 ${inVoucherMerchant === "Croma" ? "ring-2 ring-primary" : ""}`}
                  onClick={() => setInVoucherMerchant("Croma")}
                >
                  <span className="font-medium">Croma</span>
                </Button>
              </div>
            </div>
          )}

          {(method === "bills" || method === "inbills") && billMerchant && !generatedRefNumber && (
            <div className="space-y-2">
              <Label htmlFor="billAccount">
                {currency === "MXN" ? `Número de Cuenta ${billMerchant}` : 
                 currency === "INR" ? `${billMerchant} Consumer Number` :
                 `${billMerchant} Account Number`}
              </Label>
              <Input
                id="billAccount"
                type="text"
                placeholder={currency === "MXN" ? "Ingresa tu número de cuenta" : 
                             currency === "INR" ? "Enter consumer number" :
                             "Enter your account number"}
                value={billAccountNumber}
                onChange={(e) => setBillAccountNumber(e.target.value)}
              />
            </div>
          )}

          {/* Generated Reference Number Display */}
          {generatedRefNumber && (
            <div className="space-y-3 p-4 bg-primary/10 rounded-lg border border-primary/20">
              <div className="flex items-center gap-2 text-primary">
                <Check className="w-5 h-5" />
                <span className="font-semibold">Payment Submitted Successfully!</span>
              </div>
              <div className="space-y-2">
                <Label className="text-muted-foreground">Reference Number</Label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 p-3 bg-background rounded-md font-mono text-lg tracking-wider">
                    {generatedRefNumber}
                  </code>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => {
                      navigator.clipboard.writeText(generatedRefNumber);
                      setCopiedRef(true);
                      setTimeout(() => setCopiedRef(false), 2000);
                    }}
                  >
                    {copiedRef ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  Save this reference number for your records. Your bill payment to {billMerchant} is being processed.
                </p>
              </div>
              <Button
                className="w-full"
                variant="outline"
                onClick={() => {
                  resetForm();
                  onOpenChange(false);
                }}
              >
                Done
              </Button>
            </div>
          )}

          {/* Amount Input - hide for transfer (already shown) and when reference shown */}
          {method && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-2">
              <Label htmlFor="amount">Amount ({sourceToken})</Label>
              <Input
                id="amount"
                type="number"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                step="0.01"
                min="0"
                max={maxAmount}
              />
              {amount && (
                <p className="text-sm text-muted-foreground">
                  ≈ {currencySymbol}{(parseFloat(amount || "0") * conversionRate).toFixed(2)} {currency}
                </p>
              )}
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                {ratesLoading ? (
                  <RefreshCw className="w-3 h-3 animate-spin" />
                ) : ratesError ? (
                  <span className="text-destructive">Using fallback rates</span>
                ) : (
                  <>
                    <span>Rate: 1 {sourceToken} = {conversionRate.toFixed(2)} {currency}</span>
                    <span className="text-muted-foreground/60">• ECB reference rate</span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Phone Number / Account Number - hide for bills, transfer, and when reference shown */}
          {method && method !== "bills" && method !== "inbills" && method !== "transfer" && !generatedRefNumber && (
            <div className="space-y-2">
              <Label htmlFor="phone">
                {method === "instapay" ? "Account Number" : 
                 method === "gcash" ? "GCash Number" : 
                 method === "spei" ? "CLABE Number" :
                 method === "upi" ? "UPI ID / Mobile Number" :
                 method === "load" ? "Mobile Number" :
                 method === "recarga" ? "Número Celular" :
                 method === "inload" ? "Mobile Number" : 
                 "Phone Number"}
              </Label>
              <div className="flex gap-2">
                {method !== "instapay" && method !== "spei" && method !== "upi" && (
                  <div className="flex items-center px-3 bg-muted rounded-md border border-input text-sm text-muted-foreground">
                    {currency === "PHP" ? "+63" : currency === "MXN" ? "+52" : "+91"}
                  </div>
                )}
                <Input
                  id="phone"
                  type="tel"
                  placeholder={
                    method === "spei" ? "18-digit CLABE" : 
                    method === "instapay" ? "Account number" :
                    method === "upi" ? "name@upi or mobile number" :
                    currency === "PHP" ? phoneConfig.PH.placeholder :
                    currency === "MXN" ? phoneConfig.MX.placeholder :
                    phoneConfig.IN.placeholder
                  }
                  value={phoneNumber}
                  onChange={(e) => {
                    // Allow digits and @ for UPI IDs
                    const value = method === "upi" 
                      ? e.target.value.replace(/[^\w@.\s]/g, '')
                      : e.target.value.replace(/[^\d\s]/g, '');
                    setPhoneNumber(value);
                  }}
                  onBlur={() => {
                    // Format phone number on blur
                    if (phoneNumber && method !== "spei" && method !== "instapay" && method !== "upi") {
                      const countryCode: CountryCode = currency === "PHP" ? "PH" : currency === "MXN" ? "MX" : "IN";
                      const formatted = formatPhoneNumber(phoneNumber, countryCode);
                      setPhoneNumber(formatted);
                    }
                  }}
                  disabled={selectedRecipientId !== "new"}
                  className="flex-1"
                />
              </div>
              {method !== "instapay" && method !== "spei" && method !== "upi" && (
                <p className="text-xs text-muted-foreground">
                  {currency === "PHP" 
                    ? "Philippine mobile format: 09XX XXX XXXX" 
                    : currency === "MXN"
                    ? "Mexican mobile format: XXX XXX XXXX"
                    : "Indian mobile format: XXXXX XXXXX"}
                </p>
              )}
              {method === "upi" && (
                <p className="text-xs text-muted-foreground">
                  Enter UPI ID (e.g., name@paytm) or mobile number linked to UPI
                </p>
              )}
            </div>
          )}

          {/* Confirm Button - hide for transfer (has its own) and when reference shown */}
          {method && method !== "transfer" && !generatedRefNumber && !showSanctionsBlock && (
            <Button
              onClick={handleCashOut}
              className="w-full bg-gradient-primary hover:opacity-90"
              size="lg"
              disabled={isProcessing || isSanctionsChecking}
            >
              {isProcessing || isSanctionsChecking ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isSanctionsChecking ? "Screening..." : "Processing..."}
                </>
              ) : method === "bills" ? (
                'Pay Bill'
              ) : (
                'Confirm Send'
              )}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>

      <BillPaymentHistory open={showHistory} onOpenChange={setShowHistory} />
      
      {/* KYC Tier Upgrade Dialog */}
      {selectedRecipientId !== "new" && (
        <KYCTierUpgrade
          open={showKYCUpgrade}
          onOpenChange={setShowKYCUpgrade}
          recipientId={selectedRecipientId}
          currentTier={currentRecipientTier}
          requiredTier={requiredTier}
          onUpgradeComplete={() => {
            setShowKYCUpgrade(false);
            toast({
              title: "KYC Upgraded",
              description: "You can now proceed with your transaction",
            });
          }}
        />
      )}
      
      {/* India KYC Form Dialog */}
      {selectedRecipientId !== "new" && currency === "INR" && (
        <Dialog open={showIndiaKYCForm} onOpenChange={setShowIndiaKYCForm}>
          <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>India KYC Verification Required</DialogTitle>
              <DialogDescription>
                Your transaction requires KYC Level {requiredIndiaKYCLevel.replace("level_", "")} verification
              </DialogDescription>
            </DialogHeader>
            <IndiaKYCForm
              level={requiredIndiaKYCLevel}
              onSubmit={async (data: IndiaKYCData) => {
                try {
                  // Update recipient KYC with India-specific data
                  const { error } = await supabase
                    .from("recipient_kyc")
                    .upsert({
                      recipient_id: selectedRecipientId,
                      tier: data.level === "level_1" ? "tier_1" : data.level === "level_2" ? "tier_2" : "tier_3",
                      gov_id_type: "PAN_AADHAAR",
                      gov_id_number: data.panNumber,
                      gov_id_verified: true,
                      proof_of_address: data.proofOfAddress,
                      employer: data.employer,
                      job_title: data.occupation,
                      source_of_wealth: data.sourceOfFunds,
                    });

                  if (error) throw error;

                  setShowIndiaKYCForm(false);
                  toast({
                    title: "KYC Verified",
                    description: `India KYC Level ${data.level.replace("level_", "")} verification completed`,
                  });
                } catch (error) {
                  console.error("India KYC update error:", error);
                  toast({
                    title: "KYC Update Failed",
                    description: "Please try again",
                    variant: "destructive",
                  });
                }
              }}
              onLevelChange={setRequiredIndiaKYCLevel}
              loading={isProcessing}
            />
          </DialogContent>
        </Dialog>
      )}
      
      {/* Circle Mint Settlement Dialog */}
      {settlementDetails && (
        <CircleSettlementDialog
          open={showSettlementDialog}
          onOpenChange={setShowSettlementDialog}
          token={sourceToken}
          unsettledAmount={settlementDetails.unsettledAmount}
          threshold={settlementDetails.threshold}
          onSettlementComplete={() => {
            setSettlementDetails(null);
          }}
        />
      )}
    </>
  );
};
