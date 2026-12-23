import { useRef, useState } from "react";
import { apiErrorDetails, apiErrorMessage } from "./api";

export function useMutation() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError("");
    setFieldErrors({});
    try {
      await action();
    } catch (cause) {
      setFieldErrors(apiErrorDetails(cause)?.errors ?? {});
      setError(apiErrorMessage(cause));
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return { pending, error, fieldErrors, run };
}
