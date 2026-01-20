/**
 * Mexico Compliance Engine
 * Implements Ley Fintech (2018), Circular 4/2019 (Banxico), and 2025 CNBV Updates
 * Per LFPIORPI (Anti-Money Laundering Law) and expanded FATF Travel Rule
 */

import { supabase } from "@/integrations/supabase/client";

// UDI to MXN conversion (approx, should be fetched dynamically in production)
const UDI_TO_MXN = 8.16; // As of 2025, 1 UDI ≈ 8.16 MXN

// Mexico regulatory thresholds
export const MEXICO_THRESHOLDS = {
  // KYC Tier Limits (in MXN, based on UDI)
  LEVEL_1_MONTHLY_MAX_UDI: 3000, // ~$1,400 USD/mo
  LEVEL_2_MONTHLY_MAX_UDI: 15000, // ~$7,000 USD/mo
  LEVEL_3_MONTHLY_MAX: Infinity, // No limit with full KYC

  // Calculated MXN limits
  LEVEL_1_MONTHLY_MAX_MXN: 3000 * UDI_TO_MXN, // ~24,480 MXN
  LEVEL_2_MONTHLY_MAX_MXN: 15000 * UDI_TO_MXN, // ~122,400 MXN

  // Reporting thresholds
  TRAVEL_RULE_THRESHOLD_USD: 1000, // FATF Travel Rule
  SAT_REPORTABLE_THRESHOLD_USD: 2800, // Mandatory SAT reporting
  EDD_DAILY_THRESHOLD_USD: 10000, // Enhanced Due Diligence

  // In MXN (approx at 17 MXN/USD)
  TRAVEL_RULE_THRESHOLD_MXN: 17000,
  SAT_REPORTABLE_THRESHOLD_MXN: 47600,
  EDD_DAILY_THRESHOLD_MXN: 170000,
};

export type MexicoKYCLevel = "level_1" | "level_2" | "level_3";

export interface MexicoComplianceCheck {
  passed: boolean;
  requiresSATReport: boolean;
  requiresTravelRule: boolean;
  requiresEDD: boolean;
  requiresKYCUpgrade: boolean;
  requiredLevel?: MexicoKYCLevel;
  alerts: MexicoComplianceAlert[];
}

export interface MexicoComplianceAlert {
  type: "SAT_REPORT" | "TRAVEL_RULE" | "EDD" | "LEVEL_LIMIT" | "STRUCTURING" | "UIF_REPORT";
  severity: "info" | "warning" | "critical";
  message: string;
  actionRequired: boolean;
  regulatoryReference?: string;
}

export interface MexicoTransactionContext {
  userId: string;
  recipientId: string;
  amountMXN: number;
  amountUSDC: number;
  dailyTotalMXN: number;
  monthlyTotalMXN: number;
  recipientLevel: MexicoKYCLevel;
  recipientMonthlyLimit: number;
}

/**
 * Mexico Travel Rule Metadata (per IVMS101)
 */
export interface MexicoTravelRulePacket {
  originator_full_name: string;
  originator_address: string;
  originator_dob: string;
  beneficiary_name: string;
  beneficiary_clabe: string; // 18-digit Mexican bank code
  beneficiary_rfc?: string; // Mexican Tax ID
  purpose_of_remittance: "FAMILY_SUPPORT" | "SERVICE_PAYMENT" | "GOODS_PAYMENT" | "OTHER";
}

/**
 * Get monthly limit based on Mexico KYC level
 */
export function getMexicoLevelLimit(level: MexicoKYCLevel): number {
  switch (level) {
    case "level_1":
      return MEXICO_THRESHOLDS.LEVEL_1_MONTHLY_MAX_MXN;
    case "level_2":
      return MEXICO_THRESHOLDS.LEVEL_2_MONTHLY_MAX_MXN;
    case "level_3":
      return Infinity;
    default:
      return MEXICO_THRESHOLDS.LEVEL_1_MONTHLY_MAX_MXN;
  }
}

/**
 * Evaluate risk level for Mexico transaction
 */
export function evaluateMexicoRisk(amountUSD: number, userLevel: MexicoKYCLevel): string {
  if (amountUSD > MEXICO_THRESHOLDS.TRAVEL_RULE_THRESHOLD_USD) {
    return "REQUIRE_TRAVEL_RULE_DATA";
  }
  if (amountUSD > MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_USD) {
    return "AUTO_FILE_SAT_REPORT";
  }
  return "STANDARD";
}

/**
 * Main compliance check for Mexico transactions
 */
export async function checkMexicoTransactionCompliance(
  context: MexicoTransactionContext
): Promise<MexicoComplianceCheck> {
  const alerts: MexicoComplianceAlert[] = [];
  let requiresSATReport = false;
  let requiresTravelRule = false;
  let requiresEDD = false;
  let requiresKYCUpgrade = false;
  let requiredLevel: MexicoKYCLevel | undefined;

  const newMonthlyTotal = context.monthlyTotalMXN + context.amountMXN;
  const newDailyTotal = context.dailyTotalMXN + context.amountMXN;

  // 1. Check SAT Reporting requirement ($2,800 USD threshold)
  if (context.amountMXN >= MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_MXN) {
    requiresSATReport = true;
    alerts.push({
      type: "SAT_REPORT",
      severity: "critical",
      message: `Transaction triggers SAT reporting (≥ $2,800 USD / ${MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_MXN.toLocaleString()} MXN)`,
      actionRequired: true,
      regulatoryReference: "LFPIORPI Art. 17",
    });
  }

  // 2. Check Travel Rule requirement ($1,000 USD threshold)
  if (context.amountMXN >= MEXICO_THRESHOLDS.TRAVEL_RULE_THRESHOLD_MXN) {
    requiresTravelRule = true;
    alerts.push({
      type: "TRAVEL_RULE",
      severity: "info",
      message: `Travel Rule applies - originator and beneficiary PII required (≥ $1,000 USD)`,
      actionRequired: true,
      regulatoryReference: "FATF Recommendation 16, Circular 4/2019",
    });
  }

  // 3. Check EDD requirement ($10,000 USD daily)
  if (newDailyTotal >= MEXICO_THRESHOLDS.EDD_DAILY_THRESHOLD_MXN) {
    requiresEDD = true;
    alerts.push({
      type: "EDD",
      severity: "warning",
      message: `Enhanced Due Diligence required (daily volume ≥ $10,000 USD)`,
      actionRequired: true,
      regulatoryReference: "CNBV 2025 Updates",
    });
  }

  // 4. Check for structuring patterns (multiple transfers from different senders)
  const structuringDetected = await detectMexicoStructuring(context.userId, context.recipientId);
  if (structuringDetected) {
    alerts.push({
      type: "STRUCTURING",
      severity: "critical",
      message: "Potential structuring detected - multiple transfers in short window",
      actionRequired: true,
      regulatoryReference: "LFPIORPI - STR within 24 hours",
    });
  }

  // 5. Check KYC level limits
  if (newMonthlyTotal > context.recipientMonthlyLimit) {
    requiresKYCUpgrade = true;

    if (context.recipientLevel === "level_1" && newMonthlyTotal <= MEXICO_THRESHOLDS.LEVEL_2_MONTHLY_MAX_MXN) {
      requiredLevel = "level_2";
      alerts.push({
        type: "LEVEL_LIMIT",
        severity: "warning",
        message: `KYC upgrade to Level 2 required (INE/Passport + Proof of Address)`,
        actionRequired: true,
        regulatoryReference: "Circular 4/2019 Tiered KYC",
      });
    } else if (context.recipientLevel !== "level_3") {
      requiredLevel = "level_3";
      alerts.push({
        type: "LEVEL_LIMIT",
        severity: "warning",
        message: `KYC upgrade to Level 3 required (Video KYC + Source of Wealth)`,
        actionRequired: true,
        regulatoryReference: "Circular 4/2019 Tiered KYC",
      });
    } else {
      alerts.push({
        type: "LEVEL_LIMIT",
        severity: "critical",
        message: "Transaction exceeds maximum allowed limits",
        actionRequired: true,
      });
    }
  }

  return {
    passed: !requiresKYCUpgrade && alerts.filter((a) => a.severity === "critical").length === 0,
    requiresSATReport,
    requiresTravelRule,
    requiresEDD,
    requiresKYCUpgrade,
    requiredLevel,
    alerts,
  };
}

/**
 * Detect potential structuring patterns for Mexico
 * Looking for multiple transfers from different US senders to same recipient
 */
async function detectMexicoStructuring(userId: string, recipientId: string): Promise<boolean> {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();

  try {
    const { data: transactions } = await supabase
      .from("remittance_transactions")
      .select("amount_php, user_id, created_at")
      .eq("recipient_id", recipientId)
      .eq("destination_country", "MX")
      .gte("created_at", startOfDay)
      .order("created_at", { ascending: false });

    if (!transactions || transactions.length < 3) return false;

    // Check for multiple unique senders to same recipient
    const uniqueSenders = new Set(transactions.map((tx) => tx.user_id));
    return uniqueSenders.size >= 3;
  } catch (error) {
    console.error("Error detecting Mexico structuring:", error);
    return false;
  }
}

/**
 * File a SAT Report for Mexico
 */
export async function fileSATReport(params: {
  userId: string;
  transactionId: string;
  amountMXN: number;
  reason: string;
}): Promise<{ success: boolean; reportId?: string; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: params.userId,
        transaction_id: params.transactionId,
        report_type: "ctr", // Using CTR type for SAT reports
        amount_php: params.amountMXN, // Reusing field for MXN
        reason: params.reason,
        status: "pending",
        country: "MX",
        report_data: {
          filed_at: new Date().toISOString(),
          transaction_id: params.transactionId,
          amount_mxn: params.amountMXN,
          threshold_usd: MEXICO_THRESHOLDS.SAT_REPORTABLE_THRESHOLD_USD,
          regulatory_body: "SAT",
          report_type: "vulnerable_activity",
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing SAT report:", error);
    return { success: false, error: error.message };
  }
}

/**
 * File a UIF Report (Suspicious Transaction) for Mexico
 */
export async function fileUIFReport(params: {
  userId: string;
  transactionId?: string;
  amountMXN: number;
  reason: string;
  suspiciousIndicators: string[];
}): Promise<{ success: boolean; reportId?: string; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: params.userId,
        transaction_id: params.transactionId || null,
        report_type: "str",
        amount_php: params.amountMXN,
        reason: params.reason,
        status: "pending",
        country: "MX",
        report_data: {
          filed_at: new Date().toISOString(),
          suspicious_indicators: params.suspiciousIndicators,
          deadline: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours per LFPIORPI
          regulatory_body: "UIF",
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing UIF report:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Generate Mexico Travel Rule packet
 */
export function generateMexicoTravelRulePacket(params: {
  transactionId: string;
  amountUSDC: number;
  amountMXN: number;
  fxRate: number;
  sender: {
    name: string;
    address: string;
    dob: string;
    walletAddress: string;
  };
  beneficiary: {
    name: string;
    clabe: string;
    rfc?: string;
  };
  purpose?: MexicoTravelRulePacket["purpose_of_remittance"];
}): MexicoTravelRulePacket {
  return {
    originator_full_name: params.sender.name,
    originator_address: params.sender.address,
    originator_dob: params.sender.dob,
    beneficiary_name: params.beneficiary.name,
    beneficiary_clabe: params.beneficiary.clabe,
    beneficiary_rfc: params.beneficiary.rfc,
    purpose_of_remittance: params.purpose || "FAMILY_SUPPORT",
  };
}

/**
 * Get recipient's current Mexico KYC level and limits
 */
export async function getMexicoRecipientCompliance(recipientId: string): Promise<{
  level: MexicoKYCLevel;
  monthlyLimit: number;
  monthlyUsed: number;
  dailyUsed: number;
  curpVerified: boolean;
} | null> {
  try {
    const { data: kycData } = await supabase
      .from("recipient_kyc")
      .select("mexico_level, curp_verified")
      .eq("recipient_id", recipientId)
      .single();

    if (!kycData) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];

    const { data: usageData } = await supabase
      .from("mexico_transaction_limits")
      .select("daily_total_mxn, monthly_total_mxn")
      .eq("user_id", user.id)
      .eq("recipient_id", recipientId)
      .eq("date", today)
      .single();

    const level = (kycData.mexico_level as MexicoKYCLevel) || "level_1";

    return {
      level,
      monthlyLimit: getMexicoLevelLimit(level),
      monthlyUsed: usageData?.monthly_total_mxn || 0,
      dailyUsed: usageData?.daily_total_mxn || 0,
      curpVerified: kycData.curp_verified || false,
    };
  } catch (error) {
    console.error("Error getting Mexico recipient compliance:", error);
    return null;
  }
}

/**
 * Update Mexico transaction limits after successful transaction
 */
export async function updateMexicoTransactionLimits(params: {
  userId: string;
  recipientId: string;
  amountMXN: number;
}): Promise<boolean> {
  try {
    const today = new Date().toISOString().split("T")[0];
    const monthYear = new Date().toISOString().slice(0, 7);

    const { data: existing } = await supabase
      .from("mexico_transaction_limits")
      .select("id, daily_total_mxn, monthly_total_mxn")
      .eq("user_id", params.userId)
      .eq("recipient_id", params.recipientId)
      .eq("date", today)
      .single();

    if (existing) {
      const { error } = await supabase
        .from("mexico_transaction_limits")
        .update({
          daily_total_mxn: existing.daily_total_mxn + params.amountMXN,
          monthly_total_mxn: existing.monthly_total_mxn + params.amountMXN,
        })
        .eq("id", existing.id);

      if (error) throw error;
    } else {
      const { data: monthlyData } = await supabase
        .from("mexico_transaction_limits")
        .select("monthly_total_mxn")
        .eq("user_id", params.userId)
        .eq("recipient_id", params.recipientId)
        .eq("month_year", monthYear)
        .order("date", { ascending: false })
        .limit(1)
        .single();

      const previousMonthlyTotal = monthlyData?.monthly_total_mxn || 0;

      const { error } = await supabase.from("mexico_transaction_limits").insert({
        user_id: params.userId,
        recipient_id: params.recipientId,
        date: today,
        month_year: monthYear,
        daily_total_mxn: params.amountMXN,
        monthly_total_mxn: previousMonthlyTotal + params.amountMXN,
      });

      if (error) throw error;
    }

    return true;
  } catch (error) {
    console.error("Error updating Mexico transaction limits:", error);
    return false;
  }
}
