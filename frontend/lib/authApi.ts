/** Auth endpoints. The refresh token travels only in the httpOnly cookie; the access token is passed in. */
import { bearer, type ApiClient } from "@/lib/apiClient";
import type { AccessTokenResponse, AuthResponse, LoginRequest, MeResponse, RegisterRequest } from "@/types/api";

export interface AuthApi {
  register: (body: RegisterRequest) => Promise<AuthResponse>;
  login: (body: LoginRequest) => Promise<AuthResponse>;
  refresh: () => Promise<AccessTokenResponse>;
  logout: () => Promise<void>;
  me: (accessToken: string) => Promise<MeResponse>;
}

export function createAuthApi(client: ApiClient): AuthApi {
  return {
    register: (body) => client.post<AuthResponse>("/auth/register", body),
    login: (body) => client.post<AuthResponse>("/auth/login", body),
    refresh: () => client.post<AccessTokenResponse>("/auth/refresh"),
    logout: () => client.post<void>("/auth/logout"),
    me: (accessToken) => client.get<MeResponse>("/auth/me", bearer(accessToken)),
  };
}
