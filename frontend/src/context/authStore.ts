import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { supabase } from '../lib/supabase'
import type { Profile, UserRole } from '../types'

interface AuthState {
  profile: Profile | null
  role: UserRole | null
  isLoading: boolean
  isAuthenticated: boolean
  setProfile: (profile: Profile | null) => void
  signOut: () => Promise<void>
  fetchProfile: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      profile: null,
      role: null,
      isLoading: false,
      isAuthenticated: false,

      setProfile: (profile) => set({
        profile,
        role: profile?.role ?? null,
        isAuthenticated: !!profile,
      }),

      fetchProfile: async () => {
        set({ isLoading: true })
        try {
          const { data: { session } } = await supabase.auth.getSession()
          if (!session?.user) { set({ profile: null, role: null, isAuthenticated: false, isLoading: false }); return }

          const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', session.user.id)
            .single()

          if (error || !data) {
            set({ profile: null, role: null, isAuthenticated: false })
          } else {
            set({ profile: data, role: data.role, isAuthenticated: true })
          }
        } finally {
          set({ isLoading: false })
        }
      },

      signOut: async () => {
        await supabase.auth.signOut()
        set({ profile: null, role: null, isAuthenticated: false })
        window.location.href = '/signin'
      },
    }),
    { name: 'pulse-auth', partialize: (s) => ({ profile: s.profile, role: s.role, isAuthenticated: s.isAuthenticated }) }
  )
)
