import { create } from 'zustand'

interface OnboardingState {
  complete: boolean
  setComplete: (complete: boolean) => void
}

export const useOnboardingStore = create<OnboardingState>((set) => ({
  complete: false,
  setComplete: (complete) => set({ complete }),
}))
