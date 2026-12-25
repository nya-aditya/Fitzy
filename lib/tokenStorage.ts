import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const AUTH_TOKEN_KEY = 'fitzy_auth_token';

// expo-secure-store is native-only (iOS Keychain / Android Keystore).
// Keep an in-memory fallback strictly for web previews so imports never crash.
let webMemoryToken: string | null = null;

function isNativeSecureStoreAvailable(): boolean {
  return Platform.OS === 'ios' || Platform.OS === 'android';
}

export async function getStoredToken(): Promise<string | null> {
  if (!isNativeSecureStoreAvailable()) {
    return webMemoryToken;
  }

  try {
    return await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function setStoredToken(token: string): Promise<void> {
  if (!isNativeSecureStoreAvailable()) {
    webMemoryToken = token;
    return;
  }

  await SecureStore.setItemAsync(AUTH_TOKEN_KEY, token);
}

export async function removeStoredToken(): Promise<void> {
  if (!isNativeSecureStoreAvailable()) {
    webMemoryToken = null;
    return;
  }

  try {
    await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
  } catch {
    // Clearing a missing/invalidated key should not block logout.
  }
}
