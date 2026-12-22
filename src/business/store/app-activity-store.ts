import { create } from 'zustand'

type AppActivityStore = {
  isAppActive: boolean
  setAppActivity: (params: { isAppActive: boolean }) => void
}

export const useAppActivityStore = create<AppActivityStore>()((set) => ({
  isAppActive: true,
  setAppActivity: (params: { isAppActive: boolean }) => {
    const { isAppActive } = params
    set({ isAppActive })
  },
}))
