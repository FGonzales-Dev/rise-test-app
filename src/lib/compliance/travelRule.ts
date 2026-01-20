/**
 * Travel Rule Implementation for cross-VASP transfers
 * Per BSP Circular No. 1108 and 2025 Amendments (Circular No. 1222)
 * Required for transfers >= PHP 50,000
 */

export interface TravelRuleSender {
  name: string;
  address: string;
  wallet_address: string;
  account_number?: string;
  date_of_birth?: string;
  nationality?: string;
}

export interface TravelRuleBeneficiary {
  name: string;
  address: string;
  phone_number: string;
  email?: string;
  account_number?: string;
  bank_name?: string;
}

export interface TravelRuleVASP {
  name: string;
  lei?: string; // Legal Entity Identifier
  country: string;
  license_number?: string;
}

export interface TravelRulePacket {
  version: "1.0";
  generated_at: string;
  transaction_id: string;
  amount: {
    value: number;
    currency: string;
    original_value?: number;
    original_currency?: string;
  };
  sender: TravelRuleSender;
  beneficiary: TravelRuleBeneficiary;
  originating_vasp: TravelRuleVASP;
  beneficiary_vasp?: TravelRuleVASP;
  purpose?: string;
  screening_completed: boolean;
  compliance_notes?: string;
}

// Threshold for Travel Rule requirement (PHP 50,000)
export const TRAVEL_RULE_THRESHOLD_PHP = 50000;

/**
 * Check if a transaction requires Travel Rule compliance
 */
export function requiresTravelRule(amountPHP: number): boolean {
  return amountPHP >= TRAVEL_RULE_THRESHOLD_PHP;
}

/**
 * Generate a Travel Rule packet for cross-VASP transfer
 */
export function generateTravelRulePacket(params: {
  transactionId: string;
  amountUSDC: number;
  amountPHP: number;
  fxRate: number;
  sender: TravelRuleSender;
  beneficiary: TravelRuleBeneficiary;
  beneficiaryVASP?: TravelRuleVASP;
  purpose?: string;
  screeningCompleted?: boolean;
}): TravelRulePacket {
  return {
    version: "1.0",
    generated_at: new Date().toISOString(),
    transaction_id: params.transactionId,
    amount: {
      value: params.amountPHP,
      currency: "PHP",
      original_value: params.amountUSDC,
      original_currency: "USDC",
    },
    sender: params.sender,
    beneficiary: params.beneficiary,
    originating_vasp: {
      name: "RISE on BASE",
      country: "US",
      // In production, would include LEI and license numbers
    },
    beneficiary_vasp: params.beneficiaryVASP,
    purpose: params.purpose || "Personal Remittance",
    screening_completed: params.screeningCompleted ?? false,
  };
}

/**
 * Validate Travel Rule packet completeness
 */
export function validateTravelRulePacket(packet: TravelRulePacket): {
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
  if (!packet.beneficiary.address) errors.push("Beneficiary address is required");
  if (!packet.beneficiary.phone_number) errors.push("Beneficiary phone number is required");

  // Amount validation
  if (!packet.amount.value || packet.amount.value <= 0) {
    errors.push("Valid amount is required");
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
 * Format Travel Rule packet for transmission to beneficiary VASP
 */
export function formatForTransmission(packet: TravelRulePacket): string {
  return JSON.stringify(packet, null, 2);
}

/**
 * Calculate if InstaPay or PESONet should be used based on amount
 * InstaPay: Real-time up to PHP 50,000
 * PESONet: Large value transfers
 */
export function getDisbursementRail(amountPHP: number): "instapay" | "pesonet" {
  return amountPHP <= 50000 ? "instapay" : "pesonet";
}
