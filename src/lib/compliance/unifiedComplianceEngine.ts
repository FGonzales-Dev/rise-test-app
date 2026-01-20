/**
 * Multi-Corridor Compliance Engine
 * Supports Philippines (PHP), Mexico (MXN), and India (INR) remittance corridors
 */

import { 
  checkTransactionCompliance as checkPHCompliance,
  type ComplianceCheck as PHComplianceCheck,
  type TransactionContext as PHTransactionContext,
  type KYCTier as PHKYCTier,
} from "./complianceEngine";

import {
  checkMexicoTransactionCompliance,
  type MexicoComplianceCheck,
  type MexicoTransactionContext,
  type MexicoKYCLevel,
  MEXICO_THRESHOLDS,
} from "./mexicoComplianceEngine";

import {
  checkIndiaTransactionCompliance,
  type IndiaComplianceCheck,
  type IndiaTransactionContext,
  type IndiaKYCLevel,
  INDIA_THRESHOLDS,
} from "./indiaComplianceEngine";

export type RemittanceCountry = "PH" | "MX" | "IN";

// Unified compliance result
export interface UnifiedComplianceCheck {
  country: RemittanceCountry;
  passed: boolean;
  requiresReporting: boolean;
  requiresTravelRule: boolean;
  requiresEDD: boolean;
  requiresKYCUpgrade: boolean;
  requiredKYCLevel?: string;
  alerts: UnifiedComplianceAlert[];
}

export interface UnifiedComplianceAlert {
  type: string;
  severity: "info" | "warning" | "critical";
  message: string;
  actionRequired: boolean;
  regulatoryReference?: string;
}

// Transaction context that works for both corridors
export interface UnifiedTransactionContext {
  userId: string;
  recipientId: string;
  country: RemittanceCountry;
  amountUSDC: number;
  amountLocalCurrency: number;
  dailyTotalLocalCurrency: number;
  monthlyTotalLocalCurrency: number;
  recipientKYCLevel: string;
  recipientMonthlyLimit: number;
  isPEP?: boolean;
}

/**
 * Check compliance for any supported corridor
 */
export async function checkUnifiedCompliance(
  context: UnifiedTransactionContext
): Promise<UnifiedComplianceCheck> {
  if (context.country === "MX") {
    return await checkMexicoCompliance(context);
  } else if (context.country === "IN") {
    return await checkIndiaCompliance(context);
  } else {
    return await checkPhilippinesCompliance(context);
  }
}

/**
 * Check India corridor compliance
 */
async function checkIndiaCompliance(
  context: UnifiedTransactionContext
): Promise<UnifiedComplianceCheck> {
  const indiaContext: IndiaTransactionContext = {
    userId: context.userId,
    recipientId: context.recipientId,
    amountINR: context.amountLocalCurrency,
    amountUSDC: context.amountUSDC,
    dailyTotalINR: context.dailyTotalLocalCurrency,
    monthlyTotalINR: context.monthlyTotalLocalCurrency,
    recipientLevel: context.recipientKYCLevel as IndiaKYCLevel,
    recipientMonthlyLimit: context.recipientMonthlyLimit,
    isPEP: context.isPEP,
  };

  const result = await checkIndiaTransactionCompliance(indiaContext);

  return {
    country: "IN",
    passed: result.passed,
    requiresReporting: result.requiresCTR || result.requiresSTR,
    requiresTravelRule: result.requiresTravelRule,
    requiresEDD: result.requiresEDD,
    requiresKYCUpgrade: result.requiresKYCUpgrade,
    requiredKYCLevel: result.requiredLevel,
    alerts: result.alerts.map((a) => ({
      type: a.type,
      severity: a.severity,
      message: a.message,
      actionRequired: a.actionRequired,
      regulatoryReference: a.regulatoryReference,
    })),
  };
}

/**
 * Check Mexico corridor compliance
 */
async function checkMexicoCompliance(
  context: UnifiedTransactionContext
): Promise<UnifiedComplianceCheck> {
  const mexicoContext: MexicoTransactionContext = {
    userId: context.userId,
    recipientId: context.recipientId,
    amountMXN: context.amountLocalCurrency,
    amountUSDC: context.amountUSDC,
    dailyTotalMXN: context.dailyTotalLocalCurrency,
    monthlyTotalMXN: context.monthlyTotalLocalCurrency,
    recipientLevel: context.recipientKYCLevel as MexicoKYCLevel,
    recipientMonthlyLimit: context.recipientMonthlyLimit,
  };

  const result = await checkMexicoTransactionCompliance(mexicoContext);

  return {
    country: "MX",
    passed: result.passed,
    requiresReporting: result.requiresSATReport,
    requiresTravelRule: result.requiresTravelRule,
    requiresEDD: result.requiresEDD,
    requiresKYCUpgrade: result.requiresKYCUpgrade,
    requiredKYCLevel: result.requiredLevel,
    alerts: result.alerts.map((a) => ({
      type: a.type,
      severity: a.severity,
      message: a.message,
      actionRequired: a.actionRequired,
      regulatoryReference: a.regulatoryReference,
    })),
  };
}

/**
 * Check Philippines corridor compliance
 */
async function checkPhilippinesCompliance(
  context: UnifiedTransactionContext
): Promise<UnifiedComplianceCheck> {
  const phContext: PHTransactionContext = {
    userId: context.userId,
    recipientId: context.recipientId,
    amountPHP: context.amountLocalCurrency,
    amountUSDC: context.amountUSDC,
    dailyTotalPHP: context.dailyTotalLocalCurrency,
    monthlyTotalPHP: context.monthlyTotalLocalCurrency,
    recipientTier: context.recipientKYCLevel as PHKYCTier,
    recipientMonthlyLimit: context.recipientMonthlyLimit,
    isPEP: context.isPEP,
  };

  const result = await checkPHCompliance(phContext);

  return {
    country: "PH",
    passed: result.passed,
    requiresReporting: result.requiresCTR || result.requiresSTR,
    requiresTravelRule: result.requiresTravelRule,
    requiresEDD: result.requiresEDD,
    requiresKYCUpgrade: result.requiresKYCUpgrade,
    requiredKYCLevel: result.requiredTier,
    alerts: result.alerts.map((a) => ({
      type: a.type,
      severity: a.severity,
      message: a.message,
      actionRequired: a.actionRequired,
    })),
  };
}

/**
 * Get Travel Rule threshold for a corridor
 */
export function getTravelRuleThreshold(country: RemittanceCountry): {
  amountUSD: number;
  amountLocal: number;
  currency: string;
} {
  if (country === "MX") {
    return {
      amountUSD: MEXICO_THRESHOLDS.TRAVEL_RULE_THRESHOLD_USD,
      amountLocal: MEXICO_THRESHOLDS.TRAVEL_RULE_THRESHOLD_MXN,
      currency: "MXN",
    };
  }
  if (country === "IN") {
    return {
      amountUSD: 3000, // Approx ₹2,50,000
      amountLocal: INDIA_THRESHOLDS.TRAVEL_RULE_THRESHOLD_INR,
      currency: "INR",
    };
  }
  // Philippines
  return {
    amountUSD: 1000, // Approx PHP 50,000
    amountLocal: 50000,
    currency: "PHP",
  };
}

/**
 * Get reporting threshold for a corridor
 */
export function getReportingThreshold(country: RemittanceCountry): {
  amountUSD: number;
  amountLocal: number;
  currency: string;
  reportType: string;
  regulatoryBody: string;
} {
  if (country === "MX") {
    return {
      amountUSD: MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_USD,
      amountLocal: MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_MXN,
      currency: "MXN",
      reportType: "Vulnerable Activity Report",
      regulatoryBody: "SAT",
    };
  }
  if (country === "IN") {
    return {
      amountUSD: 12000, // Approx ₹10 lakh
      amountLocal: INDIA_THRESHOLDS.CTR_THRESHOLD_INR,
      currency: "INR",
      reportType: "Cash Transaction Report (CTR)",
      regulatoryBody: "FIU-IND",
    };
  }
  // Philippines
  return {
    amountUSD: 10000, // Approx PHP 500,000
    amountLocal: 500000,
    currency: "PHP",
    reportType: "Covered Transaction Report (CTR)",
    regulatoryBody: "AMLC",
  };
}

/**
 * Get KYC tier display info for a corridor
 */
export function getKYCTierInfo(country: RemittanceCountry, level: string): {
  displayName: string;
  requirements: string[];
  monthlyLimitLocal: number;
  currency: string;
} {
  if (country === "MX") {
    switch (level) {
      case "level_1":
        return {
          displayName: "Level 1 (Simplified)",
          requirements: ["Full Name", "Date of Birth", "Gender", "State of Birth (CURP verification)"],
          monthlyLimitLocal: MEXICO_THRESHOLDS.LEVEL_1_MONTHLY_MAX_MXN,
          currency: "MXN",
        };
      case "level_2":
        return {
          displayName: "Level 2 (Standard)",
          requirements: ["INE/IFE or Passport", "Proof of Address (Comprobante de domicilio)"],
          monthlyLimitLocal: MEXICO_THRESHOLDS.LEVEL_2_MONTHLY_MAX_MXN,
          currency: "MXN",
        };
      case "level_3":
        return {
          displayName: "Level 3 (High Value)",
          requirements: ["Video KYC interview", "Source of Wealth evidence", "Tax ID (RFC)", "Bank statements"],
          monthlyLimitLocal: Infinity,
          currency: "MXN",
        };
      default:
        return {
          displayName: "Unknown",
          requirements: [],
          monthlyLimitLocal: 0,
          currency: "MXN",
        };
    }
  }

  if (country === "IN") {
    switch (level) {
      case "level_1":
        return {
          displayName: "Level 1 (Minimum KYC)",
          requirements: ["Full Name", "Mobile Number", "Self-declaration"],
          monthlyLimitLocal: INDIA_THRESHOLDS.TIER_1_MONTHLY_MAX_INR,
          currency: "INR",
        };
      case "level_2":
        return {
          displayName: "Level 2 (Standard KYC)",
          requirements: ["PAN Card", "Aadhaar", "Address Proof"],
          monthlyLimitLocal: INDIA_THRESHOLDS.TIER_2_MONTHLY_MAX_INR,
          currency: "INR",
        };
      case "level_3":
        return {
          displayName: "Level 3 (Full KYC)",
          requirements: ["Video KYC", "Income Proof", "Bank Statement", "Source of Funds"],
          monthlyLimitLocal: Infinity,
          currency: "INR",
        };
      default:
        return {
          displayName: "Unknown",
          requirements: [],
          monthlyLimitLocal: 0,
          currency: "INR",
        };
    }
  }
  
  // Philippines
  switch (level) {
    case "tier_1":
      return {
        displayName: "Tier 1 (Basic)",
        requirements: ["Full Name", "Date of Birth", "Address"],
        monthlyLimitLocal: 50000,
        currency: "PHP",
      };
    case "tier_2":
      return {
        displayName: "Tier 2 (Standard)",
        requirements: ["Government ID", "Proof of Address"],
        monthlyLimitLocal: 500000,
        currency: "PHP",
      };
    case "tier_3":
      return {
        displayName: "Tier 3 (Enhanced)",
        requirements: ["Liveness Check", "Source of Wealth Documentation"],
        monthlyLimitLocal: 1000000,
        currency: "PHP",
      };
    default:
      return {
        displayName: "Unknown",
        requirements: [],
        monthlyLimitLocal: 0,
        currency: "PHP",
      };
  }
}

/**
 * Get disbursement rail for a corridor and amount
 */
export function getDisbursementRail(country: RemittanceCountry, amountLocal: number): string {
  if (country === "MX") {
    // SPEI is available 24/7/365 for all amounts in Mexico
    return "SPEI";
  }
  if (country === "IN") {
    // UPI for smaller amounts, IMPS/NEFT/RTGS for larger
    if (amountLocal <= 100000) return "UPI";
    if (amountLocal <= 500000) return "IMPS";
    if (amountLocal <= 1000000) return "NEFT";
    return "RTGS";
  }
  // Philippines
  return amountLocal <= 50000 ? "InstaPay" : "PESONet";
}
