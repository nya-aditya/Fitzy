import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, getUserFriendlyErrorMessage } from '@/lib/api';
import type { Goal } from '@/lib/goals';
import { fetchOnboardingStatus } from '@/lib/onboarding';
import type { Profile } from '@/lib/profile';

export type OnboardingStatus = 'idle' | 'loading' | 'incomplete' | 'complete' | 'error';

export interface OnboardingContextValue {
  status: OnboardingStatus;
  profile: Profile | null;
  activeGoal: Goal | null;
  error: string | null;
  refreshOnboarding: () => Promise<void>;
  markOnboardingComplete: (profile: Profile, activeGoal: Goal) => void;
}

const OnboardingContext = createContext<OnboardingContextValue | null>(null);

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const { status: authStatus } = useAuth();
  const [status, setStatus] = useState<OnboardingStatus>('idle');
  const [profile, setProfile] = useState<Profile | null>(null);
  const [activeGoal, setActiveGoal] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refreshOnboarding = useCallback(async () => {
    setStatus('loading');
    setError(null);

    try {
      const result = await fetchOnboardingStatus();
      setProfile(result.profile);
      setActiveGoal(result.activeGoal);
      setStatus(result.isComplete ? 'complete' : 'incomplete');
    } catch (err) {
      // 401 is handled centrally by AuthContext.onUnauthorized -> logs out user.
      if (err instanceof ApiError && err.status === 401) {
        return;
      }

      setError(getUserFriendlyErrorMessage(err));
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') {
      void refreshOnboarding();
      return;
    }

    setProfile(null);
    setActiveGoal(null);
    setError(null);
    setStatus('idle');
  }, [authStatus, refreshOnboarding]);

  const markOnboardingComplete = useCallback((savedProfile: Profile, savedGoal: Goal) => {
    setProfile(savedProfile);
    setActiveGoal(savedGoal);
    setError(null);
    setStatus('complete');
  }, []);

  const value = useMemo<OnboardingContextValue>(
    () => ({
      status,
      profile,
      activeGoal,
      error,
      refreshOnboarding,
      markOnboardingComplete,
    }),
    [status, profile, activeGoal, error, refreshOnboarding, markOnboardingComplete],
  );

  return <OnboardingContext.Provider value={value}>{children}</OnboardingContext.Provider>;
}

export function useOnboarding(): OnboardingContextValue {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
