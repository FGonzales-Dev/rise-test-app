/**
 * Compliance Engine for Philippine Remittance
 * Implements BSP Circular No. 1108 (VASP Guidelines) and 2025 Amendments (Circular No. 1222)
 */

import { supabase } from "@/integrations/supabase/client";

// Regulatory thresholds
export const THRESHOLDS = {
  CTR_THRESHOLD_PHP: 500000, // Covered Transaction Report threshold
  EDD_THRESHOLD_PHP: 1000000, // Enhanced Due Diligence threshold
  TRAVEL_RULE_THRESHOLD_PHP: 50000, // Cross-border Travel Rule threshold
  OCCASIONAL_TRANSACTION_PHP: 5000, // Minimum for full record-keeping
  TIER_1_LIMIT_PHP: 50000,
  TIER_2_LIMIT_PHP: 500000,
  TIER_3_LIMIT_PHP: 1000000,
};

export type KYCTier = "tier_1" | "tier_2" | "tier_3";

export interface ComplianceCheck {
  passed: boolean;
  requiresCTR: boolean;
  requiresSTR: boolean;
  requiresEDD: boolean;
  requiresTravelRule: boolean;
  requiresKYCUpgrade: boolean;
  requiredTier?: KYCTier;
  alerts: ComplianceAlert[];
}

export interface ComplianceAlert {
  type: "CTR" | "STR" | "EDD" | "TIER_LIMIT" | "TRAVEL_RULE" | "STRUCTURING" | "PEP";
  severity: "info" | "warning" | "critical";
  message: string;
  actionRequired: boolean;
}

export interface TransactionContext {
  userId: string;
  recipientId: string;
  amountPHP: number;
  amountUSDC: number;
  dailyTotalPHP: number;
  monthlyTotalPHP: number;
  recipientTier: KYCTier;
  recipientMonthlyLimit: number;
  isPEP?: boolean;
}

/**
 * Main compliance check for a transaction
 */
export async function checkTransactionCompliance(
  context: TransactionContext
): Promise<ComplianceCheck> {
  const alerts: ComplianceAlert[] = [];
  let requiresCTR = false;
  let requiresSTR = false;
  let requiresEDD = false;
  let requiresTravelRule = false;
  let requiresKYCUpgrade = false;
  let requiredTier: KYCTier | undefined;

  const newMonthlyTotal = context.monthlyTotalPHP + context.amountPHP;
  const newDailyTotal = context.dailyTotalPHP + context.amountPHP;

  // 1. Check CTR requirement (PHP 500,000+ in one banking day)
  if (context.amountPHP >= THRESHOLDS.CTR_THRESHOLD_PHP || newDailyTotal >= THRESHOLDS.CTR_THRESHOLD_PHP) {
    requiresCTR = true;
    alerts.push({
      type: "CTR",
      severity: "critical",
      message: `Transaction triggers CTR reporting (≥ PHP ${THRESHOLDS.CTR_THRESHOLD_PHP.toLocaleString()})`,
      actionRequired: true,
    });
  }

  // 2. Check EDD requirement (PHP 1,000,000+ monthly)
  if (newMonthlyTotal >= THRESHOLDS.EDD_THRESHOLD_PHP) {
    requiresEDD = true;
    alerts.push({
      type: "EDD",
      severity: "warning",
      message: `Enhanced Due Diligence required (monthly volume ≥ PHP ${THRESHOLDS.EDD_THRESHOLD_PHP.toLocaleString()})`,
      actionRequired: true,
    });
  }

  // 3. Check Travel Rule requirement (PHP 50,000+)
  if (context.amountPHP >= THRESHOLDS.TRAVEL_RULE_THRESHOLD_PHP) {
    requiresTravelRule = true;
    alerts.push({
      type: "TRAVEL_RULE",
      severity: "info",
      message: `Travel Rule applies (≥ PHP ${THRESHOLDS.TRAVEL_RULE_THRESHOLD_PHP.toLocaleString()})`,
      actionRequired: false,
    });
  }

  // 4. Check for structuring/smurfing patterns
  const structuringDetected = await detectStructuring(context.userId, context.recipientId);
  if (structuringDetected) {
    requiresSTR = true;
    alerts.push({
      type: "STRUCTURING",
      severity: "critical",
      message: "Potential structuring detected - multiple transactions just below threshold",
      actionRequired: true,
    });
  }

  // 5. Check PEP status
  if (context.isPEP) {
    requiresEDD = true;
    alerts.push({
      type: "PEP",
      severity: "warning",
      message: "Recipient is a Politically Exposed Person - enhanced monitoring required",
      actionRequired: true,
    });
  }

  // 6. Check tier limits
  if (newMonthlyTotal > context.recipientMonthlyLimit) {
    requiresKYCUpgrade = true;
    
    if (context.recipientTier === "tier_1" && newMonthlyTotal <= THRESHOLDS.TIER_2_LIMIT_PHP) {
      requiredTier = "tier_2";
    } else if (newMonthlyTotal <= THRESHOLDS.TIER_3_LIMIT_PHP) {
      requiredTier = "tier_3";
    } else {
      // Exceeds all tier limits
      alerts.push({
        type: "TIER_LIMIT",
        severity: "critical",
        message: "Transaction exceeds maximum allowed limits",
        actionRequired: true,
      });
    }

    if (requiredTier) {
      alerts.push({
        type: "TIER_LIMIT",
        severity: "warning",
        message: `KYC upgrade to ${requiredTier.replace("_", " ").toUpperCase()} required`,
        actionRequired: true,
      });
    }
  }

  return {
    passed: !requiresKYCUpgrade && alerts.filter((a) => a.severity === "critical").length === 0,
    requiresCTR,
    requiresSTR,
    requiresEDD,
    requiresTravelRule,
    requiresKYCUpgrade,
    requiredTier,
    alerts,
  };
}

/**
 * Detect potential structuring (smurfing) patterns
 * Looking for multiple transactions just below PHP 500,000 threshold
 */
async function detectStructuring(userId: string, recipientId: string): Promise<boolean> {
  const today = new Date();
  const startOfDay = new Date(today.setHours(0, 0, 0, 0)).toISOString();

  try {
    const { data: transactions } = await supabase
      .from("remittance_transactions")
      .select("amount_php, created_at")
      .eq("user_id", userId)
      .eq("recipient_id", recipientId)
      .gte("created_at", startOfDay)
      .order("created_at", { ascending: false });

    if (!transactions || transactions.length < 3) return false;

    // Check for pattern: 3+ transactions between PHP 400,000 - 499,999
    const suspiciousTransactions = transactions.filter(
      (tx) => tx.amount_php >= 400000 && tx.amount_php < 500000
    );

    return suspiciousTransactions.length >= 3;
  } catch (error) {
    console.error("Error detecting structuring:", error);
    return false;
  }
}

/**
 * File a Covered Transaction Report (CTR)
 */
export async function fileCTR(params: {
  userId: string;
  transactionId: string;
  amountPHP: number;
  reason: string;
}): Promise<{ success: boolean; reportId?: string; error?: string }> {
  try {
    const { data, error } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: params.userId,
        transaction_id: params.transactionId,
        report_type: "ctr",
        amount_php: params.amountPHP,
        reason: params.reason,
        status: "pending",
        report_data: {
          filed_at: new Date().toISOString(),
          transaction_id: params.transactionId,
          amount_php: params.amountPHP,
          threshold: THRESHOLDS.CTR_THRESHOLD_PHP,
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing CTR:", error);
    return { success: false, error: error.message };
  }
}

/**
 * File a Suspicious Transaction Report (STR)
 */
export async function fileSTR(params: {
  userId: string;
  transactionId?: string;
  amountPHP: number;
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
        amount_php: params.amountPHP,
        reason: params.reason,
        status: "pending",
        report_data: {
          filed_at: new Date().toISOString(),
          suspicious_indicators: params.suspiciousIndicators,
          deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 days
        },
      })
      .select("id")
      .single();

    if (error) throw error;

    return { success: true, reportId: data.id };
  } catch (error: any) {
    console.error("Error filing STR:", error);
    return { success: false, error: error.message };
  }
}

/**
 * Get recipient's current tier and limits
 */
export async function getRecipientCompliance(recipientId: string): Promise<{
  tier: KYCTier;
  monthlyLimit: number;
  monthlyUsed: number;
  dailyUsed: number;
} | null> {
  try {
    const { data: kycData } = await supabase
      .from("recipient_kyc")
      .select("tier, monthly_limit_php")
      .eq("recipient_id", recipientId)
      .single();

    if (!kycData) return null;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const today = new Date().toISOString().split("T")[0];

    const { data: usageData } = await supabase
      .from("user_transaction_limits")
      .select("daily_total_php, monthly_total_php")
      .eq("user_id", user.id)
      .eq("recipient_id", recipientId)
      .eq("date", today)
      .single();

    return {
      tier: kycData.tier as KYCTier,
      monthlyLimit: kycData.monthly_limit_php,
      monthlyUsed: usageData?.monthly_total_php || 0,
      dailyUsed: usageData?.daily_total_php || 0,
    };
  } catch (error) {
    console.error("Error getting recipient compliance:", error);
    return null;
  }
}

/**
 * Update transaction limits after successful transaction
 */
export async function updateTransactionLimits(params: {
  userId: string;
  recipientId: string;
  amountPHP: number;
}): Promise<boolean> {
  try {
    const today = new Date().toISOString().split("T")[0];
    const monthYear = new Date().toISOString().slice(0, 7);

    // Check if record exists for today
    const { data: existing } = await supabase
      .from("user_transaction_limits")
      .select("id, daily_total_php, monthly_total_php")
      .eq("user_id", params.userId)
      .eq("recipient_id", params.recipientId)
      .eq("date", today)
      .single();

    if (existing) {
      // Update existing record
      const { error } = await supabase
        .from("user_transaction_limits")
        .update({
          daily_total_php: existing.daily_total_php + params.amountPHP,
          monthly_total_php: existing.monthly_total_php + params.amountPHP,
        })
        .eq("id", existing.id);

      if (error) throw error;
    } else {
      // Get monthly total from previous days this month
      const startOfMonth = `${monthYear}-01`;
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

      // Create new record
      const { error } = await supabase.from("user_transaction_limits").insert({
        user_id: params.userId,
        recipient_id: params.recipientId,
        date: today,
        month_year: monthYear,
        daily_total_php: params.amountPHP,
        monthly_total_php: previousMonthlyTotal + params.amountPHP,
      });

      if (error) throw error;
    }

    return true;
  } catch (error) {
    console.error("Error updating transaction limits:", error);
    return false;
  }
}
