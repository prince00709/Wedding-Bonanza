export interface CoupleDetail {
  id: number
  invitation_id: number
  bride_first_name?: string | null
  bride_last_name?: string | null
  bride_full_name: string
  bride_bio?: string | null
  bride_photo?: string | null
  groom_first_name?: string | null
  groom_last_name?: string | null
  groom_full_name: string
  groom_bio?: string | null
  groom_photo?: string | null
  couple_story?: string | null
}

export interface FamilyDetail {
  id: number
  invitation_id: number
  side: 'bride' | 'groom'
  role: string
  name: string
  description?: string | null
  photo?: string | null
  sort_order: number
}

export interface WeddingEvent {
  id: number
  invitation_id: number
  title: string
  description?: string | null
  event_date?: string | null
  start_time?: string | null
  end_time?: string | null
  venue_name?: string | null
  venue_address?: string | null
  map_url?: string | null
  dress_code?: string | null
  icon?: string | null
  sort_order: number
}

export interface Venue {
  id: number
  invitation_id: number
  name: string
  address?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  postal_code?: string | null
  latitude?: number | null
  longitude?: number | null
  map_embed_url?: string | null
  map_link?: string | null
  description?: string | null
  image?: string | null
}

export interface GalleryItem {
  id: number
  invitation_id: number
  title?: string | null
  image_path: string
  caption?: string | null
  category?: string | null
  sort_order: number
}

export interface Contact {
  id: number
  invitation_id: number
  label: string
  name: string
  phone?: string | null
  email?: string | null
  whatsapp?: string | null
  sort_order: number
}

export interface ThemeSetting {
  id: number
  invitation_id: number
  ring_instruction_text: string
  card_headline: string
  hall_ambiance: string
  particle_intensity: number
  enable_audio: boolean
  custom_css?: string | null
}

export interface Invitation {
  id: number
  uuid: string
  slug: string
  title: string
  status: string
  wedding_date?: string | null
  wedding_time?: string | null
  invitation_message?: string | null
  closing_message?: string | null
  cover_image?: string | null
  music_url?: string | null
  music_enabled: boolean
  primary_color: string
  accent_color: string
  couple?: CoupleDetail | null
  family: FamilyDetail[]
  events: WeddingEvent[]
  venues: Venue[]
  gallery: GalleryItem[]
  contacts: Contact[]
  theme?: ThemeSetting | null
}

export interface ApiResponse<T> {
  data: T
  message: string
}

export type ScenePhase =
  | 'CALL_INCOMING'
  | 'INITIAL'
  | 'RING_SELECTED'
  | 'BOX_OPENING'
  | 'CARD_REVEALED'
  | 'CARD_SELECTED'
  | 'HALL_ENTERING'
  | 'STAGE_REVEAL'
  | 'INVITATION_COMPLETE'
