import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

// Input validation schema
const SanctionsCheckRequestSchema = z.object({
  recipientId: z.string().uuid("Invalid recipient ID format"),
  name: z.string().min(1, "Name is required").max(200, "Name too long").transform(s => s.trim()),
  address: z.string().max(500, "Address too long").optional().transform(s => s?.trim()),
  dateOfBirth: z.string().refine((val) => {
    if (!val) return true;
    const date = new Date(val);
    return !isNaN(date.getTime()) && date < new Date();
  }, "Invalid date of birth").optional(),
  checkTypes: z.array(z.enum(["OFAC", "AMLC", "PEP"])).min(1, "At least one check type required").optional().default(["OFAC", "AMLC", "PEP"]),
});

type SanctionsCheckRequest = z.infer<typeof SanctionsCheckRequestSchema>;

interface SanctionsResult {
  checkType: string;
  result: "clear" | "match" | "pending";
  matchDetails?: {
    matchScore: number;
    listName: string;
    matchedName?: string;
    reason?: string;
  };
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get user from auth header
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
    const parseResult = SanctionsCheckRequestSchema.safeParse(rawBody);
    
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

    const { recipientId, name, address, dateOfBirth, checkTypes } = parseResult.data;

    console.log(`[Sanctions Screening] Checking: ${name} for recipient: ${recipientId}`);

    const results: SanctionsResult[] = [];

    // Perform sanctions checks
    for (const checkType of checkTypes) {
      const result = await performSanctionsCheck(checkType, name, address, dateOfBirth);
      results.push(result);

      // Save result to database
      const { error: insertError } = await supabase.from("sanctions_checks").insert({
        recipient_id: recipientId,
        user_id: user.id,
        check_type: checkType,
        result: result.result,
        match_details: result.matchDetails || null,
      });

      if (insertError) {
        console.error(`Error saving ${checkType} check:`, insertError);
      }
    }

    // Check if any matches were found
    const hasMatch = results.some((r) => r.result === "match");
    const allClear = results.every((r) => r.result === "clear");

    console.log(`[Sanctions Screening] Complete. Match: ${hasMatch}, All Clear: ${allClear}`);

    return new Response(
      JSON.stringify({
        success: true,
        recipientId,
        name,
        results,
        overallStatus: hasMatch ? "match" : allClear ? "clear" : "pending",
        checkedAt: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("[Sanctions Screening] Error:", errorMessage);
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
 * Perform sanctions check against specified list
 * In production, this would call actual OFAC API, AMLC API, or PEP databases
 */
async function performSanctionsCheck(
  checkType: string,
  name: string,
  address?: string,
  dateOfBirth?: string
): Promise<SanctionsResult> {
  // Simulate API call delay
  await new Promise((resolve) => setTimeout(resolve, 500));

  // In production, integrate with:
  // - OFAC: https://sanctionssearch.ofac.treas.gov/
  // - AMLC: Philippine Anti-Money Laundering Council database
  // - PEP: Politically Exposed Persons databases (e.g., World-Check, Dow Jones)

  // Demo implementation - always returns clear unless name contains test keywords
  const lowerName = name.toLowerCase();
  
  // Test names that trigger matches (for demo purposes)
  const testMatchNames = ["test match", "blocked person", "sanctioned individual"];
  const isTestMatch = testMatchNames.some((test) => lowerName.includes(test));

  if (isTestMatch) {
    return {
      checkType,
      result: "match",
      matchDetails: {
        matchScore: 95,
        listName: `${checkType} Sanctions List`,
        matchedName: name,
        reason: "Exact name match found in sanctions database",
      },
    };
  }

  // Check for partial matches (fuzzy matching would be used in production)
  const suspiciousKeywords = ["suspicious", "flagged"];
  const isSuspicious = suspiciousKeywords.some((kw) => lowerName.includes(kw));

  if (isSuspicious) {
    return {
      checkType,
      result: "pending",
      matchDetails: {
        matchScore: 65,
        listName: `${checkType} Watch List`,
        reason: "Partial match requires manual review",
      },
    };
  }

  return {
    checkType,
    result: "clear",
  };
}