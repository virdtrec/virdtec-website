/*
 * GET /api/gallery-views — berapa kali tiap foto/video galeri dibuka (semua data yang tersimpan).
 * Dipakai tab Galeri di admin. Hanya untuk admin (token GitHub yang sama dengan login admin).
 */
import { isAdmin, json } from './stats.js';

export async function onRequestGet({ request, env }) {
  if (!(await isAdmin(request, env))) return json({ error: 'unauthorized' }, 401);
  if (!env.DB) return json({ error: 'no_db' }, 503);
  try {
    const rows = await env.DB.prepare(
      `SELECT path AS p, COUNT(*) AS n, MAX(ts) AS last FROM hits
       WHERE type = 'gallery' GROUP BY path`
    ).all();
    return json({ views: rows.results || [] });
  } catch (e) {
    if (/no such table/i.test(String(e && e.message))) return json({ views: [] });
    throw e;
  }
}
