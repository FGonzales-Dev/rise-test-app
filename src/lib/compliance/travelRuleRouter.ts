/**
 * Unified Travel Rule Compliance Router
 * Handles PH, MX, and IN travel rule requirements in a single module
 * 
 * Regulatory References:
 * - PH: BSP Circular No. 1108 and 2025 Amendments (Circular No. 1222)
 * - MX: Circular 4/2019 (Banxico) and FATF Recommendation 16
 * - IN: RBI Master Direction on KYC, PMLA 2002, FATF Recommendation 16
 */

import {
  requiresTravelRule,
  generateTravelRulePacket,
  validateTravelRulePacket,
  getDisbursementRail,
  TRAVEL_RULE_THRESHOLD_PHP,
  type TravelRulePacket,
  type TravelRuleSender,
  type TravelRuleBeneficiary,
} from "./travelRule";

import {
  requiresMexicoTravelRule,
  generateMexicoTravelRulePacket,
  validateMexicoTravelRulePacket,
  MEXICO_TRAVEL_RULE_THRESHOLD_USD,
  MEXICO_TRAVEL_RULE_THRESHOLD_MXN,
  type MexicoTravelRulePacket,
  type MexicoTravelRuleSender,
  type MexicoTravelRuleBeneficiary,
} from "./mexicoTravelRule";

import {
  requiresIndiaTravelRule,
  generateIndiaTravelRulePacket,
  validateIndiaTravelRulePacket,
  getIndiaDisbursementRail,
  INDIA_TRAVEL_RULE_THRESHOLD_INR,
  INDIA_TRAVEL_RULE_THRESHOLD_USD,
  type IndiaTravelRulePacket,
  type IndiaTravelRuleSender,
  type IndiaTravelRuleBeneficiary,
} from "./indiaTravelRule";

// ============================================
// Types
// ============================================

export type RemittanceCountry = "PH" | "MX" | "IN";

export type UnifiedTravelRulePacket = 
  | { country: "PH"; packet: TravelRulePacket }
  | { country: "MX"; packet: MexicoTravelRulePacket }
  | { country: "IN"; packet: IndiaTravelRulePacket };

export interface TravelRuleThresholds {
  country: RemittanceCountry;
  thresholdLocalCurrency: number;
  thresholdUSD: number;
  localCurrency: string;
  regulation: string;
}

export interface UnifiedSender {
  name: string;
  address: string;
  wallet_address: string;
  date_of_birth?: string;
  nationality?: string;
  account_number?: string;
}

export interface UnifiedBeneficiary {
  name: string;
  address?: string;
  phone_number?: string;
  email?: string;
  // PH-specific
  bank_name?: string;
  account_number?: string;
  // MX-specific
  clabe?: string;
  rfc?: string;
  curp?: string;
  // IN-specific
  upi_id?: string;
  ifsc_code?: string;
  pan?: string;
  aadhaar_last4?: string;
}

export interface TravelRuleCheckResult {
  required: boolean;
  country: RemittanceCountry;
  amountLocal: number;
  threshold: number;
  localCurrency: string;
  regulation: string;
}

export interface GeneratedPacketResult {
  success: boolean;
  packet?: UnifiedTravelRulePacket;
  errors?: string[];
  disbursementRail?: string;
}

// ============================================
// Constants
// ============================================

export const TRAVEL_RULE_THRESHOLDS: Record<RemittanceCountry, TravelRuleThresholds> = {
  PH: {
    country: "PH",
    thresholdLocalCurrency: TRAVEL_RULE_THRESHOLD_PHP,
    thresholdUSD: 900, // ~PHP 50,000 at ~56 PHP/USD
    localCurrency: "PHP",
    regulation: "BSP Circular No. 1108 / Circular No. 1222 (2025)",
  },
  MX: {
    country: "MX",
    thresholdLocalCurrency: MEXICO_TRAVEL_RULE_THRESHOLD_MXN,
    thresholdUSD: MEXICO_TRAVEL_RULE_THRESHOLD_USD,
    localCurrency: "MXN",
    regulation: "Circular 4/2019 (Banxico) / FATF Recommendation 16",
  },
  IN: {
    country: "IN",
    thresholdLocalCurrency: INDIA_TRAVEL_RULE_THRESHOLD_INR,
    thresholdUSD: INDIA_TRAVEL_RULE_THRESHOLD_USD,
    localCurrency: "INR",
    regulation: "RBI Master Direction on KYC / PMLA 2002 / FATF Recommendation 16",
  },
};

// ============================================
// Core Router Functions
// ============================================

/**
 * Check if a transaction requires Travel Rule compliance based on country and amount
 */
export function checkTravelRuleRequirement(
  country: RemittanceCountry,
  amountLocal: number,
  amountUSD?: number
): TravelRuleCheckResult {
  const thresholds = TRAVEL_RULE_THRESHOLDS[country];
  let required = false;

  switch (country) {
    case "PH":
      required = requiresTravelRule(amountLocal);
      break;
    case "MX":
      // Mexico threshold is based on USD
      required = requiresMexicoTravelRule(amountUSD || amountLocal / 17);
      break;
    case "IN":
      required = requiresIndiaTravelRule(amountLocal);
      break;
  }

  return {
    required,
    country,
    amountLocal,
    threshold: thresholds.thresholdLocalCurrency,
    localCurrency: thresholds.localCurrency,
    regulation: thresholds.regulation,
  };
}

/**
 * Generate a unified travel rule packet for any supported country
 */
export function generateUnifiedTravelRulePacket(params: {
  country: RemittanceCountry;
  transactionId: string;
  amountUSDC: number;
  amountLocal: number;
  fxRate: number;
  sender: UnifiedSender;
  beneficiary: UnifiedBeneficiary;
  purpose?: string;
  screeningCompleted?: boolean;
  disbursementMethod?: string;
}): GeneratedPacketResult {
  const { country, transactionId, amountUSDC, amountLocal, fxRate, sender, beneficiary, screeningCompleted, disbursementMethod } = params;

  try {
    switch (country) {
      case "PH": {
        const phSender: TravelRuleSender = {
          name: sender.name,
          address: sender.address,
          wallet_address: sender.wallet_address,
          account_number: sender.account_number,
          date_of_birth: sender.date_of_birth,
          nationality: sender.nationality,
        };

        const phBeneficiary: TravelRuleBeneficiary = {
          name: beneficiary.name,
          address: beneficiary.address || "",
          phone_number: beneficiary.phone_number || "",
          email: beneficiary.email,
          account_number: beneficiary.account_number,
          bank_name: beneficiary.bank_name,
        };

        const packet = generateTravelRulePacket({
          transactionId,
          amountUSDC,
          amountPHP: amountLocal,
          fxRate,
          sender: phSender,
          beneficiary: phBeneficiary,
          purpose: params.purpose,
          screeningCompleted,
        });

        const validation = validateTravelRulePacket(packet);
        if (!validation.valid) {
          return { success: false, errors: validation.errors };
        }

        return {
          success: true,
          packet: { country: "PH", packet },
          disbursementRail: getDisbursementRail(amountLocal),
        };
      }

      case "MX": {
        const mxSender: MexicoTravelRuleSender = {
          name: sender.name,
          address: sender.address,
          wallet_address: sender.wallet_address,
          date_of_birth: sender.date_of_birth || "",
          nationality: sender.nationality,
        };

        const mxBeneficiary: MexicoTravelRuleBeneficiary = {
          name: beneficiary.name,
          clabe: beneficiary.clabe || "",
          rfc: beneficiary.rfc,
          curp: beneficiary.curp,
          address: beneficiary.address,
          phone_number: beneficiary.phone_number,
        };

        const purposeMap: Record<string, "FAMILY_SUPPORT" | "SERVICE_PAYMENT" | "GOODS_PAYMENT" | "OTHER"> = {
          "Personal Remittance": "FAMILY_SUPPORT",
          "Family Support": "FAMILY_SUPPORT",
          "Service Payment": "SERVICE_PAYMENT",
          "Goods Payment": "GOODS_PAYMENT",
        };

        const packet = generateMexicoTravelRulePacket({
          transactionId,
          amountUSDC,
          amountMXN: amountLocal,
          fxRate,
          sender: mxSender,
          beneficiary: mxBeneficiary,
          purpose: purposeMap[params.purpose || ""] || "OTHER",
          screeningCompleted,
        });

        const validation = validateMexicoTravelRulePacket(packet);
        if (!validation.valid) {
          return { success: false, errors: validation.errors };
        }

        return {
          success: true,
          packet: { country: "MX", packet },
          disbursementRail: "SPEI",
        };
      }

      case "IN": {
        const inSender: IndiaTravelRuleSender = {
          name: sender.name,
          address: sender.address,
          wallet_address: sender.wallet_address,
          date_of_birth: sender.date_of_birth,
          nationality: sender.nationality,
        };

        const inBeneficiary: IndiaTravelRuleBeneficiary = {
          name: beneficiary.name,
          upi_id: beneficiary.upi_id,
          account_number: beneficiary.account_number,
          ifsc_code: beneficiary.ifsc_code,
          pan: beneficiary.pan,
          aadhaar_last4: beneficiary.aadhaar_last4,
          address: beneficiary.address,
          phone_number: beneficiary.phone_number,
        };

        const purposeMap: Record<string, "FAMILY_MAINTENANCE" | "GIFT" | "MEDICAL" | "EDUCATION" | "OTHER"> = {
          "Personal Remittance": "FAMILY_MAINTENANCE",
          "Family Support": "FAMILY_MAINTENANCE",
          "Gift": "GIFT",
          "Medical": "MEDICAL",
          "Education": "EDUCATION",
        };

        const packet = generateIndiaTravelRulePacket({
          transactionId,
          amountUSDC,
          amountINR: amountLocal,
          fxRate,
          sender: inSender,
          beneficiary: inBeneficiary,
          purpose: purposeMap[params.purpose || ""] || "OTHER",
          screeningCompleted,
        });

        const validation = validateIndiaTravelRulePacket(packet);
        if (!validation.valid) {
          return { success: false, errors: validation.errors };
        }

        return {
          success: true,
          packet: { country: "IN", packet },
          disbursementRail: getIndiaDisbursementRail(disbursementMethod || "upi", amountLocal),
        };
      }

      default:
        return { success: false, errors: [`Unsupported country: ${country}`] };
    }
  } catch (error) {
    console.error("[TravelRuleRouter] Error generating packet:", error);
    return { success: false, errors: [(error as Error).message] };
  }
}

/**
 * Get the appropriate disbursement rail for a country and amount
 */
export function getUnifiedDisbursementRail(
  country: RemittanceCountry,
  amountLocal: number,
  method?: string
): string {
  switch (country) {
    case "PH":
      return getDisbursementRail(amountLocal);
    case "MX":
      return "SPEI";
    case "IN":
      return getIndiaDisbursementRail(method || "upi", amountLocal);
    default:
      return "unknown";
  }
}

/**
 * Extract the raw packet from a unified packet for database storage
 */
export function extractPacketForStorage(unifiedPacket: UnifiedTravelRulePacket): Record<string, unknown> {
  return JSON.parse(JSON.stringify(unifiedPacket.packet));
}

/**
 * Get human-readable summary of travel rule requirements for a country
 */
export function getTravelRuleSummary(country: RemittanceCountry): string {
  const thresholds = TRAVEL_RULE_THRESHOLDS[country];
  const currencySymbol = country === "PH" ? "₱" : country === "MX" ? "$" : "₹";
  
  return `Travel Rule applies to transfers ≥ ${currencySymbol}${thresholds.thresholdLocalCurrency.toLocaleString()} ${thresholds.localCurrency} per ${thresholds.regulation}`;
}

/**
 * Format amount with proper currency symbol
 */
export function formatAmountWithCurrency(amount: number, country: RemittanceCountry): string {
  const symbols: Record<RemittanceCountry, string> = {
    PH: "₱",
    MX: "$",
    IN: "₹",
  };
  const currencies: Record<RemittanceCountry, string> = {
    PH: "PHP",
    MX: "MXN",
    IN: "INR",
  };
  
  return `${symbols[country]}${amount.toLocaleString()} ${currencies[country]}`;
}

/**
 * Log travel rule packet generation for compliance audit
 */
export function logTravelRuleEvent(
  event: "check" | "generate" | "validate" | "store",
  country: RemittanceCountry,
  transactionId: string,
  details?: Record<string, unknown>
): void {
  const timestamp = new Date().toISOString();
  console.log(`[TravelRuleRouter] [${timestamp}] [${event.toUpperCase()}] [${country}]`, {
    transactionId,
    ...details,
  });
}
