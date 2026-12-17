/** Public runtime config. Every value must be set in .env.local; a missing value throws at load time. */
export function requireEnv(name: string, value: string | undefined): string {
  if (value === undefined || value.trim() === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

export function requireInt(name: string, value: string | undefined): number {
  const parsed = Number(requireEnv(name, value));
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Environment variable ${name} must be a positive integer`);
  }
  return parsed;
}

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

export interface AppConfig {
  apiBaseUrl: string;
  phoneCountryCode: string;
  pinMinLength: number;
  pinMaxLength: number;
  /** Longest browser recording, in seconds. */
  recordMaxSeconds: number;
  /** Rows per page for every list. */
  pageSize: number;
  firebase: FirebaseWebConfig;
}

export function loadConfig(): AppConfig {
  // NEXT_PUBLIC_* must be referenced literally so Next.js can inline it at build time.
  return {
    apiBaseUrl: requireEnv("NEXT_PUBLIC_API_BASE_URL", process.env.NEXT_PUBLIC_API_BASE_URL),
    phoneCountryCode: requireEnv("NEXT_PUBLIC_PHONE_COUNTRY_CODE", process.env.NEXT_PUBLIC_PHONE_COUNTRY_CODE),
    pinMinLength: requireInt("NEXT_PUBLIC_PIN_MIN_LENGTH", process.env.NEXT_PUBLIC_PIN_MIN_LENGTH),
    pinMaxLength: requireInt("NEXT_PUBLIC_PIN_MAX_LENGTH", process.env.NEXT_PUBLIC_PIN_MAX_LENGTH),
    recordMaxSeconds: requireInt("NEXT_PUBLIC_RECORD_MAX_SECONDS", process.env.NEXT_PUBLIC_RECORD_MAX_SECONDS),
    pageSize: requireInt("NEXT_PUBLIC_PAGE_SIZE", process.env.NEXT_PUBLIC_PAGE_SIZE),
    firebase: {
      apiKey: requireEnv("NEXT_PUBLIC_FIREBASE_API_KEY", process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
      authDomain: requireEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
      projectId: requireEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
      appId: requireEnv("NEXT_PUBLIC_FIREBASE_APP_ID", process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
    },
  };
}
