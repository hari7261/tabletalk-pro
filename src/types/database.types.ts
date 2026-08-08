export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning'
export type KitchenStage = 'received' | 'preparing' | 'ready' | 'served' | 'cancelled'
export type PaymentStatus = 'created' | 'pending' | 'paid' | 'failed' | 'refunded'
export type PaymentLifecycleStatus = 'created' | 'pending' | 'paid' | 'failed' | 'refunded' | 'partially_refunded'
export type UserRole = 'super_admin' | 'restaurant_admin' | 'manager' | 'kitchen_staff' | 'waiter' | 'customer'

export interface Database {
  public: {
    Tables: {
      restaurants: {
        Row: {
          id: string
          slug: string
          name: string
          tagline: string | null
          address: string | null
          phone: string | null
          logo_url: string | null
          rating: number
          reviews_count: number
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          slug: string
          name: string
          tagline?: string | null
          address?: string | null
          phone?: string | null
          logo_url?: string | null
          rating?: number
          reviews_count?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          slug?: string
          name?: string
          tagline?: string | null
          address?: string | null
          phone?: string | null
          logo_url?: string | null
          rating?: number
          reviews_count?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      restaurant_settings: {
        Row: {
          restaurant_id: string
          is_open: boolean
          business_hours: string
          currency: string
          tax_rate: number
          min_order_amount: number
          service_charge_percent: number
          updated_at: string
        }
        Insert: {
          restaurant_id: string
          is_open?: boolean
          business_hours?: string
          currency?: string
          tax_rate?: number
          min_order_amount?: number
          service_charge_percent?: number
          updated_at?: string
        }
        Update: {
          restaurant_id?: string
          is_open?: boolean
          business_hours?: string
          currency?: string
          tax_rate?: number
          min_order_amount?: number
          service_charge_percent?: number
          updated_at?: string
        }
      }
      customer_profiles: {
        Row: {
          id: string
          name: string
          email: string
          phone: string | null
          avatar_url: string | null
          loyalty_points: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          name: string
          email: string
          phone?: string | null
          avatar_url?: string | null
          loyalty_points?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          email?: string
          phone?: string | null
          avatar_url?: string | null
          loyalty_points?: number
          created_at?: string
          updated_at?: string
        }
      }
      restaurant_users: {
        Row: {
          id: string
          restaurant_id: string
          user_id: string
          role: UserRole
          created_at: string
        }
        Insert: {
          id?: string
          restaurant_id: string
          user_id: string
          role?: UserRole
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          user_id?: string
          role?: UserRole
          created_at?: string
        }
      }
      tables: {
        Row: {
          id: string
          restaurant_id: string
          table_number: string
          token: string
          seats: number
          status: TableStatus
          guest_name: string | null
          is_active: boolean
          created_at: string
        }
        Insert: {
          id?: string
          restaurant_id: string
          table_number: string
          token: string
          seats?: number
          status?: TableStatus
          guest_name?: string | null
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string
          table_number?: string
          token?: string
          seats?: number
          status?: TableStatus
          guest_name?: string | null
          is_active?: boolean
          created_at?: string
        }
      }
      table_sessions: {
        Row: {
          id: string
          table_id: string
          restaurant_id: string
          session_token: string
          customer_id: string | null
          status: string
          created_at: string
          expires_at: string
        }
        Insert: {
          id?: string
          table_id: string
          restaurant_id: string
          session_token: string
          customer_id?: string | null
          status?: string
          created_at?: string
          expires_at?: string
        }
        Update: {
          id?: string
          table_id?: string
          restaurant_id?: string
          session_token?: string
          customer_id?: string | null
          status?: string
          created_at?: string
          expires_at?: string
        }
      }
      categories: {
        Row: {
          id: string
          restaurant_id: string | null
          label: string
          emoji: string
          display_order: number
          is_active: boolean
          created_at: string
        }
        Insert: {
          id: string
          restaurant_id?: string | null
          label: string
          emoji: string
          display_order?: number
          is_active?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          label?: string
          emoji?: string
          display_order?: number
          is_active?: boolean
          created_at?: string
        }
      }
      menu_items: {
        Row: {
          id: string
          restaurant_id: string | null
          category_id: string | null
          name: string
          description: string
          price: number
          image_url: string
          veg: boolean
          rating: number
          reviews_count: number
          prep_time: number
          popular: boolean
          chef_special: boolean
          is_available: boolean
          ingredients: string[]
          nutrition: Json
          created_at: string
        }
        Insert: {
          id: string
          restaurant_id?: string | null
          category_id?: string | null
          name: string
          description: string
          price: number
          image_url: string
          veg?: boolean
          rating?: number
          reviews_count?: number
          prep_time?: number
          popular?: boolean
          chef_special?: boolean
          is_available?: boolean
          ingredients?: string[]
          nutrition?: Json
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          category_id?: string | null
          name?: string
          description?: string
          price?: number
          image_url?: string
          veg?: boolean
          rating?: number
          reviews_count?: number
          prep_time?: number
          popular?: boolean
          chef_special?: boolean
          is_available?: boolean
          ingredients?: string[]
          nutrition?: Json
          created_at?: string
        }
      }
      coupons: {
        Row: {
          code: string
          restaurant_id: string | null
          discount_percent: number
          label: string
          active: boolean
          created_at: string
        }
        Insert: {
          code: string
          restaurant_id?: string | null
          discount_percent: number
          label: string
          active?: boolean
          created_at?: string
        }
        Update: {
          code?: string
          restaurant_id?: string | null
          discount_percent?: number
          label?: string
          active?: boolean
          created_at?: string
        }
      }
      orders: {
        Row: {
          id: string
          restaurant_id: string | null
          table_id: string | null
          table_number: string
          customer_id: string | null
          customer_name: string | null
          customer_phone: string | null
          subtotal: number
          tax: number
          discount: number
          grand_total: number
          payment_method: string
          payment_status: PaymentStatus
          kitchen_stage: KitchenStage
          coupon_code: string | null
          client_order_token: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          restaurant_id?: string | null
          table_id?: string | null
          table_number: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          subtotal?: number
          tax?: number
          discount?: number
          grand_total?: number
          payment_method?: string
          payment_status?: PaymentStatus
          kitchen_stage?: KitchenStage
          coupon_code?: string | null
          client_order_token?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          table_id?: string | null
          table_number?: string
          customer_id?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          subtotal?: number
          tax?: number
          discount?: number
          grand_total?: number
          payment_method?: string
          payment_status?: PaymentStatus
          kitchen_stage?: KitchenStage
          coupon_code?: string | null
          client_order_token?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          menu_item_id: string | null
          item_title: string
          unit_price: number
          quantity: number
          options_price: number
          selected_options: string[]
          note: string | null
          line_total: number
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          menu_item_id?: string | null
          item_title: string
          unit_price: number
          quantity: number
          options_price?: number
          selected_options?: string[]
          note?: string | null
          line_total: number
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          menu_item_id?: string | null
          item_title?: string
          unit_price?: number
          quantity?: number
          options_price?: number
          selected_options?: string[]
          note?: string | null
          line_total?: number
          created_at?: string
        }
      }
      payments: {
        Row: {
          id: string
          order_id: string | null
          restaurant_id: string | null
          user_id: string | null
          provider: string
          provider_order_id: string
          provider_payment_id: string | null
          amount: number
          currency: string
          status: PaymentLifecycleStatus
          signature_verified: boolean
          metadata: Json
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          order_id?: string | null
          restaurant_id?: string | null
          user_id?: string | null
          provider?: string
          provider_order_id: string
          provider_payment_id?: string | null
          amount: number
          currency?: string
          status?: PaymentLifecycleStatus
          signature_verified?: boolean
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_id?: string | null
          restaurant_id?: string | null
          user_id?: string | null
          provider?: string
          provider_order_id?: string
          provider_payment_id?: string | null
          amount?: number
          currency?: string
          status?: PaymentLifecycleStatus
          signature_verified?: boolean
          metadata?: Json
          created_at?: string
          updated_at?: string
        }
      }
      reviews: {
        Row: {
          id: string
          restaurant_id: string | null
          order_id: string | null
          customer_id: string | null
          customer_name: string
          rating: number
          food_quality_rating: number | null
          service_rating: number | null
          text: string
          created_at: string
        }
        Insert: {
          id?: string
          restaurant_id?: string | null
          order_id?: string | null
          customer_id?: string | null
          customer_name: string
          rating: number
          food_quality_rating?: number | null
          service_rating?: number | null
          text: string
          created_at?: string
        }
        Update: {
          id?: string
          restaurant_id?: string | null
          order_id?: string | null
          customer_id?: string | null
          customer_name?: string
          rating?: number
          food_quality_rating?: number | null
          service_rating?: number | null
          text?: string
          created_at?: string
        }
      }
    }
  }
}
