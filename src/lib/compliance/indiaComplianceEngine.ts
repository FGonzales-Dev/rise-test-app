/**
 * India Compliance Engine
 * Implements PMLA 2002 (Prevention of Money Laundering Act), FIU-IND reporting requirements,
 * RBI Master Direction on KYC, and FATF Travel Rule per Notification SO 3689(E)
 */

import { supabase } from "@/integrations/supabase/client";

// India regulatory thresholds (in INR)
export const INDIA_THRESHOLDS = {
  // FIU-IND Cash Transaction Report (CTR) threshold
  CTR_THRESHOLD_INR: 1000000, // ₹10 lakh (₹10,00,000) per month aggregate
  CTR_SINGLE_THRESHOLD_INR: 1000000, // Single transaction ≥ ₹10 lakh
  
  // Travel Rule threshold (₹2,50,000 as per user requirement)
  TRAVEL_RULE_THRESHOLD_INR: 250000, // ₹2.5 lakh
  
  // Suspicious Transaction Report (STR) - no amount threshold, based on suspicion
  STR_STRUCTURING_PATTERN_INR: 900000, // Pattern detection for amounts just below CTR
  
  // Enhanced Due Diligence threshold
  EDD_THRESHOLD_INR: 5000000, // ₹50 lakh monthly
  
  // KYC Tier Limits based on RBI's tiered KYC norms
  TIER_1_MONTHLY_MAX_INR: 100000, // ₹1 lakh - Minimum KYC
  TIER_2_MONTHLY_MAX_INR: 500000, // ₹5 lakh - Standard KYC
  TIER_3_MONTHLY_MAX_INR: Infinity, // Full KYC - No limit
  
  // Small Value Transfer (Simplified Due Diligence)
  SDD_THRESHOLD_INR: 50000, // ₹50,000
};

export type IndiaKYCLevel = "level_1" | "level_2" | "level_3";

export interface IndiaComplianceCheck {
  passed: boolean;
  requiresCTR: boolean;
  requiresSTR: boolean;
  requiresTravelRule: boolean;
  requiresEDD: boolean;
  requiresKYCUpgrade: boolean;
  requiredLevel?: IndiaKYCLevel;
  alerts: IndiaComplianceAlert[];
}

export interface IndiaComplianceAlert {
  type: "CTR" | "STR" | "TRAVEL_RULE" | "EDD" | "TIER_LIMIT" | "STRUCTURING" | "PEP";
  severity: "info" | "warning" | "critical";
  message: string;
  actionRequired: boolean;
  regulatoryReference?: string;
}

export interface IndiaTransactionContext {
  userId: string;
  recipientId: string;
  amountINR: number;
  amountUSDC: number;
  dailyTotalINR: number;
  monthlyTotalINR: number;
  recipientLevel: IndiaKYCLevel;
  recipientMonthlyLimit: number;
  isPEP?: boolean;
}

/**
 * India Travel Rule Metadata (per IVMS101 / FIU-IND requirements)
 */
export interface IndiaTravelRulePacket {
  originator_full_name: string;
  originator_address: string;
  originator_account_id: string; // Wallet address
  beneficiary_name: string;
  beneficiary_upi_id?: string;
  beneficiary_account_number?: string;
  beneficiary_ifsc?: string;
  beneficiary_pan?: string; // Permanent Account Number
  beneficiary_aadhaar_last4?: string;
  purpose_of_remittance: "FAMILY_MAINTENANCE" | "GIFT" | "MEDICAL" | "EDUCATION" | "OTHER";
}

/**
 * Get monthly limit based on India KYC level
 */
export function getIndiaLevelLimit(level: IndiaKYCLevel): number {
  switch (level) {
    case "level_1":
      return INDIA_THRESHOLDS.TIER_1_MONTHLY_MAX_INR;
    case "level_2":
      return INDIA_THRESHOLDS.TIER_2_MONTHLY_MAX_INR;
    case "level_3":
      return INDIA_THRESHOLDS.TIER_3_MONTHLY_MAX_INR;
    default:
      return INDIA_THRESHOLDS.TIER_1_MONTHLY_MAX_INR;
  }
}

/**
 * Evaluate risk level for India transaction
 */
export function evaluateIndiaRisk(amountINR: number, userLevel: IndiaKYCLevel): string {
  if (amountINR >= INDIA_THRESHOLDS.CTR_SINGLE_THRESHOLD_INR) {
    return "REQUIRE_CTR_FILING";
  }
  if (amountINR >= INDIA_THRESHOLDS.TRAVEL_RULE_THRESHOLD_INR) {
    return "REQUIRE_TRAVEL_RULE_DATA";
  }
  return "STANDARD";
}

/**
 * Main compliance check for India transactions
 */
export async function checkIndiaTransactionCompliance(
  context: IndiaTransactionContext
): Promise<IndiaComplianceCheck> {
  const alerts: IndiaComplianceAlert[] = [];
  let requiresCTR = false;
  let requiresSTR = false;
  let requiresTravelRule = false;
  let requiresEDD = false;
  let requiresKYCUpgrade = false;
  let requiredLevel: IndiaKYCLevel | undefined;

  const newMonthlyTotal = context.monthlyTotalINR + context.amountINR;
  const newDailyTotal = context.dailyTotalINR + context.amountINR;

  // 1. Check CTR Reporting requirement (₹10 lakh threshold)
  // Per PMLA Rule 3 - Cash Transaction Report
  if (context.amountINR >= INDIA_THRESHOLDS.CTR_SINGLE_THRESHOLD_INR) {
    requiresCTR = true;
    alerts.push({
      type: "CTR",
      severity: "critical",
      message: `Transaction triggers FIU-IND CTR (≥ ₹${(INDIA_THRESHOLDS.CTR_SINGLE_THRESHOLD_INR / 100000).toFixed(0)} lakh)`,
      actionRequired: true,
      regulatoryReference: "PMLA 2002 Rule 3, FIU-IND CTR Guidelines",
    });
  }

  // Monthly aggregate CTR check
  if (newMonthlyTotal >= INDIA_THRESHOLDS.CTR_THRESHOLD_INR) {
    requiresCTR = true;
    alerts.push({
      type: "CTR",
      severity: "critical",
      message: `Monthly aggregate triggers FIU-IND CTR (≥ ₹10 lakh/month)`,
      actionRequired: true,
      regulatoryReference: "PMLA 2002 Rule 3",
    });
  }

  // 2. Check Travel Rule requirement (₹2,50,000 threshold)
  if (context.amountINR >= INDIA_THRESHOLDS.TRAVEL_RULE_THRESHOLD_INR) {
    requiresTravelRule = true;
    alerts.push({
      type: "TRAVEL_RULE",
      severity: "info",
      message: `Travel Rule applies - originator and beneficiary PII required (≥ ₹2.5 lakh)`,
      actionRequired: true,
      regulatoryReference: "FATF Recommendation 16, RBI Master Direction on KYC",
    });
  }

  // 3. Check EDD requirement (₹50 lakh monthly)
  if (newMonthlyTotal >= INDIA_THRESHOLDS.EDD_THRESHOLD_INR) {
    requiresEDD = true;
    alerts.push({
      type: "EDD",
      severity: "warning",
      message: `Enhanced Due Diligence required (monthly volume ≥ ₹50 lakh)`,
      actionRequired: true,
      regulatoryReference: "RBI Master Direction on KYC 2016",
    });
  }

  // 4. Check PEP status
  if (context.isPEP) {
    requiresEDD = true;
    alerts.push({
      type: "PEP",
      severity: "warning",
      message: "Recipient is a Politically Exposed Person - enhanced monitoring required",
      actionRequired: true,
      regulatoryReference: "PMLA 2002 Section 12AA",
    });
  }

  // 5. Check for structuring patterns (multiple transfers just below CTR threshold)
  const structuringDetected = await detectIndiaStructuring(context.userId, context.recipientId);
  if (structuringDetected) {
    requiresSTR = true;
    alerts.push({
      type: "STRUCTURING",
      severity: "critical",
      message: "Potential structuring detected - multiple transactions just below ₹10 lakh threshold",
      actionRequired: true,
      regulatoryReference: "PMLA 2002 - STR filing within 7 days",
    });
  }

  // 6. Check KYC level limits
  if (newMonthlyTotal > context.recipientMonthlyLimit) {
    requiresKYCUpgrade = true;

    if (context.recipientLevel === "level_1" && newMonthlyTotal <= INDIA_THRESHOLDS.TIER_2_MONTHLY_MAX_INR) {
      requiredLevel = "level_2";
      alerts.push({
        type: "TIER_LIMIT",
        severity: "warning",
        message: `KYC upgrade to Level 2 required (PAN/Aadhaar + Address Proof)`,
        actionRequired: true,
        regulatoryReference: "RBI KYC Master Direction 2016",
      });
    } else if (context.recipientLevel !== "level_3") {
      requiredLevel = "level_3";
      alerts.push({
        type: "TIER_LIMIT",
        severity: "warning",
        message: `KYC upgrade to Level 3 required (Video KYC + Source of Funds)`,
        actionRequired: true,
        regulatoryReference: "RBI KYC Master Direction 2016",
      });
    } else {
      alerts.push({
        type: "TIER_LIMIT",
        severity: "critical",
        message: "Transaction exceeds maximum allowed limits",
        actionRequired: true,
      });
    }
  }

  return {
    passed: !requiresKYCUpgrade && alerts.filter((a) => a.severity === "critical").length === 0,
    requiresCTR,
    requiresSTR,
    requiresTravelRule,
    requiresEDD,
    requiresKYCUpgrade,
    requiredLevel,
    alerts,
  };
}

/**
 * Detect potential structuring patterns for India
 * Looking for multiple transfers just below ₹10 lakh (CTR threshold)
 */
async function detectIndiaStructuring(userId: string, recipientId: string): Promise<boolean> {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();

  try {
    const { data: transactions } = await supabase
      .from("remittance_transactions")
      .select("amount_local_currency, user_id, created_at")
      .eq("recipient_id", recipientId)
      .eq("destination_country", "IN")
      .gte("created_at", startOfDay)
      .order("created_at", { ascending: false });

    if (!transactions || transactions.length < 3) return false;

    // Check for pattern: 3+ transactions between ₹8 lakh - ₹9.99 lakh
    const suspiciousTransactions = transactions.filter(
      (tx) => tx.amount_local_currency && 
        tx.amount_local_currency >= 800000 && 
        tx.amount_local_currency < 1000000
    );

    return suspiciousTransactions.length >= 3;
  } catch (error) {
    console.error("Error detecting India structuring:", error);
    return false;
  }
}

/**
 * File a CTR (Cash Transaction Report) for India with FIU-IND
 */
export async function fileIndiaCTR(params: {
  userId: string;
  transactionId: string;
  amountINR: number;
  reason: string;
}): Promise<{ success: boolean; reportId?: string; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: params.userId,
        transaction_id: params.transactionId,
        report_type: "ctr",
        amount_php: params.amountINR, // Reusing field for INR
        reason: params.reason,
        status: "pending",
        country: "IN",
        report_data: {
          filed_at: new Date().toISOString(),
          transaction_id: params.transactionId,
          amount_inr: params.amountINR,
          threshold_inr: INDIA_THRESHOLDS.CTR_SINGLE_THRESHOLD_INR,
          regulatory_body: "FIU-IND",
          report_type: "CTR",
          deadline: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(), // 15 days per PMLA
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing India CTR:", error);
    return { success: false, error: error.message };
  }
}

/**
 * File an STR (Suspicious Transaction Report) for India with FIU-IND
 */
export async function fileIndiaSTR(params: {
  userId: string;
  transactionId?: string;
  amountINR: number;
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
        amount_php: params.amountINR,
        reason: params.reason,
        status: "pending",
        country: "IN",
        report_data: {
          filed_at: new Date().toISOString(),
          suspicious_indicators: params.suspiciousIndicators,
          deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days per PMLA
          regulatory_body: "FIU-IND",
          report_type: "STR",
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing India STR:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Get recipient's current India KYC level and limits
 */
export async function getIndiaRecipientCompliance(recipientId: string): Promise<{
  level: IndiaKYCLevel;
  monthlyLimit: number;
  monthlyUsed: number;
  dailyUsed: number;
  panVerified: boolean;
  aadhaarVerified: boolean;
} | null> {
  try {
    const { data: kycData } = await supabase
      .from("recipient_kyc")
      .select("tier, gov_id_verified")
      .eq("recipient_id", recipientId)
      .single();

    if (!kycData) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];

    // Using the existing user_transaction_limits table for India
    const { data: usageData } = await supabase
      .from("user_transaction_limits")
      .select("daily_total_php, monthly_total_php")
      .eq("user_id", user.id)
      .eq("recipient_id", recipientId)
      .eq("date", today)
      .single();

    // Map Philippine tier to India level (tier_1 -> level_1, etc.)
    const tierToLevel: Record<string, IndiaKYCLevel> = {
      tier_1: "level_1",
      tier_2: "level_2",
      tier_3: "level_3",
    };
    const level = tierToLevel[kycData.tier] || "level_1";

    return {
      level,
      monthlyLimit: getIndiaLevelLimit(level),
      monthlyUsed: usageData?.monthly_total_php || 0, // Reusing field for INR
      dailyUsed: usageData?.daily_total_php || 0,
      panVerified: kycData.gov_id_verified || false,
      aadhaarVerified: kycData.gov_id_verified || false,
    };
  } catch (error) {
    console.error("Error getting India recipient compliance:", error);
    return null;
  }
}

/**
 * Update India transaction limits after successful transaction
 */
export async function updateIndiaTransactionLimits(params: {
  userId: string;
  recipientId: string;
  amountINR: number;
}): Promise<boolean> {
  try {
    const today = new Date().toISOString().split("T")[0];
    const monthYear = new Date().toISOString().slice(0, 7);

    // Using user_transaction_limits table for India (reusing PHP fields for INR)
    const { data: existing } = await supabase
      .from("user_transaction_limits")
      .select("id, daily_total_php, monthly_total_php")
      .eq("user_id", params.userId)
      .eq("recipient_id", params.recipientId)
      .eq("date", today)
      .single();

    if (existing) {
      const { error } = await supabase
        .from("user_transaction_limits")
        .update({
          daily_total_php: existing.daily_total_php + params.amountINR,
          monthly_total_php: existing.monthly_total_php + params.amountINR,
        })
        .eq("id", existing.id);

      if (error) throw error;
    } else {
      const { data: monthlyData } = await supabase
        .from("user_transaction_limits")
        .select("monthly_total_php")
        .eq("user_id", params.userId)
        .eq("recipient_id", params.recipientId)
        .eq("month_year", monthYear)
        .order("date", { ascending: false })
        .limit(1)
        .single();

      const previousMonthlyTotal = monthlyData?.monthly_total_php || 0;

      const { error } = await supabase.from("user_transaction_limits").insert({
        user_id: params.userId,
        recipient_id: params.recipientId,
        date: today,
        month_year: monthYear,
        daily_total_php: params.amountINR,
        monthly_total_php: previousMonthlyTotal + params.amountINR,
      });

      if (error) throw error;
    }

    return true;
  } catch (error) {
    console.error("Error updating India transaction limits:", error);
    return false;
  }
}
