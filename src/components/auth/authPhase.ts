"use client";

/** The sign-in forms tell the card what is happening, so the whole card can react (shake, flip to success). */
export type AuthPhase = { phase: "idle" | "busy" | "error" | "success"; title?: string; sub?: string };
export const AUTH_EVENT = "muhurto:auth";
export function announce(p: AuthPhase) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<AuthPhase>(AUTH_EVENT, { detail: p }));
}
