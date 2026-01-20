import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Regulatory thresholds
const CTR_THRESHOLD_PHP = 500000;

// Input validation schema
const CTRRequestSchema = z.object({
  transactionId: z.string().uuid("Invalid transaction ID format"),
  amountPHP: z.number().positive("Amount must be positive").max(100000000, "Amount exceeds maximum allowed"),
  senderId: z.string().uuid("Invalid sender ID format"),
  senderName: z.string().min(1, "Sender name is required").max(200, "Sender name too long"),
  senderAddress: z.string().min(1, "Sender address is required").max(500, "Sender address too long"),
  recipientId: z.string().uuid("Invalid recipient ID format"),
  recipientName: z.string().min(1, "Recipient name is required").max(200, "Recipient name too long"),
  recipientAddress: z.string().min(1, "Recipient address is required").max(500, "Recipient address too long"),
  disbursementMethod: z.enum(["instapay", "pesonet", "gcash", "maya", "bank_transfer"], {
    errorMap: () => ({ message: "Invalid disbursement method" })
  }),
  purpose: z.string().max(200, "Purpose too long").optional(),
});

type CTRRequest = z.infer<typeof CTRRequestSchema>;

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
    const parseResult = CTRRequestSchema.safeParse(rawBody);
    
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
      amountPHP,
      senderId,
      senderName,
      senderAddress,
      recipientId,
      recipientName,
      recipientAddress,
      disbursementMethod,
      purpose,
    } = parseResult.data;

    // Validate CTR requirement
    if (amountPHP < CTR_THRESHOLD_PHP) {
      return new Response(
        JSON.stringify({
          success: false,
          error: `CTR not required for amounts below PHP ${CTR_THRESHOLD_PHP.toLocaleString()}`,
        }),
        {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    console.log(`[CTR] Filing report for transaction: ${transactionId}, Amount: PHP ${amountPHP}`);

    // Generate CTR report data per BSP requirements
    const ctrData = {
      report_version: "1.0",
      report_type: "CTR",
      filing_institution: {
        name: "BASE Sender",
        registration_number: "VASP-2024-XXX", // Would be actual BSP registration
        address: "Manila, Philippines",
      },
      transaction: {
        id: transactionId,
        date: new Date().toISOString(),
        amount_php: amountPHP,
        type: "Cross-Border Remittance",
        disbursement_method: disbursementMethod,
        purpose: purpose || "Personal Remittance",
      },
      originator: {
        id: senderId,
        name: senderName,
        address: senderAddress,
        country: "US",
      },
      beneficiary: {
        id: recipientId,
        name: recipientName,
        address: recipientAddress,
        country: "PH",
      },
      filing_deadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(), // 5 banking days
      filed_at: new Date().toISOString(),
    };

    // Save CTR to database
    const { data: report, error: insertError } = await supabase
      .from("compliance_reports")
      .insert({
        user_id: user.id,
        transaction_id: transactionId,
        report_type: "ctr",
        amount_php: amountPHP,
        reason: `Covered Transaction Report - Amount PHP ${amountPHP.toLocaleString()} exceeds threshold`,
        status: "filed",
        report_data: ctrData,
        filed_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (insertError) {
      console.error("[CTR] Database error:", insertError);
      throw new Error("Failed to file CTR report");
    }

    console.log(`[CTR] Report filed successfully. Report ID: ${report.id}`);

    // In production, this would transmit to AMLC electronically
    // For now, we log and store for manual submission

    return new Response(
      JSON.stringify({
        success: true,
        reportId: report.id,
        reportType: "CTR",
        status: "filed",
        transactionId,
        amountPHP,
        filedAt: ctrData.filed_at,
        deadline: ctrData.filing_deadline,
        message: "Covered Transaction Report filed successfully",
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[CTR] Error:", errorMessage);
    return new Response(
      JSON.stringify({ success: false, error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});