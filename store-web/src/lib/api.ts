import axios from "axios";
import { apiErrorSchema, resource, userSchema } from "@/lib/types";

const baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export const api = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: "application/json" },
});

// Sanctum issues the cookie at the origin root, outside the API prefix.
api.interceptors.request.use(async (config) => {
  if (["post", "put", "patch", "delete"].includes(config.method ?? "")) {
    const origin = new URL(baseURL, window.location.origin).origin;
    await api.get("/sanctum/csrf-cookie", { baseURL: origin, signal: config.signal });
  }
  return config;
});

export function apiErrorDetails(error: unknown) {
  if (axios.isAxiosError(error)) return apiErrorSchema.safeParse(error.response?.data).data;
}

export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const response = error.response;
    if (!response) return "Connection interrupted. Check your connection and try again.";
    switch (response.status) {
      case 401:
        return "Authentication failed. Check your details and sign in again.";
      case 419:
        return "Your session expired. Please try again.";
      case 409:
        switch (apiErrorDetails(error)?.code) {
          case "quote_changed": return "Your checkout quote changed. Review the new totals before placing your order.";
          case "price_conflict": return "Prices changed. Review the latest total before continuing.";
          case "empty_cart": return "Your cart is empty. Refresh it before continuing.";
          case "idempotency_conflict": return "Check your orders before placing another order.";
          case "total_limit":
          case "zero_total": return "This order total cannot be processed.";
        }
        return "Availability changed. Review your cart before continuing.";
      case 422: {
        const first = Object.values(apiErrorDetails(error)?.errors ?? {})[0]?.[0];
        return typeof first === "string" ? first : "Please check your details and try again.";
      }
      case 429:
        return "Too many attempts. Wait a moment before trying again.";
    }
  }
  return "We could not complete your request. Please try again.";
}

export async function authenticate(path: "/login" | "/register", form: Record<string, string>, signal: AbortSignal) {
  const { data } = await api.post(path, form, { signal });
  return resource(userSchema).parse(data).data;
}
