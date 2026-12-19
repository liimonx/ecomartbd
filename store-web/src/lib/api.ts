import axios from "axios";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api",
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: "application/json" },
});

export async function fetchCsrf() {
  await api.get("/sanctum/csrf-cookie", {
    baseURL: process.env.NEXT_PUBLIC_API_URL?.replace("/api", "") ?? "http://localhost:8000",
  });
}
