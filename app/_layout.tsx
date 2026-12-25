import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { OnboardingProvider, useOnboarding } from '@/context/OnboardingContext';

function RootNavigator() {
  const { status: authStatus, signOut } = useAuth();
  const {
    status: onboardingStatus,
    error: onboardingError,
    refreshOnboarding,
  } = useOnboarding();

  const isAuthenticated = authStatus === 'authenticated';
  const isCheckingOnboarding =
    isAuthenticated && (onboardingStatus === 'idle' || onboardingStatus === 'loading');

  if (authStatus === 'loading' || isCheckingOnboarding) {
    return (
      <View style={styles.stateContainer}>
        <ActivityIndicator size="large" color="#10B981" />
        <Text style={styles.stateSubtitle}>
          {isCheckingOnboarding ? 'Loading your Fitzy plan…' : 'Checking session…'}
        </Text>
      </View>
    );
  }

  if (isAuthenticated && onboardingStatus === 'error') {
    return (
      <View style={styles.stateContainer}>
        <Text style={styles.errorTitle}>Couldn&apos;t load your profile</Text>
        <Text style={styles.stateSubtitle}>
          {onboardingError ?? 'Check your connection and try again.'}
        </Text>
        <Pressable style={styles.retryButton} onPress={() => void refreshOnboarding()}>
          <Text style={styles.retryButtonText}>RETRY</Text>
        </Pressable>
        <Pressable style={styles.signOutButton} onPress={() => void signOut()}>
          <Text style={styles.signOutButtonText}>Log out</Text>
        </Pressable>
      </View>
    );
  }

  const isOnboardingComplete = isAuthenticated && onboardingStatus === 'complete';
  const needsOnboarding = isAuthenticated && onboardingStatus === 'incomplete';

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#08090C' },
      }}
    >
      <Stack.Protected guard={!isAuthenticated}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
      </Stack.Protected>

      <Stack.Protected guard={needsOnboarding}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>

      <Stack.Protected guard={isOnboardingComplete}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <OnboardingProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </OnboardingProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  stateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    backgroundColor: '#08090C',
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 8,
    textAlign: 'center',
  },
  stateSubtitle: {
    marginTop: 14,
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    marginTop: 24,
    backgroundColor: '#10B981',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 32,
  },
  retryButtonText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.6,
    color: '#08090C',
  },
  signOutButton: {
    marginTop: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  signOutButtonText: {
    fontSize: 13,
    color: '#64748B',
  },
});
