import "server-only";
import { createHash, randomBytes } from "node:crypto";

/** Persönliches Token für den Kurzbefehl: 32 Zufallsbytes, gespeichert wird nur der SHA-256-Hash. */
export function newToken(): { token: string; hash: string } {
  const token = `fp_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token) };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
