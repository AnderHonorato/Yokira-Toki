import * as plataforma from "cloudflare:workers";
import { drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";
import { BancoDuplo, Reserva } from "./reserva";

let duplo: BancoDuplo | null = null;
/** O principal com o reserva ao lado, quando o endereço e a chave do reserva estão no servidor. */
export function bancoDuplo(): BancoDuplo | null {
  const { DB, RESERVA_URL, RESERVA_TOKEN } = plataforma.env as unknown as { DB?: D1Database; RESERVA_URL?: string; RESERVA_TOKEN?: string };
  if (!DB || !RESERVA_URL || !RESERVA_TOKEN) return null;
  if (duplo?.principal !== DB) {
    const { waitUntil } = plataforma as unknown as { waitUntil?: (p: Promise<unknown>) => void };
    duplo = new BancoDuplo(DB, new Reserva(RESERVA_URL.replace(/\/$/, ""), RESERVA_TOKEN), p => { try { waitUntil?.(p); } catch { /* Fora de um pedido, a cópia segue sozinha. */ } });
  }
  return duplo;
}

export function getDb() {
  const { env } = plataforma;
  if (!env.DB) {
    throw new Error(
      "Cloudflare D1 binding `DB` is unavailable. Set the `d1` field in .openai/hosting.json to `DB` or let your control plane inject the real binding values before using the database."
    );
  }

  return drizzle((bancoDuplo() as unknown as D1Database) || env.DB, { schema });
}
