import { z } from 'zod';
import { TABLES, type Data } from './types';

async function sha256(s: string) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function makeBackup(data: Data) {
  return JSON.stringify({ app: 'MY FINANCE', version: 1, created_at: new Date().toISOString(), checksum: await sha256(JSON.stringify(data)), data });
}
const row = z.looseObject({ id: z.uuid() });
const schema = z.object({ app: z.literal('MY FINANCE'), version: z.literal(1), checksum: z.string(), data: z.object(Object.fromEntries(TABLES.map((t) => [t, z.array(row)]))) });
const money = z.number().int().safe();

/** Vérifie format, intégrité et cohérence AVANT toute restauration. */
export async function readBackup(text: string): Promise<Data> {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new Error('Fichier illisible.'); }
  const res = schema.safeParse(json);
  if (!res.success) throw new Error("Ce fichier n'est pas une sauvegarde MY FINANCE valide.");
  const raw = (json as { data: unknown }).data;
  if ((await sha256(JSON.stringify(raw))) !== res.data.checksum) throw new Error('Intégrité invalide : le fichier a été modifié ou corrompu.');
  const data = raw as Data;
  const accounts = new Set(data.accounts.map((a) => a.id));
  for (const t of data.transactions) if (!money.safeParse(t.amount).success || !money.safeParse(t.fee).success || !accounts.has(t.account_id) || (t.to_account_id && !accounts.has(t.to_account_id))) throw new Error('Opération incohérente dans la sauvegarde.');
  return data;
}
