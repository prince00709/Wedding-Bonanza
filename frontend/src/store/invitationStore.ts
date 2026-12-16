import { create } from 'zustand'
import type { Invitation } from '../types/invitation'
import { fetchInvitation } from '../lib/api'

interface InvitationState {
  invitation: Invitation | null
  loading: boolean
  error: string | null
  load: (slug: string, opts?: { preview?: boolean; token?: string }) => Promise<void>
  clear: () => void
}

export const useInvitationStore = create<InvitationState>((set) => ({
  invitation: null,
  loading: false,
  error: null,
  load: async (slug, opts) => {
    set({ loading: true, error: null })
    try {
      const invitation = await fetchInvitation(slug, opts)
      set({ invitation, loading: false })
    } catch {
      set({
        invitation: null,
        loading: false,
        error: 'Unable to load this invitation. Please check the link.',
      })
    }
  },
  clear: () => set({ invitation: null, error: null, loading: false }),
}))
