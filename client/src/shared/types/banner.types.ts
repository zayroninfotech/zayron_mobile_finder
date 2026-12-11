// # Banner Types
// Dynamic banner types for SuperAdmin

export interface Banner {
  id: string
  title: string
  message: string
  background_color: string
  text_color: string
  is_active: boolean
  start_date: string | null
  end_date: string | null
  created_at: string
  updated_at: string
}

export interface BannerCreateRequest {
  title: string
  message: string
  background_color: string
  text_color: string
  is_active: boolean
  start_date?: string | null
  end_date?: string | null
}

export interface BannerUpdateRequest extends Partial<BannerCreateRequest> {
  id: string
}
