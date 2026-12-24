import axios from "axios";

export const storefront = process.env.NEXT_PUBLIC_STOREFRONT_URL || "http://localhost:3000";
const baseURL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const options = { withCredentials: true, timeout: 12000, headers: { Accept: "application/json" } };
export const api = axios.create({ ...options, baseURL, withXSRFToken: true });

api.interceptors.request.use(async config => {
  if (config.method !== "get") {
    await axios.get(new URL("/sanctum/csrf-cookie", new URL(baseURL, window.location.origin)).href, { ...options, signal: config.signal });
  }
  return config;
});

export function status(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}
