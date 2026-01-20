import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// STR categories per FIU-IND / PMLA 2002 guidelines
const STR_CATEGORIES = [
  "structuring",
  "pep_transaction",
  "sanctions_match",
  "unusual_pattern",
  "high_risk_jurisdiction",
  "inconsistent_profile",
  "rapid_movement",
  "shell_company",
  "third_party_funding",
  "other"
] as const;

type STRCategory = typeof STR_CATEGORIES[number];

// Validation patterns
const upiIdPattern = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const panPattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const walletAddressPattern = /^0x[a-fA-F0-9]{40}$/;

// Input validation schema
const IndiaSTRRequestSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID format"),
  amountINR: z.number().positive("Amount must be positive").max(1000000000, "Amount exceeds maximum allowed"),
  senderId: z.string().uuid("Invalid sender ID format"),
  senderName: z.string().min(1, "Sender name is required").max(200, "Sender name too long"),
  senderAddress: z.string().min(1, "Sender address is required").max(500, "Sender address too long"),
  senderWalletAddress: z.string().regex(walletAddressPattern, "Invalid wallet address format"),
  recipientId: z.string().uuid("Invalid recipient ID format"),
  recipientName: z.string().min(1, "Recipient name is required").max(200, "Recipient name too long"),
  recipientAddress: z.string().min(1, "Recipient address is required").max(500, "Recipient address too long"),
  recipientUpiId: z.string().regex(upiIdPattern, "Invalid UPI ID format").optional().or(z.literal("")),
  recipientAccountNumber: z.string().min(9, "Account number too short").max(18, "Account number too long").optional().or(z.literal("")),
  recipientIfsc: z.string().regex(ifscPattern, "Invalid IFSC code format").optional().or(z.literal("")),
  recipientPan: z.string().regex(panPattern, "Invalid PAN format").optional().or(z.literal("")),
  disbursementMethod: z.enum(["upi", "imps", "neft", "rtgs", "bank_transfer"], {
    errorMap: () => ({ message: "Invalid disbursement method" })
  }),
  suspicionCategory: z.enum(STR_CATEGORIES, {
    errorMap: () => ({ message: "Invalid suspicion category" })
  }),
  suspicionDetails: z.string().min(10, "Suspicion details must be at least 10 characters").max(2000, "Suspicion details too long"),
  relatedTransactionIds: z.array(z.string().uuid("Invalid related transaction ID")).optional(),
});

type IndiaSTRRequest = z.infer<typeof IndiaSTRRequestSchema>;

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      throw new Error("Missing authorization header");
    }

    const token = authHeader.replace("Bearer ", "");
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      throw new Error("Unauthorized");
    }

    // Parse and validate request body
    const rawBody = await req.json();
    const parseResult = IndiaSTRRequestSchema.safeParse(rawBody);
    
    if (!parseResult.success) {
      const errorMessages = parseResult.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ');
      return new Response(
        JSON.stringify({
          success: false,
          error: `Validation failed: ${errorMessages}`,
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const {
      transactionId,
      amountINR,
      senderId,
      senderName,
      senderAddress,
      senderWalletAddress,
      recipientId,
      recipientName,
      recipientAddress,
      recipientUpiId,
      recipientAccountNumber,
      recipientIfsc,
      recipientPan,
      disbursementMethod,
      suspicionCategory,
      suspicionDetails,
      relatedTransactionIds,
    } = parseResult.data;

    console.log(`[FIU-IND STR] Filing suspicious transaction report for: ${transactionId}`);
    console.log(`[FIU-IND STR] Category: ${suspicionCategory}, Amount: ₹${amountINR.toLocaleString()}`);

    // Calculate 24-hour filing deadline per PMLA guidelines
    const filingDeadline = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Generate STR report data per FIU-IND / PMLA 2002 requirements
    const strData = {
      report_version: "1.0",
      report_type: "STR",
      regulatory_body: "FIU-IND",
      priority: "HIGH",
      filing_institution: {
        name: "BASE Sender",
        registration_number: "VASP-IN-2024-XXX", // Would be actual RBI/FIU registration
        address: "United States",
        country: "US",
        reporting_officer: "Compliance Officer",
      },
      transaction: {
        id: transactionId,
        date: new Date().toISOString(),
        amount_inr: amountINR,
        amount_formatted: `₹${amountINR.toLocaleString()}`,
        type: "Cross-Border Inward Remittance",
        disbursement_method: disbursementMethod,
        disbursement_rail: getDisbursementRail(disbursementMethod, amountINR),
        related_transactions: relatedTransactionIds || [],
      },
      originator: {
        id: senderId,
        name: senderName,
        address: senderAddress,
        wallet_address: senderWalletAddress,
        country: "US",
      },
      beneficiary: {
        id: recipientId,
        name: recipientName,
        address: recipientAddress,
        upi_id: recipientUpiId || null,
        account_number: recipientAccountNumber || null,
        ifsc_code: recipientIfsc || null,
        pan: recipientPan || null,
        country: "IN",
      },
      suspicion: {
        category: suspicionCategory,
        category_description: getCategoryDescription(suspicionCategory),
        details: suspicionDetails,
        indicators: getSuspicionIndicators(suspicionCategory),
        risk_level: getRiskLevel(suspicionCategory, amountINR),
      },
      compliance: {
        regulatory_reference: "PMLA 2002 Section 12, FIU-IND STR Guidelines",
        filing_deadline: filingDeadline.toISOString(),
        filing_deadline_hours: 24,
        action_required: "Immediate review and potential account freeze",
      },
      filed_at: new Date().toISOString(),
    };

    // Save STR to database
    const { data: report, error: insertError } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: user.id,
        transaction_id: transactionId,
        report_type: "str",
        amount_php: amountINR, // Reusing field for INR
        reason: `FIU-IND Suspicious Transaction Report - ${getCategoryDescription(suspicionCategory)}: ${suspicionDetails}`,
        status: "filed",
        country: "IN",
        report_data: strData,
        filed_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("[FIU-IND STR] Database error:", insertError);
      throw new Error("Failed to file STR report");
    }

    console.log(`[FIU-IND STR] Report filed successfully. Report ID: ${report.id}`);

    // In production, this would:
    // 1. Transmit to FIU-IND electronically via their FINNET portal
    // 2. Trigger immediate internal review
    // 3. Potentially freeze the account pending investigation

    return new Response(
      JSON.stringify({
        success: true,
        reportId: report.id,
        reportType: "STR",
        regulatoryBody: "FIU-IND",
        status: "filed",
        priority: "HIGH",
        transactionId,
        amountINR,
        amountFormatted: `₹${amountINR.toLocaleString()}`,
        suspicionCategory,
        riskLevel: strData.suspicion.risk_level,
        filedAt: strData.filed_at,
        deadline: filingDeadline.toISOString(),
        deadlineHours: 24,
        message: "FIU-IND Suspicious Transaction Report filed successfully - 24 hour deadline",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[FIU-IND STR] Error:", errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});

/**
 * Determine disbursement rail based on method and amount
 */
function getDisbursementRail(method: string, amountINR: number): string {
  if (method === "upi") {
    return amountINR <= 100000 ? "UPI" : "IMPS";
  }
  if (amountINR <= 500000) return "IMPS";
  if (amountINR <= 1000000) return "NEFT";
  return "RTGS";
}

/**
 * Get human-readable category description
 */
function getCategoryDescription(category: STRCategory): string {
  const descriptions: Record<STRCategory, string> = {
    structuring: "Transaction Structuring (Smurfing)",
    pep_transaction: "Politically Exposed Person Transaction",
    sanctions_match: "Sanctions List Match",
    unusual_pattern: "Unusual Transaction Pattern",
    high_risk_jurisdiction: "High Risk Jurisdiction",
    inconsistent_profile: "Inconsistent with Customer Profile",
    rapid_movement: "Rapid Movement of Funds",
    shell_company: "Suspected Shell Company",
    third_party_funding: "Third Party Funding Concerns",
    other: "Other Suspicious Activity",
  };
  return descriptions[category];
}

/**
 * Get suspicion indicators based on category
 */
function getSuspicionIndicators(category: STRCategory): string[] {
  const indicators: Record<STRCategory, string[]> = {
    structuring: [
      "Multiple transactions just below reporting threshold",
      "Frequent small transfers to same beneficiary",
      "Pattern suggests intentional avoidance of CTR",
    ],
    pep_transaction: [
      "Beneficiary identified as Politically Exposed Person",
      "Transaction involves government official or family",
      "Enhanced due diligence required",
    ],
    sanctions_match: [
      "Name match against OFAC SDN list",
      "Name match against UN Sanctions list",
      "Name match against India UAPA list",
    ],
    unusual_pattern: [
      "Transaction inconsistent with normal behavior",
      "Sudden increase in transaction volume",
      "Unusual timing or frequency",
    ],
    high_risk_jurisdiction: [
      "Funds originating from FATF grey/black list country",
      "Connection to high-risk geographic region",
      "Lack of transparent beneficial ownership",
    ],
    inconsistent_profile: [
      "Transaction amount inconsistent with declared income",
      "Purpose of transaction unclear or suspicious",
      "Customer unable to provide valid explanation",
    ],
    rapid_movement: [
      "Funds moved immediately upon receipt",
      "No apparent business reason for speed",
      "Layering pattern detected",
    ],
    shell_company: [
      "Beneficiary appears to be shell entity",
      "No legitimate business activity identified",
      "Complex ownership structure",
    ],
    third_party_funding: [
      "Funds appear to come from undisclosed third party",
      "Inconsistency between originator and actual sender",
      "Potential money mule activity",
    ],
    other: [
      "Activity flagged for manual review",
      "Does not fit standard categories",
      "Requires further investigation",
    ],
  };
  return indicators[category];
}

/**
 * Determine risk level based on category and amount
 */
function getRiskLevel(category: STRCategory, amountINR: number): "CRITICAL" | "HIGH" | "MEDIUM" {
  // Critical risk categories
  if (["sanctions_match", "pep_transaction", "shell_company"].includes(category)) {
    return "CRITICAL";
  }
  
  // High risk for large amounts or serious categories
  if (amountINR >= 1000000 || ["structuring", "rapid_movement", "third_party_funding"].includes(category)) {
    return "HIGH";
  }
  
  return "MEDIUM";
}