
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "monthly_ai_budget_sgd": number | null,"sgd_per_usd": number,"stale_stock_days": number,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "monthly_ai_budget_sgd"?: number | null,"sgd_per_usd"?: number,"stale_stock_days"?: number,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "monthly_ai_budget_sgd"?: number | null,"sgd_per_usd"?: number,"stale_stock_days"?: number,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"audit_log": {
                  Row: {
                    "action": string | null,"actor_id": string | null,"actor_name": string | null,"actor_role": Database["public"]['Enums']["app_role"] | null,"created_at": string,"effective": string | null,"feature": string | null,"id": number,"object": string | null,"original": string | null,"reason": string | null,"view": string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "action"?: string | null,"actor_id"?: string | null,"actor_name"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"created_at"?: string,"effective"?: string | null,"feature"?: string | null,"id"?: never,"object"?: string | null,"original"?: string | null,"reason"?: string | null,"view"?: string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "action"?: string | null,"actor_id"?: string | null,"actor_name"?: string | null,"actor_role"?: Database["public"]['Enums']["app_role"] | null,"created_at"?: string,"effective"?: string | null,"feature"?: string | null,"id"?: never,"object"?: string | null,"original"?: string | null,"reason"?: string | null,"view"?: string | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"customers": {
                  Row: {
                    "code": string,"contact_email": string | null,"created_at": string,"id": string,"importance": number,"name": string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"contact_email"?: string | null,"created_at"?: string,"id"?: string,"importance"?: number,"name"?: string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "code"?: string,"contact_email"?: string | null,"created_at"?: string,"id"?: string,"importance"?: number,"name"?: string | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"notification_reads": {
                  Row: {
                    "notification_id": number,"read_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "notification_id": number,"read_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "notification_id"?: number,"read_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_reads_notification_id_fkey"
      columns: ["notification_id"]
isOneToOne: false
      referencedRelation: "notifications"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notification_reads_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": number,"issue": string | null,"object": string | null,"recipient_id": string | null,"recipient_role": Database["public"]['Enums']["app_role"] | null,"sender_id": string | null,"source": string | null,"view": string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"issue"?: string | null,"object"?: string | null,"recipient_id"?: string | null,"recipient_role"?: Database["public"]['Enums']["app_role"] | null,"sender_id"?: string | null,"source"?: string | null,"view"?: string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"issue"?: string | null,"object"?: string | null,"recipient_id"?: string | null,"recipient_role"?: Database["public"]['Enums']["app_role"] | null,"sender_id"?: string | null,"source"?: string | null,"view"?: string | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"order_lines": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"line_no": number,"order_id": string,"quantity": number,"sku": string,"unit": string | null,"unit_price": number | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"line_no": number,"order_id": string,"quantity": number,"sku": string,"unit"?: string | null,"unit_price"?: number | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"line_no"?: number,"order_id"?: string,"quantity"?: number,"sku"?: string,"unit"?: string | null,"unit_price"?: number | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_lines_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "consignee": string | null,"created_at": string,"currency": string | null,"customer_id": string | null,"destination": string | null,"due_date": string | null,"id": string,"late_penalty": boolean,"order_ref": string,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "consignee"?: string | null,"created_at"?: string,"currency"?: string | null,"customer_id"?: string | null,"destination"?: string | null,"due_date"?: string | null,"id"?: string,"late_penalty"?: boolean,"order_ref": string,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "consignee"?: string | null,"created_at"?: string,"currency"?: string | null,"customer_id"?: string | null,"destination"?: string | null,"due_date"?: string | null,"id"?: string,"late_penalty"?: boolean,"order_ref"?: string,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"sku": string,"unit": string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"sku": string,"unit"?: string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"sku"?: string,"unit"?: string | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"disabled": boolean,"display_name": string,"id": string,"lang": string,"notify_activity": boolean,"notify_planning": boolean,"role": Database["public"]['Enums']["app_role"],"text_size": string,"theme": string,"weekly_email": boolean,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"disabled"?: boolean,"display_name": string,"id": string,"lang"?: string,"notify_activity"?: boolean,"notify_planning"?: boolean,"role": Database["public"]['Enums']["app_role"],"text_size"?: string,"theme"?: string,"weekly_email"?: boolean,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "created_at"?: string,"disabled"?: boolean,"display_name"?: string,"id"?: string,"lang"?: string,"notify_activity"?: boolean,"notify_planning"?: boolean,"role"?: Database["public"]['Enums']["app_role"],"text_size"?: string,"theme"?: string,"weekly_email"?: boolean,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"sites": {
                  Row: {
                    "code": string,"country": string | null,"created_at": string,"id": string,"name": string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"country"?: string | null,"created_at"?: string,"id"?: string,"name"?: string | null,"workspace": Database["public"]['Enums']["workspace_kind"]
                  }
                  Update: {
                    "code"?: string,"country"?: string | null,"created_at"?: string,"id"?: string,"name"?: string | null,"workspace"?: Database["public"]['Enums']["workspace_kind"]
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "import_master_data":
{ Args: { "kind": string,"rows": Json }; Returns: Json
                           },
"log_action":
{ Args: { "action": string,"effective"?: string,"feature": string,"object": string,"original"?: string,"reason"?: string,"view": string }; Returns: number
                           },
"mark_all_notifications_read":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"reset_demo_workspace":
{ Args: Record<PropertyKey, never>; Returns: undefined
                           },
"unread_notification_count":
{ Args: Record<PropertyKey, never>; Returns: number
                           }
          }
          Enums: {
            "app_role": "shipping_staff"|"shipping_head"|"planner"|"planning_supervisor"|"warehouse"|"admin","workspace_kind": "live"|"demo"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["shipping_staff", "shipping_head", "planner", "planning_supervisor", "warehouse", "admin"],"workspace_kind": ["live", "demo"]
          }
        }
} as const
