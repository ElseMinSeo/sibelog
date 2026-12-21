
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
            "categories": {
                  Row: {
                    "created_at": string,"day_exposure": number,"id": number,"name": string,"night_exposure": number,"parent_id": number | null,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"day_exposure"?: number,"id"?: never,"name": string,"night_exposure"?: number,"parent_id"?: number | null,"sort_order"?: number
                  }
                  Update: {
                    "created_at"?: string,"day_exposure"?: number,"id"?: never,"name"?: string,"night_exposure"?: number,"parent_id"?: number | null,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"pair_comparisons": {
                  Row: {
                    "answered_at": string | null,"created_at": string,"id": number,"review_a_id": number,"review_b_id": number,"score_a_snapshot": number | null,"score_b_snapshot": number | null,"user_id": string,"winner": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"created_at"?: string,"id"?: never,"review_a_id": number,"review_b_id": number,"score_a_snapshot"?: number | null,"score_b_snapshot"?: number | null,"user_id": string,"winner"?: string | null
                  }
                  Update: {
                    "answered_at"?: string | null,"created_at"?: string,"id"?: never,"review_a_id"?: number,"review_b_id"?: number,"score_a_snapshot"?: number | null,"score_b_snapshot"?: number | null,"user_id"?: string,"winner"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "pair_comparisons_review_a_id_fkey"
      columns: ["review_a_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pair_comparisons_review_b_id_fkey"
      columns: ["review_b_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "pair_comparisons_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"receipts": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"dedupe_key": string | null,"id": number,"image_dhash": unknown,"image_path": string | null,"image_sha256": string,"name_found": boolean | null,"reject_reason": string | null,"review_id": number,"status": string,"user_id": string,"visit_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"dedupe_key"?: string | null,"id"?: never,"image_dhash"?: unknown,"image_path"?: string | null,"image_sha256": string,"name_found"?: boolean | null,"reject_reason"?: string | null,"review_id": number,"status"?: string,"user_id": string,"visit_date"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"dedupe_key"?: string | null,"id"?: never,"image_dhash"?: unknown,"image_path"?: string | null,"image_sha256"?: string,"name_found"?: boolean | null,"reject_reason"?: string | null,"review_id"?: number,"status"?: string,"user_id"?: string,"visit_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "receipts_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "receipts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"id": number,"reason": string,"reporter_id": string | null,"status": string,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"reason": string,"reporter_id"?: string | null,"status"?: string,"target_id": string,"target_type": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"reason"?: string,"reporter_id"?: string | null,"status"?: string,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_scores": {
                  Row: {
                    "bayesian_score": number | null,"dist_0": number,"dist_1": number,"dist_2": number,"dist_3": number,"dist_4": number,"dist_5": number,"raw_mean": number | null,"restaurant_id": number,"review_count": number,"revisit_rate": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bayesian_score"?: number | null,"dist_0"?: number,"dist_1"?: number,"dist_2"?: number,"dist_3"?: number,"dist_4"?: number,"dist_5"?: number,"raw_mean"?: number | null,"restaurant_id": number,"review_count"?: number,"revisit_rate"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "bayesian_score"?: number | null,"dist_0"?: number,"dist_1"?: number,"dist_2"?: number,"dist_3"?: number,"dist_4"?: number,"dist_5"?: number,"raw_mean"?: number | null,"restaurant_id"?: number,"review_count"?: number,"revisit_rate"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_scores_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: true
      referencedRelation: "restaurant_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_scores_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: true
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurant_views": {
                  Row: {
                    "restaurant_id": number,"view_count": number,"view_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "restaurant_id": number,"view_count"?: number,"view_date": string
                  }
                  Update: {
                    "restaurant_id"?: number,"view_count"?: number,"view_date"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurant_views_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurant_views_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    }
                  ]
                },"restaurants": {
                  Row: {
                    "address": string,"branch_of": string | null,"business_status": string,"category_id": number,"created_at": string,"created_by": string | null,"district": string,"id": number,"is_hidden": boolean,"lat": number | null,"license_no": string | null,"lng": number | null,"merged_into": number | null,"name": string,"price_band": number | null,"region": string,"slug": string,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address": string,"branch_of"?: string | null,"business_status"?: string,"category_id": number,"created_at"?: string,"created_by"?: string | null,"district": string,"id"?: never,"is_hidden"?: boolean,"lat"?: number | null,"license_no"?: string | null,"lng"?: number | null,"merged_into"?: number | null,"name": string,"price_band"?: number | null,"region": string,"slug"?: string,"source"?: string
                  }
                  Update: {
                    "address"?: string,"branch_of"?: string | null,"business_status"?: string,"category_id"?: number,"created_at"?: string,"created_by"?: string | null,"district"?: string,"id"?: never,"is_hidden"?: boolean,"lat"?: number | null,"license_no"?: string | null,"lng"?: number | null,"merged_into"?: number | null,"name"?: string,"price_band"?: number | null,"region"?: string,"slug"?: string,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "restaurants_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "restaurant_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "restaurants_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    }
                  ]
                },"review_tags": {
                  Row: {
                    "review_id": number,"tag_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "review_id": number,"tag_id": number
                  }
                  Update: {
                    "review_id"?: number,"tag_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_tags_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_tags_tag_id_fkey"
      columns: ["tag_id"]
isOneToOne: false
      referencedRelation: "tags"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"dwell_ms": number,"id": number,"is_hidden": boolean,"is_valid": boolean,"receipt_verified": boolean,"restaurant_id": number,"revisit_intent": boolean | null,"taste_score": number,"updated_at": string,"user_id": string,"value_score": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"dwell_ms": number,"id"?: never,"is_hidden"?: boolean,"is_valid": boolean,"receipt_verified"?: boolean,"restaurant_id": number,"revisit_intent"?: boolean | null,"taste_score": number,"updated_at"?: string,"user_id": string,"value_score"?: number | null
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"dwell_ms"?: number,"id"?: never,"is_hidden"?: boolean,"is_valid"?: boolean,"receipt_verified"?: boolean,"restaurant_id"?: number,"revisit_intent"?: boolean | null,"taste_score"?: number,"updated_at"?: string,"user_id"?: string,"value_score"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurant_list"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_restaurant_id_fkey"
      columns: ["restaurant_id"]
isOneToOne: false
      referencedRelation: "restaurants"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"reward_unlocks": {
                  Row: {
                    "reward": string,"unlocked_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "reward": string,"unlocked_at"?: string,"user_id": string
                  }
                  Update: {
                    "reward"?: string,"unlocked_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reward_unlocks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"score_priors": {
                  Row: {
                    "category_id": number | null,"mean": number,"review_count": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: number | null,"mean": number,"review_count": number,"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: number | null,"mean"?: number,"review_count"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "score_priors_category_id_fkey"
      columns: ["category_id"]
isOneToOne: true
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"tags": {
                  Row: {
                    "axis": string,"category_id": number | null,"id": number,"is_reason": boolean,"label": string,"polarity": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "axis": string,"category_id"?: number | null,"id"?: never,"is_reason"?: boolean,"label": string,"polarity": string,"sort_order"?: number
                  }
                  Update: {
                    "axis"?: string,"category_id"?: number | null,"id"?: never,"is_reason"?: boolean,"label"?: string,"polarity"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "tags_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                },"tier_history": {
                  Row: {
                    "created_at": string,"from_tier": number,"id": number,"reason": string,"to_tier": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"from_tier": number,"id"?: never,"reason": string,"to_tier": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"from_tier"?: number,"id"?: never,"reason"?: string,"to_tier"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tier_history_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "users"
      referencedColumns: ["id"]
    }
                  ]
                },"users": {
                  Row: {
                    "created_at": string,"id": string,"login_provider": string | null,"nickname": string,"nickname_changed_at": string | null,"tier": number,"valid_review_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id": string,"login_provider"?: string | null,"nickname": string,"nickname_changed_at"?: string | null,"tier"?: number,"valid_review_count"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"login_provider"?: string | null,"nickname"?: string,"nickname_changed_at"?: string | null,"tier"?: number,"valid_review_count"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "browse_counts": {
                  Row: {
                    "district": string | null,"kind": string | null,"name": string | null,"restaurant_count": number | null,"sort_order": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"restaurant_list": {
                  Row: {
                    "address": string,"bayesian_score": number | null,"business_status": string,"category_id": number,"category_name": string,"created_at": string,"district": string,"id": number,"name": string,"price_band": number | null,"region": string,"review_count": number | null,"slug": string,"source": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "restaurants_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "am_i_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"answer_pair":
{ Args: { "p_pair_id": number,"p_user_id": string,"p_winner": string }; Returns: boolean
                           },
"ask_pair":
{ Args: { "p_review_id": number,"p_user_id": string }; Returns: {
              "a_name": string,"b_name": string,"pair_id": number
            }[]
                           },
"delete_user_reviews":
{ Args: { "p_bayes_c": number,"p_user_id": string }; Returns: number
                           },
"duplicate_candidates":
{ Args: { "p_district": string,"p_limit"?: number,"p_name": string }; Returns: {
              "address": string,"id": number,"name": string,"slug": string
            }[]
                           },
"home_candidates":
{ Args: { "p_per_category"?: number }; Returns: {
              "bayesian_score": number,"business_status": string,"category_name": string,"district": string,"id": number,"name": string,"price_band": number,"rated": boolean,"region": string,"review_count": number,"slug": string,"top_category_id": number
            }[]
                           },
"import_public_restaurants":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"merge_restaurants":
{ Args: { "p_bayes_c": number,"p_source": number,"p_target": number }; Returns: undefined
                           },
"my_impact":
{ Args: { "p_days": number,"p_user_id": string }; Returns: {
              "name": string,"restaurant_id": number,"slug": string,"views": number
            }[]
                           },
"receipt_flags":
{ Args: { "p_date_gap_days": number,"p_far_km": number,"p_ids": (number)[],"p_new_count": number,"p_new_hours": number,"p_same_day": number,"p_similar_bits": number }; Returns: {
              "flags": (string)[],"receipt_id": number
            }[]
                           },
"recompute_restaurant_score":
{ Args: { "p_bayes_c": number,"p_restaurant_id": number }; Returns: undefined
                           },
"record_view":
{ Args: { "p_restaurant_id": number,"p_viewer": string }; Returns: undefined
                           },
"refresh_score_priors":
{ Args: { "p_bayes_c": number }; Returns: number
                           },
"restaurant_tag_counts":
{ Args: { "p_restaurant_id": number }; Returns: {
              "axis": string,"count": number,"label": string,"polarity": string,"tag_id": number
            }[]
                           },
"save_review":
{ Args: { "p_bayes_c": number,"p_comment": string,"p_dwell_ms": number,"p_is_valid": boolean,"p_restaurant_id": number,"p_revisit_intent": boolean,"p_tag_ids": (number)[],"p_taste_score": number,"p_user_id": string,"p_value_score": number }; Returns: number
                           },
"set_user_tier":
{ Args: { "p_from": number,"p_reason": string,"p_to": number,"p_user_id": string }; Returns: boolean
                           },
"taste_match_places":
{ Args: { "p_limit": number,"p_min_score": number,"p_peer_ids": (string)[],"p_user_id": string }; Returns: {
              "name": string,"peers": number,"region": string,"restaurant_id": number,"slug": string
            }[]
                           },
"taste_matches":
{ Args: { "p_limit": number,"p_min_reviews": number,"p_top_tags": number,"p_user_id": string }; Returns: {
              "nickname": string,"similarity": number,"tier": number,"user_id": string
            }[]
                           },
"taste_saltiness":
{ Args: { "p_user_id": string }; Returns: {
              "category_name": string,"places": number,"saltiness": number,"top_category_id": number
            }[]
                           },
"tier_stats":
{ Args: { "p_pair_window": number,"p_user_ids": (string)[] }; Returns: {
              "categories": number,"five_ratio": number,"max_score_ratio": number,"pair_consistency": number,"pair_count": number,"price_bands": number,"reviews": number,"score_values": number,"tier": number,"user_id": string,"weeks": number
            }[]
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
            
          }
        }
} as const
