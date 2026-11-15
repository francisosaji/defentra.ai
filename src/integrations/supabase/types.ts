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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      abuse_reports: {
        Row: {
          admin_notes: string | null
          created_at: string
          description: string
          evidence_urls: Json
          id: string
          incident_date: string | null
          ip_address: string | null
          reporter_email: string
          reporter_name: string
          reporter_organization: string | null
          status: string
          suspected_ip: string | null
          target_affected: string
          updated_at: string
          user_agent: string | null
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          description: string
          evidence_urls?: Json
          id?: string
          incident_date?: string | null
          ip_address?: string | null
          reporter_email: string
          reporter_name: string
          reporter_organization?: string | null
          status?: string
          suspected_ip?: string | null
          target_affected: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          description?: string
          evidence_urls?: Json
          id?: string
          incident_date?: string | null
          ip_address?: string | null
          reporter_email?: string
          reporter_name?: string
          reporter_organization?: string | null
          status?: string
          suspected_ip?: string | null
          target_affected?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_invites: {
        Row: {
          accepted_at: string | null
          accepted_user_id: string | null
          created_at: string
          email: string
          id: string
          invited_by: string
          status: string
          token: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email: string
          id?: string
          invited_by: string
          status?: string
          token?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_user_id?: string | null
          created_at?: string
          email?: string
          id?: string
          invited_by?: string
          status?: string
          token?: string
        }
        Relationships: []
      }
      credit_packages: {
        Row: {
          active: boolean
          created_at: string
          credits: number
          currency: string
          description: string | null
          id: string
          name: string
          price_cents: number
          price_lookup_key: string | null
          recurring_interval: string | null
          sort_order: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          credits: number
          currency?: string
          description?: string | null
          id?: string
          name: string
          price_cents: number
          price_lookup_key?: string | null
          recurring_interval?: string | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          created_at?: string
          credits?: number
          currency?: string
          description?: string | null
          id?: string
          name?: string
          price_cents?: number
          price_lookup_key?: string | null
          recurring_interval?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount_cents: number | null
          created_at: string
          currency: string | null
          delta: number
          id: string
          notes: string | null
          package_id: string | null
          payment_provider:
            | Database["public"]["Enums"]["payment_provider"]
            | null
          payment_reference: string | null
          payment_status: Database["public"]["Enums"]["payment_status"] | null
          reason: Database["public"]["Enums"]["credit_tx_reason"]
          scan_id: string | null
          user_id: string
        }
        Insert: {
          amount_cents?: number | null
          created_at?: string
          currency?: string | null
          delta: number
          id?: string
          notes?: string | null
          package_id?: string | null
          payment_provider?:
            | Database["public"]["Enums"]["payment_provider"]
            | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          reason: Database["public"]["Enums"]["credit_tx_reason"]
          scan_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number | null
          created_at?: string
          currency?: string | null
          delta?: number
          id?: string
          notes?: string | null
          package_id?: string | null
          payment_provider?:
            | Database["public"]["Enums"]["payment_provider"]
            | null
          payment_reference?: string | null
          payment_status?: Database["public"]["Enums"]["payment_status"] | null
          reason?: Database["public"]["Enums"]["credit_tx_reason"]
          scan_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "credit_transactions_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "credit_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      findings: {
        Row: {
          affected_component: string | null
          category: string
          created_at: string
          description: string
          id: string
          mitigation_steps: Json
          recommended_tools: Json
          refs: Json
          scan_id: string
          severity: Database["public"]["Enums"]["severity"]
          title: string
          user_id: string
          engine_name: string | null
          rule_id: string | null
          cwe_id: string | null
          owasp_category: string | null
          cvss_vector: string | null
          cvss_score: number | null
          location: Json | null
          finding_status: string
          fingerprint: string | null
          source_engines: string[] | null
        }
        Insert: {
          affected_component?: string | null
          category: string
          created_at?: string
          description: string
          id?: string
          mitigation_steps?: Json
          recommended_tools?: Json
          refs?: Json
          scan_id: string
          severity: Database["public"]["Enums"]["severity"]
          title: string
          user_id: string
          engine_name?: string | null
          rule_id?: string | null
          cwe_id?: string | null
          owasp_category?: string | null
          cvss_vector?: string | null
          cvss_score?: number | null
          location?: Json | null
          finding_status?: string
          fingerprint?: string | null
          source_engines?: string[] | null
        }
        Update: {
          affected_component?: string | null
          category?: string
          created_at?: string
          description?: string
          id?: string
          mitigation_steps?: Json
          recommended_tools?: Json
          refs?: Json
          scan_id?: string
          severity?: Database["public"]["Enums"]["severity"]
          title?: string
          user_id?: string
          engine_name?: string | null
          rule_id?: string | null
          cwe_id?: string | null
          owasp_category?: string | null
          cvss_vector?: string | null
          cvss_score?: number | null
          location?: Json | null
          finding_status?: string
          fingerprint?: string | null
          source_engines?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "findings_scan_id_fkey"
            columns: ["scan_id"]
            isOneToOne: false
            referencedRelation: "scans"
            referencedColumns: ["id"]
          },
        ]
      }
      login_events: {
        Row: {
          created_at: string
          email: string | null
          id: string
          ip_address: string | null
          provider: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          provider?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          ip_address?: string | null
          provider?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          company: string | null
          created_at: string
          display_name: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          company?: string | null
          created_at?: string
          display_name?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          company?: string | null
          created_at?: string
          display_name?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      scans: {
        Row: {
          completed_at: string | null
          compliance_framework: string | null
          created_at: string
          depth: Database["public"]["Enums"]["scan_depth"]
          error_message: string | null
          id: string
          ip_address: string | null
          notes: string | null
          risk_score: number | null
          status: Database["public"]["Enums"]["scan_status"]
          summary: string | null
          target: string
          target_type: Database["public"]["Enums"]["target_type"]
          user_agent: string | null
          user_id: string
          stop_requested_at: string | null
          attestation_id: string | null
          timeout_at: string | null
          worker_lock: string | null
        }
        Insert: {
          completed_at?: string | null
          compliance_framework?: string | null
          created_at?: string
          depth?: Database["public"]["Enums"]["scan_depth"]
          error_message?: string | null
          id?: string
          ip_address?: string | null
          notes?: string | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["scan_status"]
          summary?: string | null
          target: string
          target_type: Database["public"]["Enums"]["target_type"]
          user_agent?: string | null
          user_id: string
          stop_requested_at?: string | null
          attestation_id?: string | null
          timeout_at?: string | null
          worker_lock?: string | null
        }
        Update: {
          completed_at?: string | null
          compliance_framework?: string | null
          created_at?: string
          depth?: Database["public"]["Enums"]["scan_depth"]
          error_message?: string | null
          id?: string
          ip_address?: string | null
          notes?: string | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["scan_status"]
          summary?: string | null
          target?: string
          target_type?: Database["public"]["Enums"]["target_type"]
          user_agent?: string | null
          user_id?: string
          stop_requested_at?: string | null
          attestation_id?: string | null
          timeout_at?: string | null
          worker_lock?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: { key: string; value: Json; updated_at: string; updated_by: string | null }
        Insert: { key: string; value: Json; updated_at?: string; updated_by?: string | null }
        Update: { key?: string; value?: Json; updated_at?: string; updated_by?: string | null }
        Relationships: []
      }
      scan_attestations: {
        Row: { id: string; user_id: string; scan_id: string | null; kind: string; target: string; statement: string; created_at: string }
        Insert: { id?: string; user_id: string; scan_id?: string | null; kind: string; target: string; statement: string; created_at?: string }
        Update: { id?: string; user_id?: string; scan_id?: string | null; kind?: string; target?: string; statement?: string; created_at?: string }
        Relationships: []
      }
      pentest_audit_log: {
        Row: { id: string; user_id: string; scan_id: string | null; target: string; target_type: string; attestation_id: string | null; event: string; findings_count: number | null; meta: Json; created_at: string }
        Insert: { id?: string; user_id: string; scan_id?: string | null; target: string; target_type: string; attestation_id?: string | null; event: string; findings_count?: number | null; meta?: Json; created_at?: string }
        Update: { id?: string; user_id?: string; scan_id?: string | null; target?: string; target_type?: string; attestation_id?: string | null; event?: string; findings_count?: number | null; meta?: Json; created_at?: string }
        Relationships: []
      }
      sast_workspaces: {
        Row: { id: string; scan_id: string | null; user_id: string; disk_path: string; source_kind: string; delete_after: string; deleted_at: string | null; created_at: string }
        Insert: { id?: string; scan_id?: string | null; user_id: string; disk_path: string; source_kind: string; delete_after: string; deleted_at?: string | null; created_at?: string }
        Update: { id?: string; scan_id?: string | null; user_id?: string; disk_path?: string; source_kind?: string; delete_after?: string; deleted_at?: string | null; created_at?: string }
        Relationships: []
      }
      github_connections: {
        Row: { id: string; user_id: string; token_ciphertext: string; token_nonce: string; github_login: string | null; created_at: string; updated_at: string }
        Insert: { id?: string; user_id: string; token_ciphertext: string; token_nonce: string; github_login?: string | null; created_at?: string; updated_at?: string }
        Update: { id?: string; user_id?: string; token_ciphertext?: string; token_nonce?: string; github_login?: string | null; created_at?: string; updated_at?: string }
        Relationships: []
      }
      verification_attempts: {
        Row: { id: string; user_id: string | null; target: string; success: boolean; created_at: string }
        Insert: { id?: string; user_id?: string | null; target: string; success: boolean; created_at?: string }
        Update: { id?: string; user_id?: string | null; target?: string; success?: boolean; created_at?: string }
        Relationships: []
      }
      platform_alerts: {
        Row: { id: string; kind: string; body: string; meta: Json; created_at: string; read_at: string | null }
        Insert: { id?: string; kind: string; body: string; meta?: Json; created_at?: string; read_at?: string | null }
        Update: { id?: string; kind?: string; body?: string; meta?: Json; created_at?: string; read_at?: string | null }
        Relationships: []
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean | null
          created_at: string
          credits_per_period: number | null
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          price_id: string
          product_id: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          credits_per_period?: number | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          price_id: string
          product_id: string
          status?: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean | null
          created_at?: string
          credits_per_period?: number | null
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          price_id?: string
          product_id?: string
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      support_tickets: {
        Row: {
          admin_notes: string | null
          created_at: string
          email: string
          id: string
          message: string
          name: string
          page_url: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          subject: string | null
          transcript: Json
          updated_at: string
          user_id: string | null
        }
        Insert: {
          admin_notes?: string | null
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          page_url?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          subject?: string | null
          transcript?: Json
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          page_url?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          subject?: string | null
          transcript?: Json
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      target_verifications: {
        Row: {
          created_at: string
          id: string
          last_checked_at: string | null
          last_error: string | null
          method: string | null
          target: string
          target_type: string
          token: string
          user_id: string
          verified_at: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          method?: string | null
          target: string
          target_type: string
          token?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          last_checked_at?: string | null
          last_error?: string | null
          method?: string | null
          target?: string
          target_type?: string
          token?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      user_credits: {
        Row: {
          balance: number
          updated_at: string
          user_id: string
        }
        Insert: {
          balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          balance?: number
          updated_at?: string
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
          role?: Database["public"]["Enums"]["app_role"]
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_adjust_credits: {
        Args: { _delta: number; _reason?: string; _target_user: string }
        Returns: number
      }
      has_active_subscription: {
        Args: { _env?: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      scan_cost: {
        Args: {
          _depth: Database["public"]["Enums"]["scan_depth"]
          _target_type: Database["public"]["Enums"]["target_type"]
        }
        Returns: number
      }
    }
    Enums: {
      app_role: "admin" | "user"
      credit_tx_reason:
        | "purchase"
        | "scan_deduction"
        | "refund"
        | "grant"
        | "adjustment"
        | "subscription_renewal"
        | "chargeback"
      payment_provider: "stripe" | "paypal" | "venmo" | "manual"
      payment_status: "pending" | "succeeded" | "failed" | "refunded"
      scan_depth: "quick" | "standard" | "deep"
      scan_status: "pending" | "running" | "completed" | "failed" | "stopped"
      severity: "critical" | "high" | "medium" | "low" | "info"
      support_ticket_status: "open" | "in_progress" | "resolved" | "closed"
      target_type: "ip" | "domain" | "webapp" | "network" | "email" | "sast" | "dast"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["admin", "user"],
      credit_tx_reason: [
        "purchase",
        "scan_deduction",
        "refund",
        "grant",
        "adjustment",
        "subscription_renewal",
        "chargeback",
      ],
      payment_provider: ["stripe", "paypal", "venmo", "manual"],
      payment_status: ["pending", "succeeded", "failed", "refunded"],
      scan_depth: ["quick", "standard", "deep"],
      scan_status: ["pending", "running", "completed", "failed", "stopped"],
      severity: ["critical", "high", "medium", "low", "info"],
      support_ticket_status: ["open", "in_progress", "resolved", "closed"],
      target_type: ["ip", "domain", "webapp", "network", "email", "sast", "dast"],
    },
  },
} as const
