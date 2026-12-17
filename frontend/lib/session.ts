/** App-wide wiring: one auth store and one authenticated API client that refreshes on expiry. */
import { createApiClient } from "@/lib/apiClient";
import { createAuthApi } from "@/lib/authApi";
import { loadConfig } from "@/lib/config";
import { sendOtp as sendFirebaseOtp, type ConfirmOtp } from "@/lib/firebase";
import { createLocalDemoServices } from "@/lib/localDemo";
import { createAuthStore } from "@/store/authStore";
import { createFamilyStore } from "@/store/familyStore";

export const config = loadConfig();

export const isLocalDemo = process.env.NEXT_PUBLIC_LOCAL_DEMO === "true";
const demo = isLocalDemo ? createLocalDemoServices() : null;

export const useAuthStore = createAuthStore(demo ? demo.authApi : createAuthApi(createApiClient(config.apiBaseUrl)));

export const api = demo
  ? demo.api
  : createApiClient(config.apiBaseUrl, fetch, {
      getAccessToken: () => useAuthStore.getState().accessToken,
      refreshAccessToken: () => useAuthStore.getState().refresh(),
    });

export const useFamilyStore = createFamilyStore(api);

export const sendSignupOtp = (phone: string, containerId: string): Promise<ConfirmOtp> =>
  demo ? demo.sendOtp() : sendFirebaseOtp(config.firebase, phone, containerId);
