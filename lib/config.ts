/**
 * Reads the configurable backend API base URL from Expo's public env vars.
 * Never hardcodes localhost because physical phones treat localhost as the phone itself.
 *
 * Configure EXPO_PUBLIC_API_URL in `.env` (see `.env.example`).
 */
export function getApiBaseUrl(): string {
  const raw = process.env.EXPO_PUBLIC_API_URL?.trim();

  if (!raw || raw.includes('<YOUR_MAC_LAN_IP>')) {
    throw new Error(
      'EXPO_PUBLIC_API_URL is not configured. Copy .env.example to .env and set your backend URL.',
    );
  }

  return raw.replace(/\/+$/, '');
}
