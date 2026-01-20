export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          details: Json | null
          id: string
          ip_address: string | null
          target_record_id: string | null
          target_table: string | null
          target_user_id: string | null
        }
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_record_id?: string | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          details?: Json | null
          id?: string
          ip_address?: string | null
          target_record_id?: string | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      aeurc_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          id: string
          tx_hash: string | null
          type: string
          user_id: string
          wallet_address: string
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          id?: string
          tx_hash?: string | null
          type: string
          user_id: string
          wallet_address: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          id?: string
          tx_hash?: string | null
          type?: string
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      ausdc_transactions: {
        Row: {
          amount: number
          balance_after: number
          created_at: string
          id: string
          tx_hash: string | null
          type: string
          user_id: string
          wallet_address: string
        }
        Insert: {
          amount: number
          balance_after: number
          created_at?: string
          id?: string
          tx_hash?: string | null
          type: string
          user_id: string
          wallet_address: string
        }
        Update: {
          amount?: number
          balance_after?: number
          created_at?: string
          id?: string
          tx_hash?: string | null
          type?: string
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      bill_payments: {
        Row: {
          account_number: string
          amount: number
          created_at: string
          currency: string
          id: string
          merchant: string
          reference_number: string
          source_amount: number
          source_token: string
          status: string
          user_id: string
        }
        Insert: {
          account_number: string
          amount: number
          created_at?: string
          currency?: string
          id?: string
          merchant: string
          reference_number: string
          source_amount: number
          source_token: string
          status?: string
          user_id: string
        }
        Update: {
          account_number?: string
          amount?: number
          created_at?: string
          currency?: string
          id?: string
          merchant?: string
          reference_number?: string
          source_amount?: number
          source_token?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      carousel_ads: {
        Row: {
          created_at: string
          created_by: string | null
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          link_url: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          link_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          link_url?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      circle_settlements: {
        Row: {
          amount: number
          circle_wallet: string
          completed_at: string | null
          created_at: string
          id: string
          settled_transaction_ids: string[]
          status: string
          token: string
          tx_hash: string | null
          user_id: string
        }
        Insert: {
          amount: number
          circle_wallet: string
          completed_at?: string | null
          created_at?: string
          id?: string
          settled_transaction_ids?: string[]
          status?: string
          token: string
          tx_hash?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          circle_wallet?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          settled_transaction_ids?: string[]
          status?: string
          token?: string
          tx_hash?: string | null
          user_id?: string
        }
        Relationships: []
      }
      compliance_reports: {
        Row: {
          amount_php: number
          country: Database["public"]["Enums"]["remittance_country"] | null
          created_at: string
          filed_at: string | null
          id: string
          reason: string
          report_data: Json
          report_type: Database["public"]["Enums"]["compliance_report_type"]
          status: string
          transaction_id: string | null
          user_id: string
        }
        Insert: {
          amount_php: number
          country?: Database["public"]["Enums"]["remittance_country"] | null
          created_at?: string
          filed_at?: string | null
          id?: string
          reason: string
          report_data: Json
          report_type: Database["public"]["Enums"]["compliance_report_type"]
          status?: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          amount_php?: number
          country?: Database["public"]["Enums"]["remittance_country"] | null
          created_at?: string
          filed_at?: string | null
          id?: string
          reason?: string
          report_data?: Json
          report_type?: Database["public"]["Enums"]["compliance_report_type"]
          status?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "compliance_reports_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "remittance_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      disbursement_tracking: {
        Row: {
          bank_reference: string | null
          created_at: string
          id: string
          rail: string
          status: string
          status_message: string | null
          transaction_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          bank_reference?: string | null
          created_at?: string
          id?: string
          rail: string
          status?: string
          status_message?: string | null
          transaction_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bank_reference?: string | null
          created_at?: string
          id?: string
          rail?: string
          status?: string
          status_message?: string | null
          transaction_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "disbursement_tracking_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "remittance_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      kyc_documents: {
        Row: {
          created_at: string
          document_type: string
          file_name: string
          file_path: string
          id: string
          recipient_id: string
          updated_at: string
          user_id: string
          verified: boolean | null
        }
        Insert: {
          created_at?: string
          document_type: string
          file_name: string
          file_path: string
          id?: string
          recipient_id: string
          updated_at?: string
          user_id: string
          verified?: boolean | null
        }
        Update: {
          created_at?: string
          document_type?: string
          file_name?: string
          file_path?: string
          id?: string
          recipient_id?: string
          updated_at?: string
          user_id?: string
          verified?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "kyc_documents_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      mexico_transaction_limits: {
        Row: {
          created_at: string
          daily_total_mxn: number
          date: string
          id: string
          month_year: string
          monthly_total_mxn: number
          recipient_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          daily_total_mxn?: number
          date?: string
          id?: string
          month_year?: string
          monthly_total_mxn?: number
          recipient_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_total_mxn?: number
          date?: string
          id?: string
          month_year?: string
          monthly_total_mxn?: number
          recipient_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          first_name: string | null
          full_name: string | null
          id: string
          last_name: string | null
          middle_name: string | null
          phone_number: string | null
          terms_accepted_at: string | null
          timezone_preference: string
          updated_at: string
          wallet_address: string | null
        }
        Insert: {
          created_at?: string
          email: string
          first_name?: string | null
          full_name?: string | null
          id: string
          last_name?: string | null
          middle_name?: string | null
          phone_number?: string | null
          terms_accepted_at?: string | null
          timezone_preference?: string
          updated_at?: string
          wallet_address?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          first_name?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          phone_number?: string | null
          terms_accepted_at?: string | null
          timezone_preference?: string
          updated_at?: string
          wallet_address?: string | null
        }
        Relationships: []
      }
      recipient_kyc: {
        Row: {
          created_at: string
          curp_verified: boolean | null
          employer: string | null
          gov_id_number: string | null
          gov_id_type: string | null
          gov_id_verified: boolean | null
          id: string
          job_title: string | null
          liveness_check_passed: boolean | null
          mexico_level: Database["public"]["Enums"]["mexico_kyc_level"] | null
          monthly_limit_php: number
          proof_of_address: string | null
          recipient_id: string
          rfc: string | null
          source_of_wealth: string | null
          sow_verified: boolean | null
          state_of_birth: string | null
          tier: Database["public"]["Enums"]["kyc_tier"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          curp_verified?: boolean | null
          employer?: string | null
          gov_id_number?: string | null
          gov_id_type?: string | null
          gov_id_verified?: boolean | null
          id?: string
          job_title?: string | null
          liveness_check_passed?: boolean | null
          mexico_level?: Database["public"]["Enums"]["mexico_kyc_level"] | null
          monthly_limit_php?: number
          proof_of_address?: string | null
          recipient_id: string
          rfc?: string | null
          source_of_wealth?: string | null
          sow_verified?: boolean | null
          state_of_birth?: string | null
          tier?: Database["public"]["Enums"]["kyc_tier"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          curp_verified?: boolean | null
          employer?: string | null
          gov_id_number?: string | null
          gov_id_type?: string | null
          gov_id_verified?: boolean | null
          id?: string
          job_title?: string | null
          liveness_check_passed?: boolean | null
          mexico_level?: Database["public"]["Enums"]["mexico_kyc_level"] | null
          monthly_limit_php?: number
          proof_of_address?: string | null
          recipient_id?: string
          rfc?: string | null
          source_of_wealth?: string | null
          sow_verified?: boolean | null
          state_of_birth?: string | null
          tier?: Database["public"]["Enums"]["kyc_tier"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipient_kyc_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: true
            referencedRelation: "recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      recipients: {
        Row: {
          address: string
          clabe: string | null
          country: Database["public"]["Enums"]["remittance_country"] | null
          created_at: string
          currency: string
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          middle_name: string | null
          name: string
          payment_method: string
          phone_number: string
          updated_at: string
          user_id: string
        }
        Insert: {
          address: string
          clabe?: string | null
          country?: Database["public"]["Enums"]["remittance_country"] | null
          created_at?: string
          currency: string
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          name: string
          payment_method: string
          phone_number: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string
          clabe?: string | null
          country?: Database["public"]["Enums"]["remittance_country"] | null
          created_at?: string
          currency?: string
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          middle_name?: string | null
          name?: string
          payment_method?: string
          phone_number?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recipients_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      remittance_transactions: {
        Row: {
          amount_local_currency: number | null
          amount_php: number
          amount_usdc: number
          completed_at: string | null
          created_at: string
          destination_country:
            | Database["public"]["Enums"]["remittance_country"]
            | null
          disbursement_method: string | null
          disbursement_reference: string | null
          fee_usdc: number | null
          fx_rate: number
          id: string
          local_currency: string | null
          recipient_id: string
          status: Database["public"]["Enums"]["remittance_status"]
          travel_rule_packet: Json | null
          tx_hash: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          amount_local_currency?: number | null
          amount_php: number
          amount_usdc: number
          completed_at?: string | null
          created_at?: string
          destination_country?:
            | Database["public"]["Enums"]["remittance_country"]
            | null
          disbursement_method?: string | null
          disbursement_reference?: string | null
          fee_usdc?: number | null
          fx_rate: number
          id?: string
          local_currency?: string | null
          recipient_id: string
          status?: Database["public"]["Enums"]["remittance_status"]
          travel_rule_packet?: Json | null
          tx_hash?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_local_currency?: number | null
          amount_php?: number
          amount_usdc?: number
          completed_at?: string | null
          created_at?: string
          destination_country?:
            | Database["public"]["Enums"]["remittance_country"]
            | null
          disbursement_method?: string | null
          disbursement_reference?: string | null
          fee_usdc?: number | null
          fx_rate?: number
          id?: string
          local_currency?: string | null
          recipient_id?: string
          status?: Database["public"]["Enums"]["remittance_status"]
          travel_rule_packet?: Json | null
          tx_hash?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remittance_transactions_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      sanctions_checks: {
        Row: {
          check_type: string
          checked_at: string
          id: string
          match_details: Json | null
          recipient_id: string
          result: string
          user_id: string
        }
        Insert: {
          check_type: string
          checked_at?: string
          id?: string
          match_details?: Json | null
          recipient_id: string
          result: string
          user_id: string
        }
        Update: {
          check_type?: string
          checked_at?: string
          id?: string
          match_details?: Json | null
          recipient_id?: string
          result?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sanctions_checks_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_deposits: {
        Row: {
          created_at: string
          exchange_rate: number
          id: string
          susds_shares: number
          usdc_amount: number
          user_id: string
          wallet_address: string
        }
        Insert: {
          created_at?: string
          exchange_rate: number
          id?: string
          susds_shares: number
          usdc_amount: number
          user_id: string
          wallet_address: string
        }
        Update: {
          created_at?: string
          exchange_rate?: number
          id?: string
          susds_shares?: number
          usdc_amount?: number
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      settlement_queue: {
        Row: {
          id: string
          threshold_amount: number
          token: string
          unsettled_amount: number
          updated_at: string
          user_id: string
        }
        Insert: {
          id?: string
          threshold_amount?: number
          token: string
          unsettled_amount?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          id?: string
          threshold_amount?: number
          token?: string
          unsettled_amount?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      slipstream_positions: {
        Row: {
          amount0_deposited: number
          amount1_deposited: number
          closed_at: string | null
          created_at: string | null
          id: string
          liquidity: string
          pool_address: string
          position_nft_id: number
          tick_lower: number
          tick_upper: number
          token0: string
          token1: string
          tx_hash: string | null
          user_id: string
          wallet_address: string
        }
        Insert: {
          amount0_deposited: number
          amount1_deposited: number
          closed_at?: string | null
          created_at?: string | null
          id?: string
          liquidity: string
          pool_address: string
          position_nft_id: number
          tick_lower: number
          tick_upper: number
          token0: string
          token1: string
          tx_hash?: string | null
          user_id: string
          wallet_address: string
        }
        Update: {
          amount0_deposited?: number
          amount1_deposited?: number
          closed_at?: string | null
          created_at?: string | null
          id?: string
          liquidity?: string
          pool_address?: string
          position_nft_id?: number
          tick_lower?: number
          tick_upper?: number
          token0?: string
          token1?: string
          tx_hash?: string | null
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      slipstream_rewards: {
        Row: {
          aero_rewards: number
          claimed_at: string | null
          fees_token0: number
          fees_token1: number
          id: string
          position_id: string | null
          tx_hash: string | null
          user_id: string
          wallet_address: string
        }
        Insert: {
          aero_rewards?: number
          claimed_at?: string | null
          fees_token0?: number
          fees_token1?: number
          id?: string
          position_id?: string | null
          tx_hash?: string | null
          user_id: string
          wallet_address: string
        }
        Update: {
          aero_rewards?: number
          claimed_at?: string | null
          fees_token0?: number
          fees_token1?: number
          id?: string
          position_id?: string | null
          tx_hash?: string | null
          user_id?: string
          wallet_address?: string
        }
        Relationships: [
          {
            foreignKeyName: "slipstream_rewards_position_id_fkey"
            columns: ["position_id"]
            isOneToOne: false
            referencedRelation: "slipstream_positions"
            referencedColumns: ["id"]
          },
        ]
      }
      terms_version_history: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notification_failed_count: number | null
          notification_sent_at: string | null
          notification_sent_count: number | null
          summary: string | null
          updated_at: string
          version: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notification_failed_count?: number | null
          notification_sent_at?: string | null
          notification_sent_count?: number | null
          summary?: string | null
          updated_at: string
          version: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notification_failed_count?: number | null
          notification_sent_at?: string | null
          notification_sent_count?: number | null
          summary?: string | null
          updated_at?: string
          version?: string
        }
        Relationships: []
      }
      token_swaps: {
        Row: {
          amount_in: number
          amount_out: number
          created_at: string
          exchange_rate: number
          from_token: string
          id: string
          slippage: number
          to_token: string
          tx_hash: string | null
          user_id: string
          wallet_address: string
        }
        Insert: {
          amount_in: number
          amount_out: number
          created_at?: string
          exchange_rate: number
          from_token: string
          id?: string
          slippage?: number
          to_token: string
          tx_hash?: string | null
          user_id: string
          wallet_address: string
        }
        Update: {
          amount_in?: number
          amount_out?: number
          created_at?: string
          exchange_rate?: number
          from_token?: string
          id?: string
          slippage?: number
          to_token?: string
          tx_hash?: string | null
          user_id?: string
          wallet_address?: string
        }
        Relationships: []
      }
      token_transfers: {
        Row: {
          amount: number
          created_at: string
          direction: string
          id: string
          recipient_address: string | null
          sender_address: string | null
          status: string
          token: string
          tx_hash: string | null
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          direction: string
          id?: string
          recipient_address?: string | null
          sender_address?: string | null
          status?: string
          token: string
          tx_hash?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          direction?: string
          id?: string
          recipient_address?: string | null
          sender_address?: string | null
          status?: string
          token?: string
          tx_hash?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_transaction_limits: {
        Row: {
          created_at: string
          daily_total_php: number
          date: string
          id: string
          month_year: string
          monthly_total_php: number
          recipient_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          daily_total_php?: number
          date?: string
          id?: string
          month_year?: string
          monthly_total_php?: number
          recipient_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_total_php?: number
          date?: string
          id?: string
          month_year?: string
          monthly_total_php?: number
          recipient_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_transaction_limits_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "recipients"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      get_tier_monthly_limit: {
        Args: { tier: Database["public"]["Enums"]["kyc_tier"] }
        Returns: number
      }
      get_total_aeurc_interest_for_wallet: {
        Args: { p_wallet_address: string }
        Returns: number
      }
      get_total_ausdc_interest: { Args: never; Returns: number }
      get_total_ausdc_interest_for_wallet: {
        Args: { p_wallet_address: string }
        Returns: number
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      requires_ctr_report: { Args: { amount_php: number }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      compliance_report_type: "ctr" | "str"
      kyc_tier: "tier_1" | "tier_2" | "tier_3"
      mexico_kyc_level: "level_1" | "level_2" | "level_3"
      remittance_country: "PH" | "MX" | "IN"
      remittance_status:
        | "pending"
        | "kyc_required"
        | "ctr_report"
        | "str_flagged"
        | "processing"
        | "completed"
        | "failed"
        | "cancelled"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      compliance_report_type: ["ctr", "str"],
      kyc_tier: ["tier_1", "tier_2", "tier_3"],
      mexico_kyc_level: ["level_1", "level_2", "level_3"],
      remittance_country: ["PH", "MX", "IN"],
      remittance_status: [
        "pending",
        "kyc_required",
        "ctr_report",
        "str_flagged",
        "processing",
        "completed",
        "failed",
        "cancelled",
      ],
    },
  },
} as const
