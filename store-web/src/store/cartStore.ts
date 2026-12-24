import axios from "axios";
import { create } from "zustand";
import { cartSchema, resource, userSchema, type CartItem, type Product, type User, type Variant } from "@/lib/types";
import { api, apiErrorMessage, authenticate } from "@/lib/api";

interface CartStore {
  user: User | null;
  session: AbortSignal;
  loading: boolean;
  loadError: string;
  items: CartItem[];
  total: string;
  currency: string;
  addItem: (product: Product, variant: Variant, quantity?: number) => Promise<void>;
  removeItem: (itemId: number) => Promise<void>;
  updateQuantity: (itemId: number, quantity: number) => Promise<void>;
  syncCart: () => Promise<void>;
  bootstrap: () => Promise<void>;
  signIn: (path: "/login" | "/register", fields: Record<string, string>) => Promise<void>;
  updateProfile: (fields: { name: string; email: string; current_password?: string }) => Promise<User>;
  changePassword: (fields: { current_password: string; password: string; password_confirmation: string }) => Promise<void>;
  logout: () => Promise<void>;
  clear: () => void;
}

const empty = { items: [], total: "0.00", currency: "" };
const channelName = "ecomart-session";

// A channel never receives its own messages. Reuse the listening instance
// so a change in this tab doesn't bootstrap over the merged cart read.
let channel: BroadcastChannel | null = null;

export const useCartStore = create<CartStore>((set, get) => {
  let identity = new AbortController();
  let read: AbortController | undefined;
  let writing = false;

  function reset(user: User | null) {
    identity.abort();
    identity = new AbortController();
    writing = false;
    set({ ...empty, session: identity.signal, user, loading: true, loadError: "" });
    return identity.signal;
  }

  function confirm(data: unknown) {
    const { items, total, currency } = resource(cartSchema).parse(data).data;
    set({ items, total, currency, loading: false, loadError: "" });
  }

  async function syncCart(background = false) {
    read?.abort();
    read = new AbortController();
    const signal = AbortSignal.any([identity.signal, read.signal]);
    if (!background) set({ loading: true, loadError: "" });
    try {
      const { data } = await api.get("/cart", { signal });
      if (!signal.aborted) confirm(data);
    } catch (error) {
      if (!signal.aborted && !background) set({ loading: false, loadError: apiErrorMessage(error) });
    }
  }

  async function bootstrap() {
    const signal = reset(null);
    try {
      const response = await api.get("/user", { signal, validateStatus: status => status === 200 || status === 401 });
      if (signal.aborted) return;
      if (response.status === 200) set({ user: resource(userSchema).parse(response.data).data });
      await syncCart();
    } catch (error) {
      if (!signal.aborted) set({ loading: false, loadError: apiErrorMessage(error) });
    }
  }

  async function mutate(method: "post" | "patch" | "delete", url: string, body?: Record<string, number>) {
    const signal = identity.signal;
    if (writing || get().loading || get().loadError) throw new Error("Cart unavailable");
    if (body && (!Number.isSafeInteger(body.quantity) || body.quantity < 1)) throw new Error("Invalid quantity");
    writing = true;
    read?.abort();
    try {
      const { data } = await api.request({ method, url, data: body, signal });
      signal.throwIfAborted();
      confirm(data);
    } catch (error) {
      if (!signal.aborted && axios.isAxiosError(error) && error.response?.status === 409) {
        await syncCart(true);
      }
      throw error;
    } finally {
      if (!signal.aborted) writing = false;
    }
  }

  return {
    ...empty, session: identity.signal, user: null, loading: true, loadError: "",
    bootstrap,
    syncCart: () => syncCart(),
    async signIn(path, fields) {
      const signal = identity.signal;
      const user = await authenticate(path, fields, signal);
      signal.throwIfAborted();
      const next = reset(user);
      channel?.postMessage("changed");
      await syncCart();
      next.throwIfAborted();
    },
    async updateProfile(fields) {
      const signal = identity.signal;
      const { data } = await api.patch("/user", fields, { signal });
      signal.throwIfAborted();
      const user = resource(userSchema).parse(data).data;
      if (user.id !== get().user?.id) throw new Error("Unexpected account");
      set({ user });
      channel?.postMessage("changed");
      return user;
    },
    async changePassword(fields) {
      const signal = identity.signal;
      const response = await api.patch("/user/password", fields, { signal });
      signal.throwIfAborted();
      if (response.status !== 204) throw new Error("Missing password update confirmation");
    },
    async logout() {
      const signal = identity.signal;
      await api.post("/logout", undefined, { signal, validateStatus: status => status === 204 || status === 401 });
      signal.throwIfAborted();
      reset(null);
      channel?.postMessage("changed");
      await syncCart();
    },
    addItem: (product, variant, quantity = 1) => mutate("post", "/cart/items", {
      product_id: product.id, variant_id: variant.id, quantity,
    }),
    removeItem: id => mutate("delete", "/cart/items/" + id),
    updateQuantity: (id, quantity) => mutate("patch", "/cart/items/" + id, { quantity }),
    clear: () => {
      read?.abort();
      set(empty);
    },
  };
});

let started = false;

export function listenForSessionChanges() {
  const refresh = () => void useCartStore.getState().bootstrap();
  const restore = (event: PageTransitionEvent) => {
    if (event.persisted) refresh();
  };
  channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(channelName);
  channel?.addEventListener("message", refresh);
  window.addEventListener("pageshow", restore);
  if (!started) {
    started = true;
    try {
      localStorage.removeItem("cart");
    } catch {
      // Storage may be disabled. Cart contents live only in memory.
    }
    refresh();
  }
  return () => {
    channel?.close();
    channel = null;
    window.removeEventListener("pageshow", restore);
  };
}
