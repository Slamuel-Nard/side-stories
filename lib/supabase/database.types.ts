export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      artifacts: {
        Row: {
          display_order: number
          id: string
          image_url: string | null
          name: string
          quest: string
          relic_title: string
          type: string
        }
        Insert: {
          display_order?: number
          id: string
          image_url?: string | null
          name: string
          quest: string
          relic_title?: string
          type: string
        }
        Update: {
          display_order?: number
          id?: string
          image_url?: string | null
          name?: string
          quest?: string
          relic_title?: string
          type?: string
        }
        Relationships: []
      }
      alpha_stories: {
        Row: {
          artifact_id: string
          created_at: string
          event: string | null
          id: string
          instagram_handle: string | null
          message_to_future_holders: string | null
          next_destination: string | null
          photo_path: string | null
          story: string
          traveler_name: string | null
        }
        Insert: {
          artifact_id: string
          created_at?: string
          event?: string | null
          id?: string
          instagram_handle?: string | null
          message_to_future_holders?: string | null
          next_destination?: string | null
          photo_path?: string | null
          story: string
          traveler_name?: string | null
        }
        Update: {
          artifact_id?: string
          created_at?: string
          event?: string | null
          id?: string
          instagram_handle?: string | null
          message_to_future_holders?: string | null
          next_destination?: string | null
          photo_path?: string | null
          story?: string
          traveler_name?: string | null
        }
        Relationships: []
      }
      alpha_story_echoes: {
        Row: {
          artifact_id: string
          created_at: string
          echo: string
          id: string
          keeper_label: string | null
          keeper_story_id: string
          story_id: string
        }
        Insert: {
          artifact_id: string
          created_at?: string
          echo: string
          id?: string
          keeper_label?: string | null
          keeper_story_id: string
          story_id: string
        }
        Update: {
          artifact_id?: string
          created_at?: string
          echo?: string
          id?: string
          keeper_label?: string | null
          keeper_story_id?: string
          story_id?: string
        }
        Relationships: []
      }
      story_echoes: {
        Row: {
          artifact_id: string
          created_at: string
          echo: string
          id: string
          keeper_label: string | null
          keeper_story_id: string
          story_id: string
        }
        Insert: {
          artifact_id: string
          created_at?: string
          echo: string
          id?: string
          keeper_label?: string | null
          keeper_story_id: string
          story_id: string
        }
        Update: {
          artifact_id?: string
          created_at?: string
          echo?: string
          id?: string
          keeper_label?: string | null
          keeper_story_id?: string
          story_id?: string
        }
        Relationships: []
      }
      stories: {
        Row: {
          artifact_id: string
          created_at: string
          event: string | null
          id: string
          instagram_handle: string | null
          message_to_future_holders: string | null
          next_destination: string | null
          photo_path: string | null
          story: string
          traveler_name: string | null
        }
        Insert: {
          artifact_id: string
          created_at?: string
          event?: string | null
          id?: string
          instagram_handle?: string | null
          message_to_future_holders?: string | null
          next_destination?: string | null
          photo_path?: string | null
          story: string
          traveler_name?: string | null
        }
        Update: {
          artifact_id?: string
          created_at?: string
          event?: string | null
          id?: string
          instagram_handle?: string | null
          message_to_future_holders?: string | null
          next_destination?: string | null
          photo_path?: string | null
          story?: string
          traveler_name?: string | null
        }
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: {
      submit_alpha_story: {
        Args: {
          p_artifact_id: string
          p_event: string | null
          p_fingerprint: string
          p_instagram_handle: string | null
          p_keeper_code_hash: string
          p_keeper_label: string | null
          p_message_to_future_holders: string | null
          p_next_destination: string | null
          p_photo_path: string | null
          p_story: string
          p_traveler_name: string | null
        }
        Returns: string
      }
      submit_story: {
        Args: {
          p_artifact_id: string
          p_event: string | null
          p_fingerprint: string
          p_instagram_handle: string | null
          p_keeper_code_hash: string
          p_keeper_label: string | null
          p_message_to_future_holders: string | null
          p_next_destination: string | null
          p_photo_path: string | null
          p_story: string
          p_traveler_name: string | null
        }
        Returns: string
      }
      submit_keeper_echo: {
        Args: {
          p_artifact_id: string
          p_code_hash: string
          p_echo: string
          p_fingerprint: string
          p_scope: string
          p_story_id: string
        }
        Returns: string
      }
      deactivate_sms_subscription: {
        Args: {
          p_artifact_id: string
          p_phone_hash: string
          p_scope: string
        }
        Returns: undefined
      }
      get_sms_notification_recipients: {
        Args: {
          p_artifact_id: string
          p_scope: string
        }
        Returns: {
          phone_ciphertext: string
          subscription_id: string
        }[]
      }
      record_sms_notification: {
        Args: {
          p_subscription_id: string
        }
        Returns: undefined
      }
      upsert_sms_subscription: {
        Args: {
          p_artifact_id: string
          p_fingerprint: string
          p_phone_ciphertext: string
          p_phone_hash: string
          p_scope: string
          p_unsubscribe_token_hash: string
        }
        Returns: string
      }
      verify_keeper_code: {
        Args: {
          p_artifact_id: string
          p_code_hash: string
          p_scope: string
        }
        Returns: boolean
      }
    }
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
