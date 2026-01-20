/**
 * India Travel Rule Implementation
 * Per RBI Master Direction on KYC, PMLA 2002, and FATF Recommendation 16
 * Required for transfers >= ₹2,50,000
 */

export interface IndiaTravelRuleSender {
  name: string;
  address: string;
  wallet_address: string;
  date_of_birth?: string;
  nationality?: string;
}

export interface IndiaTravelRuleBeneficiary {
  name: string;
  upi_id?: string;
  account_number?: string;
  ifsc_code?: string;
  pan?: string; // Permanent Account Number (10 alphanumeric)
  aadhaar_last4?: string;
  address?: string;
  phone_number?: string;
}

export interface IndiaTravelRuleVASP {
  name: string;
  lei?: string;
  country: string;
  rbi_registration?: string;
}

export interface IndiaTravelRulePacket {
  version: "1.0";
  generated_at: string;
  transaction_id: string;
  amount: {
    value_inr: number;
    value_usdc: number;
    fx_rate: number;
  };
  sender: IndiaTravelRuleSender;
  beneficiary: IndiaTravelRuleBeneficiary;
  originating_vasp: IndiaTravelRuleVASP;
  beneficiary_vasp?: IndiaTravelRuleVASP;
  purpose: "FAMILY_MAINTENANCE" | "GIFT" | "MEDICAL" | "EDUCATION" | "OTHER";
  screening_completed: boolean;
  compliance_notes?: string;
}

// Threshold for India Travel Rule requirement (₹2,50,000)
export const INDIA_TRAVEL_RULE_THRESHOLD_INR = 250000;
export const INDIA_TRAVEL_RULE_THRESHOLD_USD = 3000; // Approximate at ~83 INR/USD

/**
 * Check if an India transaction requires Travel Rule compliance
 */
export function requiresIndiaTravelRule(amountINR: number): boolean {
  return amountINR >= INDIA_TRAVEL_RULE_THRESHOLD_INR;
}

/**
 * Generate an India Travel Rule packet
 */
export function generateIndiaTravelRulePacket(params: {
  transactionId: string;
  amountUSDC: number;
  amountINR: number;
  fxRate: number;
  sender: IndiaTravelRuleSender;
  beneficiary: IndiaTravelRuleBeneficiary;
  beneficiaryVASP?: IndiaTravelRuleVASP;
  purpose?: IndiaTravelRulePacket["purpose"];
  screeningCompleted?: boolean;
}): IndiaTravelRulePacket {
  return {
    version: "1.0",
    generated_at: new Date().toISOString(),
    transaction_id: params.transactionId,
    amount: {
      value_inr: params.amountINR,
      value_usdc: params.amountUSDC,
      fx_rate: params.fxRate,
    },
    sender: params.sender,
    beneficiary: params.beneficiary,
    originating_vasp: {
      name: "RISE on BASE",
      country: "US",
    },
    beneficiary_vasp: params.beneficiaryVASP,
    purpose: params.purpose || "FAMILY_MAINTENANCE",
    screening_completed: params.screeningCompleted ?? false,
  };
}

/**
 * Validate India Travel Rule packet completeness
 */
export function validateIndiaTravelRulePacket(packet: IndiaTravelRulePacket): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Sender validation
  if (!packet.sender.name) errors.push("Sender name is required");
  if (!packet.sender.address) errors.push("Sender address is required");
  if (!packet.sender.wallet_address) errors.push("Sender wallet address is required");

  // Beneficiary validation
  if (!packet.beneficiary.name) errors.push("Beneficiary name is required");
  
  // Must have at least one payment identifier
  const hasPaymentId = 
    packet.beneficiary.upi_id || 
    (packet.beneficiary.account_number && packet.beneficiary.ifsc_code);
  
  if (!hasPaymentId) {
    errors.push("Beneficiary must have either UPI ID or Bank Account with IFSC");
  }

  // Validate UPI ID format if provided
  if (packet.beneficiary.upi_id) {
    const upiRegex = /^[\w.\-]+@[\w]+$/;
    if (!upiRegex.test(packet.beneficiary.upi_id)) {
      errors.push("Invalid UPI ID format (expected: name@bank)");
    }
  }

  // Validate IFSC format if provided
  if (packet.beneficiary.ifsc_code) {
    const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    if (!ifscRegex.test(packet.beneficiary.ifsc_code.toUpperCase())) {
      errors.push("Invalid IFSC code format (expected: 11 characters, e.g., HDFC0001234)");
    }
  }

  // Validate PAN format if provided
  if (packet.beneficiary.pan) {
    const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
    if (!panRegex.test(packet.beneficiary.pan.toUpperCase())) {
      errors.push("Invalid PAN format (expected: ABCDE1234F)");
    }
  }

  // Amount validation
  if (!packet.amount.value_inr || packet.amount.value_inr <= 0) {
    errors.push("Valid INR amount is required");
  }

  // Screening validation
  if (!packet.screening_completed) {
    errors.push("Sanctions screening must be completed");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Format India Travel Rule packet for transmission
 */
export function formatIndiaTravelRuleForTransmission(packet: IndiaTravelRulePacket): string {
  return JSON.stringify(packet, null, 2);
}

/**
 * Validate UPI ID format
 */
export function validateUPIId(upiId: string): { valid: boolean; error?: string } {
  if (!upiId) {
    return { valid: false, error: "UPI ID is required" };
  }
  
  // UPI ID format: name@bank (e.g., user@paytm, 9876543210@ybl)
  const upiRegex = /^[\w.\-]+@[\w]+$/;
  if (!upiRegex.test(upiId)) {
    return { valid: false, error: "Invalid UPI ID format. Expected format: name@bank" };
  }
  
  return { valid: true };
}

/**
 * Validate IFSC code
 */
export function validateIFSC(ifsc: string): { valid: boolean; error?: string } {
  if (!ifsc) {
    return { valid: false, error: "IFSC code is required" };
  }
  
  // IFSC format: 4 letters (bank code) + 0 + 6 alphanumeric (branch code)
  const ifscRegex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  if (!ifscRegex.test(ifsc.toUpperCase())) {
    return { valid: false, error: "Invalid IFSC code. Expected format: HDFC0001234" };
  }
  
  return { valid: true };
}

/**
 * Get disbursement rail for India based on amount and method
 */
export function getIndiaDisbursementRail(method: string, amountINR: number): string {
  // UPI is available 24/7 for amounts up to ₹1 lakh per transaction
  // IMPS available 24/7 up to ₹5 lakh
  // NEFT/RTGS for larger amounts
  
  if (method === "upi") {
    return amountINR <= 100000 ? "UPI" : "IMPS";
  }
  
  if (amountINR <= 500000) {
    return "IMPS";
  } else if (amountINR <= 1000000) {
    return "NEFT";
  }
  
  return "RTGS";
}
