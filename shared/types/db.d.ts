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
      ek_auftraege: {
        Row: {
          erstellt_am: string
          faellig: string | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          personen: number | null
          rezept_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          faellig?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          personen?: number | null
          rezept_id: string
        }
        Update: {
          erstellt_am?: string
          faellig?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          personen?: number | null
          rezept_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ek_auftraege_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
      }
      ek_bilder: {
        Row: {
          asset: string
          erstellt_am: string
          fokus_x: number | null
          fokus_y: number | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          quelle: string | null
          rezept_id: string
        }
        ComputedFields: never
        Insert: {
          asset: string
          erstellt_am?: string
          fokus_x?: number | null
          fokus_y?: number | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          quelle?: string | null
          rezept_id: string
        }
        Update: {
          asset?: string
          erstellt_am?: string
          fokus_x?: number | null
          fokus_y?: number | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          quelle?: string | null
          rezept_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ek_bilder_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
      }
      ek_einheiten: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          wort: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          wort: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          wort?: string
        }
        Relationships: []
      }
      ek_einstellungen: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          schluessel: string
          wert: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          schluessel: string
          wert?: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          schluessel?: string
          wert?: string
        }
        Relationships: []
      }
      ek_eintraege: {
        Row: {
          abgehakt: boolean
          erstellt_am: string
          faellig: string | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kategorie: string
          liste: string
          logos: string[]
          menge: string
          name: string
          personen: number | null
          reihenfolge: number
          rezept_id: string | null
          rezept_name: string | null
        }
        ComputedFields: never
        Insert: {
          abgehakt?: boolean
          erstellt_am?: string
          faellig?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie: string
          liste: string
          logos?: string[]
          menge?: string
          name: string
          personen?: number | null
          reihenfolge?: number
          rezept_id?: string | null
          rezept_name?: string | null
        }
        Update: {
          abgehakt?: boolean
          erstellt_am?: string
          faellig?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie?: string
          liste?: string
          logos?: string[]
          menge?: string
          name?: string
          personen?: number | null
          reihenfolge?: number
          rezept_id?: string | null
          rezept_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ek_eintraege_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
      }
      ek_erfahrungen: {
        Row: {
          bewertung: string | null
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kat_reihenfolge: number
          kategorie: string
          reihenfolge: number
          text: string
          titel: string
          woche: number | null
        }
        ComputedFields: never
        Insert: {
          bewertung?: string | null
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kat_reihenfolge?: number
          kategorie: string
          reihenfolge?: number
          text?: string
          titel?: string
          woche?: number | null
        }
        Update: {
          bewertung?: string | null
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kat_reihenfolge?: number
          kategorie?: string
          reihenfolge?: number
          text?: string
          titel?: string
          woche?: number | null
        }
        Relationships: []
      }
      ek_herzen: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          herz: number
          id: string
          person_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          herz: number
          id?: string
          person_id: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          herz?: number
          id?: string
          person_id?: string
        }
        Relationships: []
      }
      ek_lieblinge: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          herz: number
          id: string
          rezept_id: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          herz: number
          id?: string
          rezept_id: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          herz?: number
          id?: string
          rezept_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ek_lieblinge_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
      }
      ek_logos: {
        Row: {
          erstellt_am: string
          farbe: string | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kuerzel: string
          name: string
          reihenfolge: number
          svg: string
          woerter: string[]
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          farbe?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kuerzel: string
          name: string
          reihenfolge?: number
          svg?: string
          woerter?: string[]
        }
        Update: {
          erstellt_am?: string
          farbe?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kuerzel?: string
          name?: string
          reihenfolge?: number
          svg?: string
          woerter?: string[]
        }
        Relationships: []
      }
      ek_merkmale: {
        Row: {
          erstellt_am: string
          feld: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          name: string
          reihenfolge: number
          symbol: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          feld: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          name: string
          reihenfolge?: number
          symbol?: string
        }
        Update: {
          erstellt_am?: string
          feld?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          name?: string
          reihenfolge?: number
          symbol?: string
        }
        Relationships: []
      }
      ek_naehrwerte: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kcal: number
          name: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kcal: number
          name: string
          slug: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kcal?: number
          name?: string
          slug?: string
        }
        Relationships: []
      }
      ek_rezepte: {
        Row: {
          art: string | null
          beilage_hinweis: string | null
          beilagen: NonNullable<Json>
          erstellt_am: string
          gang: string | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kcal: number | null
          kurz: string | null
          merkmale: string[]
          minuten: number | null
          name: string
          originale: NonNullable<Json>
          phasen: NonNullable<Json>
          portionen: number | null
          quelle: string | null
          slug: string
          tipps: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          art?: string | null
          beilage_hinweis?: string | null
          beilagen?: NonNullable<Json>
          erstellt_am?: string
          gang?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kcal?: number | null
          kurz?: string | null
          merkmale?: string[]
          minuten?: number | null
          name: string
          originale?: NonNullable<Json>
          phasen?: NonNullable<Json>
          portionen?: number | null
          quelle?: string | null
          slug: string
          tipps?: NonNullable<Json>
        }
        Update: {
          art?: string | null
          beilage_hinweis?: string | null
          beilagen?: NonNullable<Json>
          erstellt_am?: string
          gang?: string | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kcal?: number | null
          kurz?: string | null
          merkmale?: string[]
          minuten?: number | null
          name?: string
          originale?: NonNullable<Json>
          phasen?: NonNullable<Json>
          portionen?: number | null
          quelle?: string | null
          slug?: string
          tipps?: NonNullable<Json>
        }
        Relationships: []
      }
      ek_tage: {
        Row: {
          bewertung: string | null
          datum: string
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          gericht: string
          id: string
          info: string | null
          joker: boolean
          kommentar: string
          notiz: string
          reihenfolge: number
          rezept_id: string | null
          tags: string[]
        }
        ComputedFields: never
        Insert: {
          bewertung?: string | null
          datum: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          gericht?: string
          id?: string
          info?: string | null
          joker?: boolean
          kommentar?: string
          notiz?: string
          reihenfolge?: number
          rezept_id?: string | null
          tags?: string[]
        }
        Update: {
          bewertung?: string | null
          datum?: string
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          gericht?: string
          id?: string
          info?: string | null
          joker?: boolean
          kommentar?: string
          notiz?: string
          reihenfolge?: number
          rezept_id?: string | null
          tags?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "ek_tage_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
      }
      ek_vorrat: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          wort: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          wort: string
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          wort?: string
        }
        Relationships: []
      }
      ek_vorschlaege: {
        Row: {
          erstellt_am: string
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kategorie: string
          logos: string[]
          name: string
          reihenfolge: number
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie: string
          logos?: string[]
          name: string
          reihenfolge?: number
        }
        Update: {
          erstellt_am?: string
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie?: string
          logos?: string[]
          name?: string
          reihenfolge?: number
        }
        Relationships: []
      }
      ek_zuordnungen: {
        Row: {
          erstellt_am: string
          fest: boolean
          geaendert_am: string
          geaendert_von: string | null
          id: string
          kategorie: string
          logos: string[]
          wort: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          fest?: boolean
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie: string
          logos?: string[]
          wort: string
        }
        Update: {
          erstellt_am?: string
          fest?: boolean
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          kategorie?: string
          logos?: string[]
          wort?: string
        }
        Relationships: []
      }
      ek_zutaten: {
        Row: {
          erstellt_am: string
          g: number | null
          geaendert_am: string
          geaendert_von: string | null
          id: string
          menge: string | null
          naehrwert_id: string | null
          optional: boolean
          pos: number
          rezept_id: string
          text: string
        }
        ComputedFields: never
        Insert: {
          erstellt_am?: string
          g?: number | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          menge?: string | null
          naehrwert_id?: string | null
          optional?: boolean
          pos: number
          rezept_id: string
          text: string
        }
        Update: {
          erstellt_am?: string
          g?: number | null
          geaendert_am?: string
          geaendert_von?: string | null
          id?: string
          menge?: string | null
          naehrwert_id?: string | null
          optional?: boolean
          pos?: number
          rezept_id?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "ek_zutaten_naehrwert_id_fkey"
            columns: ["naehrwert_id"]
            isOneToOne: false
            referencedRelation: "ek_naehrwerte"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ek_zutaten_rezept_id_fkey"
            columns: ["rezept_id"]
            isOneToOne: false
            referencedRelation: "ek_rezepte"
            referencedColumns: ["id"]
          },
        ]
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
