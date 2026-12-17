import { createHash } from "node:crypto"

// La lógica pura vive en templateCore.ts (sin node:crypto) para que el admin del navegador use la MISMA copia.
export * from "./templateCore"

export const sha256Hex = (s: string) => createHash("sha256").update(s, "utf8").digest("hex")
/** Código corto para verificar un documento en /v/[código]. */
export const verifyCodeOf = (hash: string) => hash.slice(0, 12)
