"use client";

import { useEffect } from "react";
import { listenForSessionChanges } from "@/store/cartStore";

export default function SessionBoundary() {
  useEffect(listenForSessionChanges, []);
  return null;
}
