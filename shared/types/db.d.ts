// Erzeugt per Supabase MCP generate_typescript_types (Hilfstypen am Ende gekürzt); nach jeder Migration neu erzeugen.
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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      allowed_users: {
        Row: {
          email: string
          name: string
        }
        ComputedFields: never
        Insert: {
          email: string
          name: string
        }
        Update: {
          email?: string
          name?: string
        }
        Relationships: []
      }
      docs: {
        Row: {
          app: string
          collection: string
          data: NonNullable<Json>
          id: string
          updated_at: string
          updated_by: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          app: string
          collection: string
          data?: NonNullable<Json>
          id: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Update: {
          app?: string
          collection?: string
          data?: NonNullable<Json>
          id?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
        }
        Relationships: []
      }
      docs_history: {
        Row: {
          app: string
          changed_at: string
          changed_by: string | null
          collection: string
          data: NonNullable<Json>
          hid: number
          id: string
          op: string
          version: number
        }
        ComputedFields: never
        Insert: {
          app: string
          changed_at?: string
          changed_by?: string | null
          collection: string
          data: NonNullable<Json>
          hid?: never
          id: string
          op: string
          version: number
        }
        Update: {
          app?: string
          changed_at?: string
          changed_by?: string | null
          collection?: string
          data?: NonNullable<Json>
          hid?: never
          id?: string
          op?: string
          version?: number
        }
        Relationships: []
      }
      kern_mitteilungen: {
        Row: {
          app: string
          empfaenger: string
          erstellt_am: string
          faellig_um: string
          fehler: string | null
          geaendert_am: string
          geaendert_von: string | null
          gesendet_um: string | null
          id: string
          quelle_id: string | null
          text: string
          titel: string
          ziel_url: string
        }
        ComputedFields: never
        Insert: {
          app: string
          empfaenger?: string
          erstellt_am?: string
          faellig_um: string
          fehler?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          gesendet_um?: string | null
          id?: string
          quelle_id?: string | null
          text?: string
          titel: string
          ziel_url: string
        }
        Update: {
          app?: string
          empfaenger?: string
          erstellt_am?: string
          faellig_um?: string
          fehler?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          gesendet_um?: string | null
          id?: string
          quelle_id?: string | null
          text?: string
          titel?: string
          ziel_url?: string
        }
        Relationships: []
      }
      kern_privat_begriffe: {
        Row: {
          begriff: string
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          begriff: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
        }
        Update: {
          begriff?: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
        }
        Relationships: []
      }
      kern_push_abos: {
        Row: {
          auth_schluessel: string
          benutzer: string
          endpoint: string
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          geraet: string | null
          id: string
          p256dh: string
        }
        ComputedFields: never
        Insert: {
          auth_schluessel: string
          benutzer?: string
          endpoint: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          geraet?: string | null
          id?: string
          p256dh: string
        }
        Update: {
          auth_schluessel?: string
          benutzer?: string
          endpoint?: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          geraet?: string | null
          id?: string
          p256dh?: string
        }
        Relationships: []
      }
      kern_verlauf: {
        Row: {
          alt: NonNullable<Json>
          erstellt_am: string
          id: string
          person: string | null
          tabelle: string
          vorgang: string
          zeilen_id: string
        }
        ComputedFields: never
        Insert: {
          alt: NonNullable<Json>
          erstellt_am?: string
          id?: string
          person?: string | null
          tabelle: string
          vorgang: string
          zeilen_id: string
        }
        Update: {
          alt?: NonNullable<Json>
          erstellt_am?: string
          id?: string
          person?: string | null
          tabelle?: string
          vorgang?: string
          zeilen_id?: string
        }
        Relationships: []
      }
      vorlage_eintraege: {
        Row: {
          erinnerung_um: string | null
          erledigt: boolean
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          titel: string
        }
        ComputedFields: never
        Insert: {
          erinnerung_um?: string | null
          erledigt?: boolean
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          titel: string
        }
        Update: {
          erinnerung_um?: string | null
          erledigt?: boolean
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          titel?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      docs_merge: {
        Args: {
          p_app: string
          p_collection: string
          p_id: string
          p_patch: Json
        }
        Returns: undefined
      }
      kern_mitteilungen_beanspruchen: {
        Args: { anzahl?: number }
        Returns: { id: string; empfaenger: string; titel: string; text: string; ziel_url: string }[]
      }
      kern_push_token_ok: { Args: { t: string }; Returns: boolean }
      kern_verlauf_an: { Args: { t: unknown }; Returns: undefined }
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

/** Zeilentyp einer Tabelle, z. B. `Tables<"kern_verlauf">`. */
export type Tables<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Row"]

/** Einfügetyp einer Tabelle. */
export type TablesInsert<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Insert"]

/** Änderungstyp einer Tabelle. */
export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Update"]
