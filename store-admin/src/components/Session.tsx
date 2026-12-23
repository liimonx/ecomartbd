"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, status, storefront } from "@/lib/api";
import { identity, permitted, sectionPath, sections, type Staff } from "@/lib/access";

type SessionState = Staff | "loading" | "guest" | "denied" | "offline";
type Context = {
  user: Staff | null;
  signal: AbortSignal;
  login: (email: string, password: string) => Promise<void>;
  signOut: () => void;
};
const Current = createContext<Context | null>(null);
export function useSession() {
  const session = useContext(Current);
  if (!session) throw new Error("Missing session provider");
  return session;
}

export function Session({ children }: {children: React.ReactNode}) {
  const [state, setState] = useState<SessionState>("loading");
  const [scope, setScope] = useState(() => new AbortController());
  const active = useRef<{key: string; controller: AbortController} | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const check = useRef<AbortController | null>(null);
  const writing = useRef(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const path = usePathname();
  const target = useSearchParams().get("returnTo");
  const router = useRouter();
  const user = typeof state === "object" ? state : null;

  const refresh = useCallback(async () => {
    if (writing.current) return;
    check.current?.abort();
    const controller = new AbortController();
    check.current = controller;
    let next: SessionState;
    try {
      next = identity.parse((await api.get("/staff/me", { signal: controller.signal })).data).data;
    } catch (e) {
      next = status(e) === 401 ? "guest" : status(e) === 403 ? "denied" : "offline";
    }
    if (controller.signal.aborted) return;
    const key = JSON.stringify(next);
    if (active.current?.key !== key || active.current.controller.signal.aborted) {
      active.current?.controller.abort();
      active.current = { key, controller: new AbortController() };
      setScope(active.current.controller);
    }
    setState(next);
  }, []);

  useEffect(() => {
    const sync = () => void refresh();
    const restore = (event: PageTransitionEvent) => { if (event.persisted) sync(); };
    const bus = new BroadcastChannel("ecomart-staff");
    channel.current = bus;
    bus.onmessage = sync;
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", restore);
    const interceptor = api.interceptors.response.use(undefined, e => {
      if (![ "/staff/me", "/staff/login", "/logout" ].includes(e.config?.url)
        && [401, 403, 419].includes(status(e) ?? 0)) sync();
      return Promise.reject(e);
    });
    sync();
    return () => {
      active.current?.controller.abort();
      bus.close();
      api.interceptors.response.eject(interceptor);
      check.current?.abort();
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", restore);
    };
  }, [refresh]);

  const key = JSON.stringify(state);
  let redirect = "";
  if (state === "guest" && path !== "/login") {
    redirect = sections.some(s => s.path === sectionPath(path)) ? "/login?returnTo=" + encodeURIComponent(path) : "/login";
  } else if (user && path === "/login") {
    redirect = target && permitted(user).some(s => s.path === sectionPath(target)) ? target : "/";
  }
  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  async function write(credentials?: {email: string; password: string}) {
    if (writing.current) return;
    writing.current = true;
    check.current?.abort();
    setBusy(true);
    setError("");
    try {
      await api.post(credentials ? "/staff/login" : "/logout", credentials);
      if (!credentials) router.replace("/login");
      channel.current?.postMessage("changed");
    } catch (e) {
      const code = status(e);
      if (code === 419) {
        writing.current = false;
        await refresh();
      }
      if (credentials && code !== 409) throw e;
      if (!credentials && code !== 401) {
        setError("Could not confirm sign out. Check your connection and try again.");
        return;
      }
    } finally {
      writing.current = false;
      setBusy(false);
    }
    active.current?.controller.abort();
    dialog.current?.close();
    setState("loading");
    await refresh();
  }

  if (redirect || state === "loading") return <main className="center" role="status">Checking staff access…</main>;
  if (state === "offline") return <main className="center"><h1>Unable to verify access</h1>
    <button className="primary" onClick={refresh}>Try again</button></main>;

  function signOut() {
    setError("");
    dialog.current?.showModal();
  }

  return <Current.Provider key={key} value={{ user, signal: scope.signal, login: (email,password) => write({email,password}), signOut }}>
    {state === "denied" ? <main className="center">
      <h1>Staff access required</h1>
      <p>This account has no staff access. Use a separate browser profile to keep your storefront session open.</p>
      <a href={storefront}>Back to storefront</a><button className="primary" onClick={signOut}>Sign out</button>
    </main> : children}
    <dialog ref={dialog} aria-labelledby="logout-title" onCancel={e => { if (busy) e.preventDefault(); }}>
      <h2 id="logout-title">Sign out of Ecomart?</h2>
      <p>This also ends the storefront session in this browser.</p>
      {error && <p role="alert">{error}</p>}
      <div><button disabled={busy} onClick={() => dialog.current?.close()}>Cancel</button>
      <button className="primary" disabled={busy} onClick={() => write()}>{busy ? "Signing out…" : "Sign out"}</button></div>
    </dialog>
  </Current.Provider>;
}

