/** Quién entra a Studio y cómo. Puro (sin I/O) para poder probarlo sin Firebase. */
export type StudioAccess =
  | { kind: "premium"; uid: string }
  | { kind: "team"; uid: string }
  | { kind: "none"; reason: "anon" | "basic" }

export function decideStudioAccess(i: { uid: string | null; plan: string | null; hasTeamEvents: boolean }): StudioAccess {
  if (!i.uid) return { kind: "none", reason: "anon" }
  if (i.plan === "premium") return { kind: "premium", uid: i.uid }
  return i.hasTeamEvents ? { kind: "team", uid: i.uid } : { kind: "none", reason: "basic" }
}
