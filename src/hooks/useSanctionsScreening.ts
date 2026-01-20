import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SanctionsResult {
  checkType: string;
  result: "clear" | "match" | "pending";
  matchDetails?: {
    matchScore: number;
    listName: string;
    matchedName?: string;
    reason?: string;
  };
}

export interface SanctionsCheckResponse {
  success: boolean;
  recipientId: string;
  name: string;
  results: SanctionsResult[];
  overallStatus: "clear" | "match" | "pending";
  checkedAt: string;
  error?: string;
}

export const useSanctionsScreening = () => {
  const [isChecking, setIsChecking] = useState(false);
  const [lastResult, setLastResult] = useState<SanctionsCheckResponse | null>(null);

  const checkSanctions = async (params: {
    recipientId: string;
    name: string;
    address?: string;
    checkTypes?: ("OFAC" | "AMLC" | "PEP")[];
  }): Promise<SanctionsCheckResponse> => {
    setIsChecking(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error("Not authenticated");
      }

      const { data, error } = await supabase.functions.invoke("sanctions-screening", {
        body: {
          recipientId: params.recipientId,
          name: params.name,
          address: params.address,
          checkTypes: params.checkTypes || ["OFAC", "AMLC", "PEP"],
        },
      });

      if (error) {
        throw error;
      }

      const result = data as SanctionsCheckResponse;
      setLastResult(result);
      return result;
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : "Sanctions check failed";
      const failedResult: SanctionsCheckResponse = {
        success: false,
        recipientId: params.recipientId,
        name: params.name,
        results: [],
        overallStatus: "pending",
        checkedAt: new Date().toISOString(),
        error: errorMessage,
      };
      setLastResult(failedResult);
      return failedResult;
    } finally {
      setIsChecking(false);
    }
  };

  const getCachedResult = async (recipientId: string): Promise<SanctionsCheckResponse | null> => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return null;

      // Check for recent sanctions check (within last 24 hours)
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

      const { data } = await supabase
        .from("sanctions_checks")
        .select("*")
        .eq("recipient_id", recipientId)
        .eq("user_id", user.id)
        .gte("checked_at", oneDayAgo)
        .order("checked_at", { ascending: false });

      if (!data || data.length === 0) return null;

      // Aggregate results
      const results: SanctionsResult[] = data.map((check) => ({
        checkType: check.check_type,
        result: check.result as "clear" | "match" | "pending",
        matchDetails: check.match_details as SanctionsResult["matchDetails"],
      }));

      const hasMatch = results.some((r) => r.result === "match");
      const hasPending = results.some((r) => r.result === "pending");

      return {
        success: true,
        recipientId,
        name: "",
        results,
        overallStatus: hasMatch ? "match" : hasPending ? "pending" : "clear",
        checkedAt: data[0].checked_at,
      };
    } catch (error) {
      console.error("Error fetching cached sanctions result:", error);
      return null;
    }
  };

  return {
    checkSanctions,
    getCachedResult,
    isChecking,
    lastResult,
  };
};
