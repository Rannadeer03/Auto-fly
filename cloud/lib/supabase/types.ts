// Auto-generated via the Supabase MCP `generate_typescript_types` tool
// against the dronai (daxspkoknuludtctxcll) project schema — regenerate
// with the same tool after any migration, don't hand-edit table shapes.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      drone_commands: {
        Row: {
          drone_id: string
          id: string
          issued_at: string
          issued_by: string
          params: Json
          result_message: string | null
          status: Database["public"]["Enums"]["command_status"]
          type: Database["public"]["Enums"]["command_type"]
        }
        Insert: {
          drone_id: string
          id?: string
          issued_at?: string
          issued_by: string
          params?: Json
          result_message?: string | null
          status?: Database["public"]["Enums"]["command_status"]
          type: Database["public"]["Enums"]["command_type"]
        }
        Update: {
          drone_id?: string
          id?: string
          issued_at?: string
          issued_by?: string
          params?: Json
          result_message?: string | null
          status?: Database["public"]["Enums"]["command_status"]
          type?: Database["public"]["Enums"]["command_type"]
        }
        Relationships: [
          {
            foreignKeyName: "drone_commands_drone_id_fkey"
            columns: ["drone_id"]
            isOneToOne: false
            referencedRelation: "drones"
            referencedColumns: ["id"]
          },
        ]
      }
      drone_registry: {
        Row: {
          claimed: boolean
          claimed_by_org_id: string | null
          drone_code: string
          model: string
          product: Database["public"]["Enums"]["drone_product"]
          verification_code_hash: string
        }
        Insert: {
          claimed?: boolean
          claimed_by_org_id?: string | null
          drone_code: string
          model: string
          product: Database["public"]["Enums"]["drone_product"]
          verification_code_hash: string
        }
        Update: {
          claimed?: boolean
          claimed_by_org_id?: string | null
          drone_code?: string
          model?: string
          product?: Database["public"]["Enums"]["drone_product"]
          verification_code_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "drone_registry_claimed_by_org_id_fkey"
            columns: ["claimed_by_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      drones: {
        Row: {
          battery_percent: number | null
          camera_healthy: boolean | null
          drone_code: string
          firmware_version: string | null
          gps_fix: number | null
          id: string
          lan_url: string | null
          last_seen: string | null
          linked_at: string
          mission_status: Database["public"]["Enums"]["mission_status"] | null
          model: string
          organization_id: string
          product: Database["public"]["Enums"]["drone_product"]
          signal_strength: number | null
          storage_percent_used: number | null
          temperature_c: number | null
        }
        Insert: {
          battery_percent?: number | null
          camera_healthy?: boolean | null
          drone_code: string
          firmware_version?: string | null
          gps_fix?: number | null
          id?: string
          lan_url?: string | null
          last_seen?: string | null
          linked_at?: string
          mission_status?: Database["public"]["Enums"]["mission_status"] | null
          model: string
          organization_id: string
          product: Database["public"]["Enums"]["drone_product"]
          signal_strength?: number | null
          storage_percent_used?: number | null
          temperature_c?: number | null
        }
        Update: {
          battery_percent?: number | null
          camera_healthy?: boolean | null
          drone_code?: string
          firmware_version?: string | null
          gps_fix?: number | null
          id?: string
          lan_url?: string | null
          last_seen?: string | null
          linked_at?: string
          mission_status?: Database["public"]["Enums"]["mission_status"] | null
          model?: string
          organization_id?: string
          product?: Database["public"]["Enums"]["drone_product"]
          signal_strength?: number | null
          storage_percent_used?: number | null
          temperature_c?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "drones_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      farms: {
        Row: {
          created_at: string
          id: string
          location_lat: number | null
          location_lng: number | null
          name: string
          organization_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          name: string
          organization_id: string
        }
        Update: {
          created_at?: string
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          name?: string
          organization_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farms_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      feed_missions: {
        Row: {
          created_at: string
          created_by: string
          drone_id: string | null
          estimated_battery_percent: number
          estimated_distance_m: number
          estimated_duration_s: number
          fish_farm_id: string
          id: string
          pond_ids: string[]
          route_pond_ids: string[]
          status: Database["public"]["Enums"]["feed_mission_status"]
          total_feed_kg: number
        }
        Insert: {
          created_at?: string
          created_by: string
          drone_id?: string | null
          estimated_battery_percent: number
          estimated_distance_m: number
          estimated_duration_s: number
          fish_farm_id: string
          id?: string
          pond_ids: string[]
          route_pond_ids: string[]
          status?: Database["public"]["Enums"]["feed_mission_status"]
          total_feed_kg: number
        }
        Update: {
          created_at?: string
          created_by?: string
          drone_id?: string | null
          estimated_battery_percent?: number
          estimated_distance_m?: number
          estimated_duration_s?: number
          fish_farm_id?: string
          id?: string
          pond_ids?: string[]
          route_pond_ids?: string[]
          status?: Database["public"]["Enums"]["feed_mission_status"]
          total_feed_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "feed_missions_fish_farm_id_fkey"
            columns: ["fish_farm_id"]
            isOneToOne: false
            referencedRelation: "fish_farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feed_missions_drone_id_fkey"
            columns: ["drone_id"]
            isOneToOne: false
            referencedRelation: "drones"
            referencedColumns: ["id"]
          },
        ]
      }
      fields: {
        Row: {
          altitude_m: number
          area_m2: number
          camera_settings: Json | null
          created_at: string
          crop_type: string
          farm_id: string
          growth_stage: Database["public"]["Enums"]["growth_stage"]
          harvest_date: string | null
          id: string
          name: string
          planting_date: string | null
          polygon: Json
          preferred_flight_height_m: number
          preferred_speed_ms: number
          spray_settings: Json | null
        }
        Insert: {
          altitude_m?: number
          area_m2: number
          camera_settings?: Json | null
          created_at?: string
          crop_type?: string
          farm_id: string
          growth_stage?: Database["public"]["Enums"]["growth_stage"]
          harvest_date?: string | null
          id?: string
          name: string
          planting_date?: string | null
          polygon: Json
          preferred_flight_height_m?: number
          preferred_speed_ms?: number
          spray_settings?: Json | null
        }
        Update: {
          altitude_m?: number
          area_m2?: number
          camera_settings?: Json | null
          created_at?: string
          crop_type?: string
          farm_id?: string
          growth_stage?: Database["public"]["Enums"]["growth_stage"]
          harvest_date?: string | null
          id?: string
          name?: string
          planting_date?: string | null
          polygon?: Json
          preferred_flight_height_m?: number
          preferred_speed_ms?: number
          spray_settings?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "fields_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      fish_farms: {
        Row: {
          created_at: string
          id: string
          location_lat: number | null
          location_lng: number | null
          name: string
          organization_id: string
          planned_pond_count: number
          preferred_feed: string
          total_area_m2: number
        }
        Insert: {
          created_at?: string
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          name: string
          organization_id: string
          planned_pond_count?: number
          preferred_feed?: string
          total_area_m2?: number
        }
        Update: {
          created_at?: string
          id?: string
          location_lat?: number | null
          location_lng?: number | null
          name?: string
          organization_id?: string
          planned_pond_count?: number
          preferred_feed?: string
          total_area_m2?: number
        }
        Relationships: [
          {
            foreignKeyName: "fish_farms_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          drone_id: string | null
          id: string
          message: string
          organization_id: string
          read: boolean
          severity: Database["public"]["Enums"]["notification_severity"]
        }
        Insert: {
          created_at?: string
          drone_id?: string | null
          id?: string
          message: string
          organization_id: string
          read?: boolean
          severity: Database["public"]["Enums"]["notification_severity"]
        }
        Update: {
          created_at?: string
          drone_id?: string | null
          id?: string
          message?: string
          organization_id?: string
          read?: boolean
          severity?: Database["public"]["Enums"]["notification_severity"]
        }
        Relationships: [
          {
            foreignKeyName: "notifications_drone_id_fkey"
            columns: ["drone_id"]
            isOneToOne: false
            referencedRelation: "drones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          joined_at: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Insert: {
          joined_at?: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          joined_at?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          plan: Database["public"]["Enums"]["org_plan"]
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          plan?: Database["public"]["Enums"]["org_plan"]
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          plan?: Database["public"]["Enums"]["org_plan"]
        }
        Relationships: []
      }
      ponds: {
        Row: {
          area_m2: number
          avg_depth_m: number
          created_at: string
          expected_feed_quantity_kg: number
          feed_rate_kg_per_day: number
          feed_schedule: string[]
          feed_type: string
          fish_count: number
          fish_farm_id: string
          fish_species: string
          id: string
          max_feed_capacity_kg: number
          max_flight_height_m: number
          name: string
          number: number
          polygon: Json
          stocking_date: string | null
        }
        Insert: {
          area_m2: number
          avg_depth_m?: number
          created_at?: string
          expected_feed_quantity_kg?: number
          feed_rate_kg_per_day?: number
          feed_schedule?: string[]
          feed_type?: string
          fish_count?: number
          fish_farm_id: string
          fish_species?: string
          id?: string
          max_feed_capacity_kg?: number
          max_flight_height_m?: number
          name: string
          number: number
          polygon: Json
          stocking_date?: string | null
        }
        Update: {
          area_m2?: number
          avg_depth_m?: number
          created_at?: string
          expected_feed_quantity_kg?: number
          feed_rate_kg_per_day?: number
          feed_schedule?: string[]
          feed_type?: string
          fish_count?: number
          fish_farm_id?: string
          fish_species?: string
          id?: string
          max_feed_capacity_kg?: number
          max_flight_height_m?: number
          name?: string
          number?: number
          polygon?: Json
          stocking_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ponds_fish_farm_id_fkey"
            columns: ["fish_farm_id"]
            isOneToOne: false
            referencedRelation: "fish_farms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          email: string | null
          id: string
        }
        Insert: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      command_status: "pending" | "acked" | "done" | "failed"
      command_type:
        | "arm"
        | "disarm"
        | "start"
        | "pause"
        | "resume"
        | "rtl"
        | "land"
        | "emergency_stop"
        | "upload_mission"
      drone_product: "agriculture" | "aquaculture"
      feed_mission_status: "planned" | "uploaded" | "completed" | "cancelled"
      growth_stage:
        | "not_planted"
        | "germination"
        | "vegetative"
        | "flowering"
        | "fruiting"
        | "mature"
        | "harvested"
      mission_status:
        | "idle"
        | "uploaded"
        | "armed"
        | "auto"
        | "paused"
        | "rtl"
        | "landed"
      notification_severity: "info" | "warning" | "critical"
      org_plan: "trial" | "starter" | "pro" | "enterprise"
      org_role: "owner" | "admin" | "operator" | "viewer"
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
      command_status: ["pending", "acked", "done", "failed"],
      command_type: [
        "arm",
        "disarm",
        "start",
        "pause",
        "resume",
        "rtl",
        "land",
        "emergency_stop",
        "upload_mission",
      ],
      drone_product: ["agriculture", "aquaculture"],
      feed_mission_status: ["planned", "uploaded", "completed", "cancelled"],
      growth_stage: [
        "not_planted",
        "germination",
        "vegetative",
        "flowering",
        "fruiting",
        "mature",
        "harvested",
      ],
      mission_status: [
        "idle",
        "uploaded",
        "armed",
        "auto",
        "paused",
        "rtl",
        "landed",
      ],
      notification_severity: ["info", "warning", "critical"],
      org_plan: ["trial", "starter", "pro", "enterprise"],
      org_role: ["owner", "admin", "operator", "viewer"],
    },
  },
} as const
