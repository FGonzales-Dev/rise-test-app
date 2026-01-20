import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// FIU-IND Regulatory thresholds (in INR)
const CTR_THRESHOLD_INR = 1000000; // ₹10 lakh

// Validation patterns
const upiIdPattern = /^[a-zA-Z0-9._-]+@[a-zA-Z0-9]+$/;
const ifscPattern = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const panPattern = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const walletAddressPattern = /^0x[a-fA-F0-9]{40}$/;

// Input validation schema
const IndiaCTRRequestSchema = z.object({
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
  purpose: z.string().max(200, "Purpose too long").optional(),
});

type IndiaCTRRequest = z.infer<typeof IndiaCTRRequestSchema>;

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
    const parseResult = IndiaCTRRequestSchema.safeParse(rawBody);
    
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
      purpose,
    } = parseResult.data;

    // Validate CTR requirement
    if (amountINR < CTR_THRESHOLD_INR) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `CTR not required for amounts below ₹${(CTR_THRESHOLD_INR / 100000).toFixed(0)} lakh`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log(`[FIU-IND CTR] Filing report for transaction: ${transactionId}, Amount: ₹${amountINR.toLocaleString()}`);

    // Generate CTR report data per FIU-IND / PMLA 2002 requirements
    const ctrData = {
      report_version: "1.0",
      report_type: "CTR",
      regulatory_body: "FIU-IND",
      filing_institution: {
        name: "BASE Sender",
        registration_number: "VASP-IN-2024-XXX", // Would be actual RBI/FIU registration
        address: "United States",
        country: "US",
      },
      transaction: {
        id: transactionId,
        date: new Date().toISOString(),
        amount_inr: amountINR,
        amount_formatted: `₹${amountINR.toLocaleString()}`,
        type: "Cross-Border Inward Remittance",
        disbursement_method: disbursementMethod,
        disbursement_rail: getDisbursementRail(disbursementMethod, amountINR),
        purpose: purpose || "Family Maintenance",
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
      compliance: {
        threshold_inr: CTR_THRESHOLD_INR,
        threshold_formatted: `₹${(CTR_THRESHOLD_INR / 100000).toFixed(0)} lakh`,
        regulatory_reference: "PMLA 2002 Rule 3, FIU-IND CTR Guidelines",
        filing_deadline: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(), // 15 days per PMLA
      },
      filed_at: new Date().toISOString(),
    };

    // Save CTR to database
    const { data: report, error: insertError } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: user.id,
        transaction_id: transactionId,
        report_type: "ctr",
        amount_php: amountINR, // Reusing field for INR
        reason: `FIU-IND Cash Transaction Report - Amount ₹${amountINR.toLocaleString()} exceeds ₹10 lakh threshold`,
        status: "filed",
        country: "IN",
        report_data: ctrData,
        filed_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("[FIU-IND CTR] Database error:", insertError);
      throw new Error("Failed to file CTR report");
    }

    console.log(`[FIU-IND CTR] Report filed successfully. Report ID: ${report.id}`);

    // In production, this would transmit to FIU-IND electronically via their portal
    // For now, we log and store for manual submission

    return new Response(
      JSON.stringify({
        success: true,
        reportId: report.id,
        reportType: "CTR",
        regulatoryBody: "FIU-IND",
        status: "filed",
        transactionId,
        amountINR,
        amountFormatted: `₹${amountINR.toLocaleString()}`,
        filedAt: ctrData.filed_at,
        deadline: ctrData.compliance.filing_deadline,
        message: "FIU-IND Cash Transaction Report filed successfully",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[FIU-IND CTR] Error:", errorMessage);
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