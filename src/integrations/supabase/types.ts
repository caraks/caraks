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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_content: {
        Row: {
          content: string
          id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          content?: string
          id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      admin_lesson_drafts: {
        Row: {
          created_at: string
          id: string
          lecture: string
          tasks: NonNullable<Json>
          topic: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lecture?: string
          tasks?: NonNullable<Json>
          topic?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          lecture?: string
          tasks?: NonNullable<Json>
          topic?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_settings: {
        Row: {
          id: string
          system_prompt: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          system_prompt?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          system_prompt?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      diagnostic_quizzes: {
        Row: {
          created_at: string
          created_by: string
          deadline: string | null
          id: string
          is_active: boolean
          questions: NonNullable<Json>
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          deadline?: string | null
          id?: string
          is_active?: boolean
          questions?: NonNullable<Json>
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          deadline?: string | null
          id?: string
          is_active?: boolean
          questions?: NonNullable<Json>
          title?: string
        }
        Relationships: []
      }
      diagnostic_responses: {
        Row: {
          answers: NonNullable<Json>
          created_at: string
          follow_up_tasks: Json | null
          id: string
          quiz_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          created_at?: string
          follow_up_tasks?: Json | null
          id?: string
          quiz_id: string
          user_id: string
        }
        Update: {
          answers?: NonNullable<Json>
          created_at?: string
          follow_up_tasks?: Json | null
          id?: string
          quiz_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diagnostic_responses_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "diagnostic_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      explain_conversations: {
        Row: {
          created_at: string
          id: string
          messages: NonNullable<Json>
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          messages?: NonNullable<Json>
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      poll_options: {
        Row: {
          id: string
          option_text: string
          poll_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          option_text: string
          poll_id: string
          sort_order?: number
        }
        Update: {
          id?: string
          option_text?: string
          poll_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      poll_votes: {
        Row: {
          created_at: string
          free_text: string | null
          id: string
          option_id: string
          poll_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          free_text?: string | null
          id?: string
          option_id: string
          poll_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          free_text?: string | null
          id?: string
          option_id?: string
          poll_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "polls"
            referencedColumns: ["id"]
          },
        ]
      }
      polls: {
        Row: {
          allow_free_text: boolean
          created_at: string
          created_by: string
          deadline: string | null
          id: string
          is_active: boolean
          question: string
        }
        ComputedFields: never
        Insert: {
          allow_free_text?: boolean
          created_at?: string
          created_by: string
          deadline?: string | null
          id?: string
          is_active?: boolean
          question: string
        }
        Update: {
          allow_free_text?: boolean
          created_at?: string
          created_by?: string
          deadline?: string | null
          id?: string
          is_active?: boolean
          question?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      question_replies: {
        Row: {
          created_at: string
          id: string
          message_text: string
          question_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message_text: string
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message_text?: string
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_replies_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "questions"
            referencedColumns: ["id"]
          },
        ]
      }
      questions: {
        Row: {
          ai_answers: Json | null
          ai_questions: Json | null
          ai_topic: string | null
          created_at: string
          id: string
          question_text: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_answers?: Json | null
          ai_questions?: Json | null
          ai_topic?: string | null
          created_at?: string
          id?: string
          question_text: string
          user_id: string
        }
        Update: {
          ai_answers?: Json | null
          ai_questions?: Json | null
          ai_topic?: string | null
          created_at?: string
          id?: string
          question_text?: string
          user_id?: string
        }
        Relationships: []
      }
      task_difficulty_ratings: {
        Row: {
          created_at: string
          difficulty: string
          id: string
          quiz_id: string
          task_index: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty: string
          id?: string
          quiz_id: string
          task_index: number
          user_id: string
        }
        Update: {
          created_at?: string
          difficulty?: string
          id?: string
          quiz_id?: string
          task_index?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_difficulty_ratings_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "diagnostic_quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      turing_assignments: {
        Row: {
          created_at: string
          display_name: string | null
          grp: string
          id: string
          pair_id: string | null
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          grp: string
          id?: string
          pair_id?: string | null
          session_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          grp?: string
          id?: string
          pair_id?: string | null
          session_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turing_assignments_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "turing_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      turing_guest_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          pair_id: string
          participant_id: string
          test_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          pair_id: string
          participant_id: string
          test_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          pair_id?: string
          participant_id?: string
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turing_guest_messages_participant_id_fkey"
            columns: ["participant_id"]
            isOneToOne: false
            referencedRelation: "turing_guests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "turing_guest_messages_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "turing_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      turing_guests: {
        Row: {
          created_at: string
          grp: string | null
          guess: string | null
          guessed_at: string | null
          id: string
          name: string
          pair_id: string | null
          test_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grp?: string | null
          guess?: string | null
          guessed_at?: string | null
          id?: string
          name: string
          pair_id?: string | null
          test_id: string
          token: string
        }
        Update: {
          created_at?: string
          grp?: string | null
          guess?: string | null
          guessed_at?: string | null
          id?: string
          name?: string
          pair_id?: string | null
          test_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "turing_guests_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "turing_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      turing_messages: {
        Row: {
          content: string
          created_at: string
          id: string
          pair_id: string
          sender_id: string
          sender_name: string | null
          session_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          pair_id: string
          sender_id: string
          sender_name?: string | null
          session_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          pair_id?: string
          sender_id?: string
          sender_name?: string | null
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "turing_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "turing_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      turing_sessions: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          started_by: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          started_by: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          started_by?: string
          updated_at?: string
        }
        Relationships: []
      }
      turing_tests: {
        Row: {
          bot_context: string
          created_at: string
          created_by: string
          id: string
          message_limit: number
          status: string
        }
        ComputedFields: never
        Insert: {
          bot_context?: string
          created_at?: string
          created_by: string
          id?: string
          message_limit?: number
          status?: string
        }
        Update: {
          bot_context?: string
          created_at?: string
          created_by?: string
          id?: string
          message_limit?: number
          status?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      poll_results: {
        Args: { p_poll_ids: string[] }
        Returns: {
          free_text: string
          mine: boolean
          option_id: string
          poll_id: string
        }[]
      }
      turing_admin: {
        Args: { p_action: string; p_test?: string }
        Returns: Json
      }
      turing_guest: {
        Args: {
          p_action: string
          p_content?: string
          p_name?: string
          p_test: string
          p_token?: string
        }
        Returns: Json
      }
      turing_is_pair_member: {
        Args: { _pair_id: string; _user_id: string }
        Returns: boolean
      }
      turing_set_context: {
        Args: { p_context: string; p_test: string }
        Returns: Json
      }
      turing_set_limit: {
        Args: { p_limit: number; p_test: string }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user" | "att_user"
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
      app_role: ["admin", "user", "att_user"],
    },
  },
} as const
