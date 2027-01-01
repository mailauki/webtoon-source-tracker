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
    PostgrestVersion: "14.15"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admins: {
        Row: {
          granted_at: string
          role: string
          user_id: string
        }
        Insert: {
          granted_at?: string
          role?: string
          user_id: string
        }
        Update: {
          granted_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      anilist_connections: {
        Row: {
          anilist_avatar_url: string | null
          anilist_user_id: number
          anilist_username: string
          connected_at: string
          last_synced_at: string | null
          status: string
          unmatched_titles: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          anilist_avatar_url?: string | null
          anilist_user_id: number
          anilist_username: string
          connected_at?: string
          last_synced_at?: string | null
          status?: string
          unmatched_titles?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          anilist_avatar_url?: string | null
          anilist_user_id?: number
          anilist_username?: string
          connected_at?: string
          last_synced_at?: string | null
          status?: string
          unmatched_titles?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anilist_connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_items: {
        Row: {
          collection_id: number
          created_at: string
          id: number
          note: string | null
          owner_id: string | null
          position: number
          title_id: number
        }
        Insert: {
          collection_id: number
          created_at?: string
          id?: never
          note?: string | null
          owner_id?: string | null
          position?: number
          title_id: number
        }
        Update: {
          collection_id?: number
          created_at?: string
          id?: never
          note?: string | null
          owner_id?: string | null
          position?: number
          title_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_items_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_suggestions: {
        Row: {
          collection_id: number
          created_at: string
          id: number
          user_id: string
        }
        Insert: {
          collection_id: number
          created_at?: string
          id?: never
          user_id?: string
        }
        Update: {
          collection_id?: number
          created_at?: string
          id?: never
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_suggestions_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: true
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_suggestions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          created_at: string
          description: string | null
          id: number
          is_active: boolean
          name: string
          owner_id: string | null
          slug: string | null
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: never
          is_active?: boolean
          name: string
          owner_id?: string | null
          slug?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: never
          is_active?: boolean
          name?: string
          owner_id?: string | null
          slug?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "collections_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dismissed_duplicates: {
        Row: {
          anilist_title_id: number
          created_at: string
          mal_title_id: number
          user_id: string
        }
        Insert: {
          anilist_title_id: number
          created_at?: string
          mal_title_id: number
          user_id: string
        }
        Update: {
          anilist_title_id?: number
          created_at?: string
          mal_title_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dismissed_duplicates_anilist_title_id_fkey"
            columns: ["anilist_title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dismissed_duplicates_mal_title_id_fkey"
            columns: ["mal_title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dismissed_duplicates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      entry_sources: {
        Row: {
          chapters_owned: string | null
          chapters_read: number | null
          created_at: string
          entry_id: number
          id: number
          is_hiatus: boolean
          is_official: boolean
          is_owned: boolean
          is_paid: boolean
          is_primary: boolean
          notes: string | null
          source_id: number
          updated_at: string
          url: string | null
          user_id: string
        }
        Insert: {
          chapters_owned?: string | null
          chapters_read?: number | null
          created_at?: string
          entry_id: number
          id?: never
          is_hiatus?: boolean
          is_official?: boolean
          is_owned?: boolean
          is_paid?: boolean
          is_primary?: boolean
          notes?: string | null
          source_id: number
          updated_at?: string
          url?: string | null
          user_id: string
        }
        Update: {
          chapters_owned?: string | null
          chapters_read?: number | null
          created_at?: string
          entry_id?: number
          id?: never
          is_hiatus?: boolean
          is_official?: boolean
          is_owned?: boolean
          is_paid?: boolean
          is_primary?: boolean
          notes?: string | null
          source_id?: number
          updated_at?: string
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entry_sources_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "user_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_sources_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entry_sources_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      library_prefs: {
        Row: {
          hidden_card_parts: string[]
          hide_hiatus: boolean
          hide_nsfw: boolean
          hide_paid: boolean
          layout: string | null
          official: string | null
          owned_only: boolean
          publication: string | null
          search_include_nsfw: boolean
          search_media_kind: string | null
          sort: string | null
          source: string | null
          status: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          hidden_card_parts?: string[]
          hide_hiatus?: boolean
          hide_nsfw?: boolean
          hide_paid?: boolean
          layout?: string | null
          official?: string | null
          owned_only?: boolean
          publication?: string | null
          search_include_nsfw?: boolean
          search_media_kind?: string | null
          sort?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          hidden_card_parts?: string[]
          hide_hiatus?: boolean
          hide_nsfw?: boolean
          hide_paid?: boolean
          layout?: string | null
          official?: string | null
          owned_only?: boolean
          publication?: string | null
          search_include_nsfw?: boolean
          search_media_kind?: string | null
          sort?: string | null
          source?: string | null
          status?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "library_prefs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      mal_connections: {
        Row: {
          connected_at: string
          last_synced_at: string | null
          mal_picture_url: string | null
          mal_user_id: number
          mal_username: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          connected_at?: string
          last_synced_at?: string | null
          mal_picture_url?: string | null
          mal_user_id: number
          mal_username: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          connected_at?: string
          last_synced_at?: string | null
          mal_picture_url?: string | null
          mal_user_id?: number
          mal_username?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mal_connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      media_titles: {
        Row: {
          alt_titles: string[]
          anilist_media_id: number | null
          created_at: string
          id: number
          live_details: Json | null
          live_details_at: string | null
          main_picture_url: string | null
          mal_media_id: number | null
          mal_media_kind: string | null
          mal_status: string | null
          media_type: string
          nsfw: string | null
          num_chapters: number | null
          num_volumes: number | null
          synced_at: string
          title: string
          title_en: string | null
          updated_at: string
        }
        Insert: {
          alt_titles?: string[]
          anilist_media_id?: number | null
          created_at?: string
          id?: never
          live_details?: Json | null
          live_details_at?: string | null
          main_picture_url?: string | null
          mal_media_id?: number | null
          mal_media_kind?: string | null
          mal_status?: string | null
          media_type?: string
          nsfw?: string | null
          num_chapters?: number | null
          num_volumes?: number | null
          synced_at?: string
          title: string
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          alt_titles?: string[]
          anilist_media_id?: number | null
          created_at?: string
          id?: never
          live_details?: Json | null
          live_details_at?: string | null
          main_picture_url?: string | null
          mal_media_id?: number | null
          mal_media_kind?: string | null
          mal_status?: string | null
          media_type?: string
          nsfw?: string | null
          num_chapters?: number | null
          num_volumes?: number | null
          synced_at?: string
          title?: string
          title_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accent: string | null
          age_assurance_method: string | null
          age_assured_at: string | null
          age_range: string | null
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          theme: string | null
          updated_at: string
        }
        Insert: {
          accent?: string | null
          age_assurance_method?: string | null
          age_assured_at?: string | null
          age_range?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          theme?: string | null
          updated_at?: string
        }
        Update: {
          accent?: string | null
          age_assurance_method?: string | null
          age_assured_at?: string | null
          age_range?: string | null
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          theme?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pro_entitlements: {
        Row: {
          external_id: string | null
          granted_at: string
          revoked_at: string | null
          source: string
          user_id: string
        }
        Insert: {
          external_id?: string | null
          granted_at?: string
          revoked_at?: string | null
          source: string
          user_id: string
        }
        Update: {
          external_id?: string | null
          granted_at?: string
          revoked_at?: string | null
          source?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pro_entitlements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      removal_rules: {
        Row: {
          created_at: string
          from_anilist: boolean
          from_library: boolean
          from_mal: boolean
          id: number
          kind: string
          user_id: string
          value: string
        }
        Insert: {
          created_at?: string
          from_anilist?: boolean
          from_library?: boolean
          from_mal?: boolean
          id?: never
          kind: string
          user_id: string
          value: string
        }
        Update: {
          created_at?: string
          from_anilist?: boolean
          from_library?: boolean
          from_mal?: boolean
          id?: never
          kind?: string
          user_id?: string
          value?: string
        }
        Relationships: [
          {
            foreignKeyName: "removal_rules_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          base_url: string | null
          created_at: string
          id: number
          is_active: boolean
          logo_url: string | null
          name: string
          owner_id: string | null
          parent_slug: string | null
          slug: string | null
          sort_order: number
        }
        Insert: {
          base_url?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          logo_url?: string | null
          name: string
          owner_id?: string | null
          parent_slug?: string | null
          slug?: string | null
          sort_order?: number
        }
        Update: {
          base_url?: string | null
          created_at?: string
          id?: never
          is_active?: boolean
          logo_url?: string | null
          name?: string
          owner_id?: string | null
          parent_slug?: string | null
          slug?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "sources_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sources_parent_slug_fkey"
            columns: ["parent_slug"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["slug"]
          },
        ]
      }
      tags: {
        Row: {
          created_at: string
          description: string | null
          id: number
          is_active: boolean
          kind: string
          mal_genre_id: number | null
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: never
          is_active?: boolean
          kind?: string
          mal_genre_id?: number | null
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: never
          is_active?: boolean
          kind?: string
          mal_genre_id?: number | null
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      tag_suggestions: {
        Row: {
          created_at: string
          id: number
          tag_id: number
          title_id: number
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: never
          tag_id: number
          title_id: number
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: never
          tag_id?: number
          title_id?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tag_suggestions_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tag_suggestions_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tag_suggestions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      title_tags: {
        Row: {
          created_at: string
          from_api: boolean
          id: number
          owner_id: string | null
          tag_id: number
          title_id: number
        }
        Insert: {
          created_at?: string
          from_api?: boolean
          id?: never
          owner_id?: string | null
          tag_id: number
          title_id: number
        }
        Update: {
          created_at?: string
          from_api?: boolean
          id?: never
          owner_id?: string | null
          tag_id?: number
          title_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "title_tags_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "title_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "title_tags_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_entries: {
        Row: {
          anilist_pending_at: string | null
          archived_at: string | null
          cover_url: string | null
          created_at: string
          id: number
          is_rereading: boolean
          list_status: string
          mal_updated_at: string | null
          num_chapters_read: number
          pending_sync_at: string | null
          num_volumes_read: number
          score: number
          sync_to_anilist: boolean
          sync_to_mal: boolean
          synced_at: string
          title_id: number
          updated_at: string
          user_id: string
        }
        Insert: {
          anilist_pending_at?: string | null
          archived_at?: string | null
          cover_url?: string | null
          created_at?: string
          id?: never
          is_rereading?: boolean
          list_status: string
          mal_updated_at?: string | null
          num_chapters_read?: number
          pending_sync_at?: string | null
          num_volumes_read?: number
          score?: number
          sync_to_anilist?: boolean
          sync_to_mal?: boolean
          synced_at?: string
          title_id: number
          updated_at?: string
          user_id: string
        }
        Update: {
          anilist_pending_at?: string | null
          archived_at?: string | null
          cover_url?: string | null
          created_at?: string
          id?: never
          is_rereading?: boolean
          list_status?: string
          mal_updated_at?: string | null
          num_chapters_read?: number
          pending_sync_at?: string | null
          num_volumes_read?: number
          score?: number
          sync_to_anilist?: boolean
          sync_to_mal?: boolean
          synced_at?: string
          title_id?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_entries_title_id_fkey"
            columns: ["title_id"]
            isOneToOne: false
            referencedRelation: "media_titles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      anilist_tokens_delete: { Args: { p_user_id: string }; Returns: undefined }
      claim_library_sync: { Args: { p_user_id: string }; Returns: boolean }
      release_library_sync: { Args: { p_user_id: string }; Returns: undefined }
      approve_collection_suggestion: {
        Args: { p_slug: string; p_suggestion_id: number }
        Returns: number
      }
      anilist_tokens_get: {
        Args: { p_user_id: string }
        Returns: {
          access_token: string
          expires_at: string | null
        }[]
      }
      anilist_tokens_upsert: {
        Args: {
          p_access_token: string
          p_expires_at?: string
          p_token_type?: string
          p_user_id: string
        }
        Returns: undefined
      }
      link_anilist_ids: {
        Args: { p_links: Json; p_user_on_mal?: string }
        Returns: number
      }
      mal_tokens_delete: { Args: { p_user_id: string }; Returns: undefined }
      mal_tokens_get: {
        Args: { p_user_id: string }
        Returns: {
          access_token: string
          refresh_token: string
        }[]
      }
      mal_tokens_upsert: {
        Args: {
          p_access_token: string
          p_expires_at?: string
          p_refresh_token: string
          p_token_type?: string
          p_user_id: string
        }
        Returns: undefined
      }
      media_titles_upsert_anilist: {
        Args: {
          p_alt_titles?: string[]
          p_anilist_media_id: number
          p_main_picture_url?: string
          p_mal_status?: string
          p_media_kind?: string
          p_nsfw?: string
          p_num_chapters?: number
          p_num_volumes?: number
          p_title: string
          p_title_en?: string
        }
        Returns: number
      }
      merge_anilist_only_duplicates: {
        Args: { p_mal_media_ids?: number[]; p_user_on_mal?: string }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const
