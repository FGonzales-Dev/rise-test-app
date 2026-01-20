/**
 * Mexico Travel Rule Implementation
 * Per Circular 4/2019 (Banxico) and FATF Recommendation 16 (2025)
 * Required for transfers >= $1,000 USD
 */

import { validateCLABE } from "@/lib/validation/clabeValidator";

export interface MexicoTravelRuleSender {
  name: string;
  address: string;
  wallet_address: string;
  date_of_birth: string;
  nationality?: string;
}

export interface MexicoTravelRuleBeneficiary {
  name: string;
  clabe: string;
  rfc?: string;
  curp?: string;
  address?: string;
  phone_number?: string;
}

export interface MexicoTravelRuleVASP {
  name: string;
  lei?: string;
  country: string;
  sat_registration?: string;
}

export interface MexicoTravelRulePacket {
  version: "1.0";
  generated_at: string;
  transaction_id: string;
  amount: {
    value_mxn: number;
    value_usdc: number;
    fx_rate: number;
  };
  sender: MexicoTravelRuleSender;
  beneficiary: MexicoTravelRuleBeneficiary;
  originating_vasp: MexicoTravelRuleVASP;
  beneficiary_vasp?: MexicoTravelRuleVASP;
  purpose: "FAMILY_SUPPORT" | "SERVICE_PAYMENT" | "GOODS_PAYMENT" | "OTHER";
  screening_completed: boolean;
  compliance_notes?: string;
}

// Threshold for Mexico Travel Rule requirement ($1,000 USD)
export const MEXICO_TRAVEL_RULE_THRESHOLD_USD = 1000;
export const MEXICO_TRAVEL_RULE_THRESHOLD_MXN = 17000;

/**
 * Check if a Mexico transaction requires Travel Rule compliance
 */
export function requiresMexicoTravelRule(amountUSD: number): boolean {
  return amountUSD >= MEXICO_TRAVEL_RULE_THRESHOLD_USD;
}

/**
 * Generate a Mexico Travel Rule packet
 */
export function generateMexicoTravelRulePacket(params: {
  transactionId: string;
  amountUSDC: number;
  amountMXN: number;
  fxRate: number;
  sender: MexicoTravelRuleSender;
  beneficiary: MexicoTravelRuleBeneficiary;
  beneficiaryVASP?: MexicoTravelRuleVASP;
  purpose?: MexicoTravelRulePacket["purpose"];
  screeningCompleted?: boolean;
}): MexicoTravelRulePacket {
  return {
    version: "1.0",
    generated_at: new Date().toISOString(),
    transaction_id: params.transactionId,
    amount: {
      value_mxn: params.amountMXN,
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
    purpose: params.purpose || "FAMILY_SUPPORT",
    screening_completed: params.screeningCompleted ?? false,
  };
}

/**
 * Validate Mexico Travel Rule packet completeness
 */
export function validateMexicoTravelRulePacket(packet: MexicoTravelRulePacket): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Sender validation
  if (!packet.sender.name) errors.push("Sender name is required");
  if (!packet.sender.address) errors.push("Sender address is required");
  if (!packet.sender.wallet_address) errors.push("Sender wallet address is required");
  if (!packet.sender.date_of_birth) errors.push("Sender date of birth is required");

  // Beneficiary validation
  if (!packet.beneficiary.name) errors.push("Beneficiary name is required");
  if (!packet.beneficiary.clabe) {
    errors.push("Beneficiary CLABE is required");
  } else {
    const clabeValidation = validateCLABE(packet.beneficiary.clabe);
    if (!clabeValidation.valid) {
      errors.push(...clabeValidation.errors.map(e => `CLABE: ${e}`));
    }
  }

  // Amount validation
  if (!packet.amount.value_mxn || packet.amount.value_mxn <= 0) {
    errors.push("Valid MXN amount is required");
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
 * Format Mexico Travel Rule packet for transmission
 */
export function formatMexicoTravelRuleForTransmission(packet: MexicoTravelRulePacket): string {
  return JSON.stringify(packet, null, 2);
}
