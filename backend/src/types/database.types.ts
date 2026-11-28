/**
 * Tipos de Base de Datos de Catacaos-Resiliente (supabase/migrations/0001_initial_schema_catacaos.sql)
 * Mapeo 1:1 estricto con PostgreSQL/Supabase (Migración 0001_initial_schema.sql)
 * Totalmente libre de tipos `any`.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type UserStatus = 'active' | 'suspended' | 'deleted' | 'banned';
export type SyncStatus = 'pendiente' | 'enviado' | 'error';
export type EmergencyStatus = 'inactiva' | 'activa';
export type ServiceType =
  | 'salud'
  | 'bomberos'
  | 'policia'
  | 'grupo_apoyo'
  | 'refugio'
  | 'otro';
export type ResourceType =
  | 'agua'
  | 'medicinas'
  | 'generador'
  | 'transporte'
  | 'alimentos'
  | 'otro';
export type ResourceKind = 'pedido' | 'oferta';
export type ReportStatus = 'activo' | 'resuelto' | 'oculto';
export type ReportCategory =
  | 'sos'
  | 'persona_atrapada'
  | 'vivienda_riesgo'
  | 'calle_inundada'
  | 'desague_colapsado'
  | 'sin_agua'
  | 'otro';
export type WaterLevel = 'bajo_rodilla' | 'rodilla' | 'cintura' | 'pecho';
export type AlertLevel = 'amarillo' | 'naranja' | 'rojo';
export type ShelterStatus = 'abierto' | 'lleno' | 'cerrado';
export type CapacityUnit = 'personas' | 'carpas' | 'familias';
export type RiverLevel = 'normal' | 'amarillo' | 'naranja' | 'rojo';
export type ContentTarget = 'group_post' | 'pet_report';
export type NotificationType =
  | 'reporte_actualizado'
  | 'emergencia_activada'
  | 'sistema'
  | 'reporte_emergencia'
  | 'reporte_atendido'
  | 'reporte_escalado'
  | 'reporte_refuerzo';

export interface Database {
  public: {
    Tables: {
      zones: {
        Row: {
          id: string;
          name: string;
          city: string;
          center_lat: number | null;
          center_lng: number | null;
          boundary: [number, number][] | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          city: string;
          center_lat?: number | null;
          center_lng?: number | null;
          boundary?: [number, number][] | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          city?: string;
          center_lat?: number | null;
          center_lng?: number | null;
          boundary?: [number, number][] | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };

      users: {
        Row: {
          id: string;
          full_name: string;
          avatar_url: string | null;
          zone_id: string | null;
          status: UserStatus;
          suspended_until: string | null;
          is_anonymous_by_default: boolean;
          emergency_role: boolean;
          is_admin: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          avatar_url?: string | null;
          zone_id?: string | null;
          status?: UserStatus;
          is_anonymous_by_default?: boolean;
          emergency_role?: boolean;
          is_admin?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          avatar_url?: string | null;
          zone_id?: string | null;
          status?: UserStatus;
          is_anonymous_by_default?: boolean;
          emergency_role?: boolean;
          is_admin?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'users_zone_id_fkey';
            columns: ['zone_id'];
            isOneToOne: false;
            referencedRelation: 'zones';
            referencedColumns: ['id'];
          },
        ];
      };

      emergency_states: {
        Row: {
          id: string;
          zone_id: string;
          status: EmergencyStatus;
          activated_by_user_id: string | null;
          reason: string | null;
          activated_at: string;
          deactivated_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          zone_id: string;
          status?: EmergencyStatus;
          activated_by_user_id?: string | null;
          reason?: string | null;
          activated_at?: string;
          deactivated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          zone_id?: string;
          status?: EmergencyStatus;
          activated_by_user_id?: string | null;
          reason?: string | null;
          activated_at?: string;
          deactivated_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'emergency_states_zone_id_fkey';
            columns: ['zone_id'];
            isOneToOne: false;
            referencedRelation: 'zones';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'emergency_states_activated_by_user_id_fkey';
            columns: ['activated_by_user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      support_services: {
        Row: {
          id: string;
          zone_id: string | null;
          name: string;
          type: ServiceType;
          phone: string | null;
          address_summary: string | null;
          location_lat: number | null;
          location_lng: number | null;
          hours: string | null;
          is_verified: boolean;
          created_by_user_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          zone_id?: string | null;
          name: string;
          type: ServiceType;
          phone?: string | null;
          address_summary?: string | null;
          location_lat?: number | null;
          location_lng?: number | null;
          hours?: string | null;
          is_verified?: boolean;
          created_by_user_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          zone_id?: string | null;
          name?: string;
          type?: ServiceType;
          phone?: string | null;
          address_summary?: string | null;
          location_lat?: number | null;
          location_lng?: number | null;
          hours?: string | null;
          is_verified?: boolean;
          created_by_user_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'support_services_zone_id_fkey';
            columns: ['zone_id'];
            isOneToOne: false;
            referencedRelation: 'zones';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'support_services_created_by_user_id_fkey';
            columns: ['created_by_user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      vulnerability_reports: {
        Row: {
          id: string;
          reporter_user_id: string | null;
          zone_id: string | null;
          approx_lat: number | null;
          approx_lng: number | null;
          description: string;
          needs: string[];
          status: ReportStatus;
          is_anonymous: boolean;
          resolved_by_user_id: string | null;
          resolved_at: string | null;
          expires_at: string;
          help_requested_at: string | null;
          affected_name: string | null;
          location_detail: string | null;
          escalated_at: string | null;
          category: ReportCategory;
          water_level: WaterLevel | null;
          reported_at: string | null;
          photo_path: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          reporter_user_id?: string | null;
          zone_id?: string | null;
          approx_lat?: number | null;
          approx_lng?: number | null;
          description: string;
          needs?: string[];
          status?: ReportStatus;
          is_anonymous?: boolean;
          resolved_by_user_id?: string | null;
          resolved_at?: string | null;
          expires_at?: string;
          help_requested_at?: string | null;
          affected_name?: string | null;
          location_detail?: string | null;
          escalated_at?: string | null;
          category?: ReportCategory;
          water_level?: WaterLevel | null;
          reported_at?: string | null;
          photo_path?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          reporter_user_id?: string | null;
          zone_id?: string | null;
          approx_lat?: number | null;
          approx_lng?: number | null;
          description?: string;
          needs?: string[];
          status?: ReportStatus;
          is_anonymous?: boolean;
          resolved_by_user_id?: string | null;
          resolved_at?: string | null;
          expires_at?: string;
          help_requested_at?: string | null;
          affected_name?: string | null;
          location_detail?: string | null;
          escalated_at?: string | null;
          category?: ReportCategory;
          water_level?: WaterLevel | null;
          reported_at?: string | null;
          photo_path?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'vulnerability_reports_reporter_user_id_fkey';
            columns: ['reporter_user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vulnerability_reports_zone_id_fkey';
            columns: ['zone_id'];
            isOneToOne: false;
            referencedRelation: 'zones';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'vulnerability_reports_resolved_by_user_id_fkey';
            columns: ['resolved_by_user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      critical_resources: {
        Row: {
          id: string;
          user_id: string;
          zone_id: string | null;
          kind: ResourceKind;
          resource: ResourceType;
          quantity: number | null;
          notes: string | null;
          status: 'abierto' | 'cubierto' | 'cancelado';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          zone_id?: string | null;
          kind: ResourceKind;
          resource: ResourceType;
          quantity?: number | null;
          notes?: string | null;
          status?: 'abierto' | 'cubierto' | 'cancelado';
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          zone_id?: string | null;
          kind?: ResourceKind;
          resource?: ResourceType;
          quantity?: number | null;
          notes?: string | null;
          status?: 'abierto' | 'cubierto' | 'cancelado';
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'critical_resources_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'critical_resources_zone_id_fkey';
            columns: ['zone_id'];
            isOneToOne: false;
            referencedRelation: 'zones';
            referencedColumns: ['id'];
          },
        ];
      };

      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: NotificationType;
          payload: Json;
          read_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: NotificationType;
          payload?: Json;
          read_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: NotificationType;
          payload?: Json;
          read_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      report_responders: {
        Row: {
          report_id: string;
          user_id: string;
          created_at: string;
        };
        Insert: {
          report_id: string;
          user_id: string;
          created_at?: string;
        };
        Update: {
          report_id?: string;
          user_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'report_responders_report_id_fkey';
            columns: ['report_id'];
            isOneToOne: false;
            referencedRelation: 'vulnerability_reports';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'report_responders_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      weather_alerts: {
        Row: {
          id: string;
          zone_id: string | null;
          level: AlertLevel;
          title: string;
          description: string | null;
          source: string;
          source_url: string | null;
          valid_from: string;
          valid_until: string;
          created_by_user_id: string | null;
          forecast_mm: number | null;
          observed_mm: number | null;
          observed_station: string | null;
          observed_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          zone_id?: string | null;
          level: AlertLevel;
          title: string;
          description?: string | null;
          source?: string;
          source_url?: string | null;
          valid_from?: string;
          valid_until: string;
          created_by_user_id?: string | null;
          forecast_mm?: number | null;
          observed_mm?: number | null;
          observed_station?: string | null;
          observed_at?: string | null;
          created_at?: string;
        };
        Update: {
          level?: AlertLevel;
          title?: string;
          description?: string | null;
          valid_until?: string;
        };
        Relationships: [];
      };

      shelters: {
        Row: {
          id: string;
          zone_id: string;
          name: string;
          address: string | null;
          lat: number;
          lng: number;
          capacity: number | null;
          occupancy: number | null;
          status: ShelterStatus;
          services: string[];
          phone: string | null;
          source: string;
          source_url: string | null;
          verified_at: string;
          capacity_unit: CapacityUnit;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          source: string;
          source_url?: string | null;
          verified_at?: string;
          capacity_unit?: CapacityUnit;
          id?: string;
          zone_id: string;
          name: string;
          address?: string | null;
          lat: number;
          lng: number;
          capacity?: number | null;
          occupancy?: number | null;
          status?: ShelterStatus;
          services?: string[];
          phone?: string | null;
        };
        Update: {
          occupancy?: number | null;
          status?: ShelterStatus;
          capacity?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };

      river_readings: {
        Row: {
          id: string;
          name: string;
          kind: 'rio' | 'quebrada';
          station: string | null;
          flow_m3s: number | null;
          threshold_orange_m3s: number | null;
          threshold_red_m3s: number | null;
          level: RiverLevel;
          notes: string | null;
          measured_at: string;
          source: string;
          source_url: string | null;
          created_by_user_id: string | null;
          created_at: string;
        };
        Insert: {
          name: string;
          kind?: 'rio' | 'quebrada';
          station?: string | null;
          flow_m3s?: number | null;
          threshold_orange_m3s?: number | null;
          threshold_red_m3s?: number | null;
          level?: RiverLevel;
          notes?: string | null;
          measured_at: string;
          source: string;
          source_url?: string | null;
          created_by_user_id?: string | null;
        };
        Update: {
          name?: string;
          kind?: 'rio' | 'quebrada';
          station?: string | null;
          flow_m3s?: number | null;
          threshold_orange_m3s?: number | null;
          threshold_red_m3s?: number | null;
          level?: RiverLevel;
          notes?: string | null;
          measured_at?: string;
          source?: string;
          source_url?: string | null;
          created_by_user_id?: string | null;
        };
        Relationships: [];
      };

      support_groups: {
        Row: {
          id: string;
          zone_id: string;
          name: string;
          sector: string | null;
          invite_code: string;
          created_by_user_id: string | null;
          created_at: string;
        };
        Insert: {
          zone_id: string;
          name: string;
          sector?: string | null;
          invite_code: string;
          created_by_user_id?: string | null;
        };
        Update: {
          zone_id?: string;
          name?: string;
          sector?: string | null;
          invite_code?: string;
          created_by_user_id?: string | null;
        };
        Relationships: [];
      };

      group_members: {
        Row: {
          group_id: string;
          user_id: string;
          role: 'coordinador' | 'miembro';
          joined_at: string;
        };
        Insert: {
          group_id: string;
          user_id: string;
          role?: 'coordinador' | 'miembro';
        };
        Update: {
          group_id?: string;
          user_id?: string;
          role?: 'coordinador' | 'miembro';
        };
        Relationships: [
          {
            foreignKeyName: 'group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'support_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      group_posts: {
        Row: {
          id: string;
          group_id: string;
          author_user_id: string | null;
          body: string;
          hidden: boolean;
          created_at: string;
        };
        Insert: {
          group_id: string;
          author_user_id?: string | null;
          body: string;
          hidden?: boolean;
        };
        Update: {
          group_id?: string;
          author_user_id?: string | null;
          body?: string;
          hidden?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'group_posts_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'support_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_posts_author_user_id_fkey';
            columns: ['author_user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      pet_reports: {
        Row: {
          id: string;
          zone_id: string;
          reporter_user_id: string | null;
          kind: 'perdida' | 'encontrada';
          species: 'perro' | 'gato' | 'otro';
          description: string;
          sector: string | null;
          approx_lat: number | null;
          approx_lng: number | null;
          photo_url: string | null;
          contact_phone: string | null;
          status: 'activo' | 'resuelto';
          hidden: boolean;
          created_at: string;
          expires_at: string;
        };
        Insert: {
          zone_id: string;
          reporter_user_id?: string | null;
          kind: 'perdida' | 'encontrada';
          species: 'perro' | 'gato' | 'otro';
          description: string;
          sector?: string | null;
          approx_lat?: number | null;
          approx_lng?: number | null;
          photo_url?: string | null;
          contact_phone?: string | null;
          status?: 'activo' | 'resuelto';
          hidden?: boolean;
        };
        Update: {
          zone_id?: string;
          reporter_user_id?: string | null;
          kind?: 'perdida' | 'encontrada';
          species?: 'perro' | 'gato' | 'otro';
          description?: string;
          sector?: string | null;
          approx_lat?: number | null;
          approx_lng?: number | null;
          photo_url?: string | null;
          contact_phone?: string | null;
          status?: 'activo' | 'resuelto';
          hidden?: boolean;
        };
        Relationships: [];
      };

      content_reports: {
        Row: {
          id: string;
          target_type: ContentTarget;
          target_id: string;
          reporter_user_id: string;
          reason: string;
          details: string | null;
          status: 'pendiente' | 'mantenido' | 'retirado';
          reviewed_by_user_id: string | null;
          created_at: string;
        };
        Insert: {
          target_type: ContentTarget;
          target_id: string;
          reporter_user_id: string;
          reason: string;
          details?: string | null;
          status?: 'pendiente' | 'mantenido' | 'retirado';
          reviewed_by_user_id?: string | null;
        };
        Update: {
          target_type?: ContentTarget;
          target_id?: string;
          reporter_user_id?: string;
          reason?: string;
          details?: string | null;
          status?: 'pendiente' | 'mantenido' | 'retirado';
          reviewed_by_user_id?: string | null;
        };
        Relationships: [];
      };

      supply_points: {
        Row: {
          id: string;
          zone_id: string;
          kind: 'cisterna' | 'acopio' | 'viveres';
          name: string;
          address: string;
          lat: number | null;
          lng: number | null;
          schedule: string | null;
          notes: string | null;
          active: boolean;
          source: string;
          source_url: string | null;
          verified_at: string;
          created_by_user_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          zone_id: string;
          kind: 'cisterna' | 'acopio' | 'viveres';
          name: string;
          address: string;
          lat?: number | null;
          lng?: number | null;
          schedule?: string | null;
          notes?: string | null;
          active?: boolean;
          source: string;
          source_url?: string | null;
          verified_at?: string;
          created_by_user_id?: string | null;
        };
        Update: {
          active?: boolean;
          verified_at?: string;
        };
        Relationships: [];
      };

      push_tokens: {
        Row: {
          id: string;
          user_id: string;
          token: string;
          platform: string;
          last_seen_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token: string;
          platform: string;
          last_seen_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          token?: string;
          platform?: string;
          last_seen_at?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

      sync_operations: {
        Row: {
          id: string;
          user_id: string;
          client_id: string;
          operation: string;
          payload: Json;
          status: SyncStatus;
          error_message: string | null;
          processed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          client_id: string;
          operation: string;
          payload?: Json;
          status?: SyncStatus;
          error_message?: string | null;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          client_id?: string;
          operation?: string;
          payload?: Json;
          status?: SyncStatus;
          error_message?: string | null;
          processed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sync_operations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };

    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      fn_zona_por_ubicacion: {
        Args: { p_lat: number; p_lng: number };
        Returns: string | null;
      };
      fn_atender_reporte: {
        Args: { p_report_id: string; p_user_id: string };
        Returns: { report_id: string; responders_count: number }[];
      };
      fn_pedir_refuerzo: {
        Args: { p_report_id: string; p_user_id: string };
        Returns: { report_id: string; responders_count: number }[];
      };
      fn_soltar_reporte: {
        Args: { p_report_id: string; p_user_id: string };
        Returns: boolean;
      };
      fn_destinatarios_sos: {
        Args: { p_lat: number | null; p_lng: number | null; p_radio_m: number; p_zone: string; p_excluir: string };
        Returns: { user_id: string; cercano: boolean }[];
      };
    };
    Enums: {
      user_status: UserStatus;
      sync_status: SyncStatus;
      emergency_status: EmergencyStatus;
      service_type: ServiceType;
      resource_type: ResourceType;
      resource_kind: ResourceKind;
      report_status: ReportStatus;
      notification_type: NotificationType;
    };
  };
}

// Helpers de conveniencia para inferencia de tipos
export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
export type TablesInsert<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Insert'];
export type TablesUpdate<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Update'];
export type Enums<T extends keyof Database['public']['Enums']> =
  Database['public']['Enums'][T];
