const json = (body, status = 200) => Response.json(body, {
  status,
  headers: { "Cache-Control": "no-store" }
});

const clean = (record = {}) => {
  const value = { ...record };
  delete value.id;
  value.reminder_date =
    (value.employment_status || "PKWT") === "PKWT" && value.end_date
      ? (() => {
          const d = new Date(`${String(value.end_date).slice(0, 10)}T00:00:00Z`);
          d.setUTCDate(d.getUTCDate() - 40);
          return d.toISOString().slice(0, 10);
        })()
      : null;
  return value;
};

const importEnabled = env => String(env.IMPORT_ENABLED || "").toLowerCase() === "true";
const CHUNK = 50;
const MAX_ROWS = 1500;

// Ganti seluruh isi tabel dengan data import, atomik (gagal sebagian = tidak ada yang berubah).
async function bulkReplace(db, items) {
  const records = items.map(item => clean(item));
  const stmts = [db.prepare("DELETE FROM pkwt_employees")];
  for (let i = 0; i < records.length; i += CHUNK) {
    const part = JSON.stringify(records.slice(i, i + CHUNK).map(r => JSON.stringify(r)));
    stmts.push(
      db.prepare(
        "INSERT INTO pkwt_employees (data, created_at, updated_at) " +
        "SELECT value, datetime('now'), datetime('now') FROM json_each(?) ORDER BY key"
      ).bind(part)
    );
  }
  await db.batch(stmts);
  return records.length;
}

export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: "Binding D1 bernama DB belum dikonfigurasi." }, 503);

  try {
    const method = request.method.toUpperCase();
    const parts = new URL(request.url).pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1];
    const id = /^\d+$/.test(last || "") ? Number(last) : null;

    if (method === "GET" && last === "import-status") {
      return json({ enabled: importEnabled(env) });
    }

    if (method === "POST" && last === "bulk") {
      if (!importEnabled(env)) return json({ error: "Import dinonaktifkan." }, 403);
      const payload = await request.json();
      const items = Array.isArray(payload?.items) ? payload.items : null;
      if (!items || !items.length) return json({ error: "Tidak ada data untuk diimpor." }, 400);
      if (items.length > MAX_ROWS) return json({ error: `Maksimal ${MAX_ROWS} baris per import.` }, 400);
      const bad = items.findIndex(x => !x || !String(x.employee_name || "").trim() || !String(x.nip || "").trim());
      if (bad >= 0) return json({ error: `Baris ${bad + 1}: NIP dan nama wajib diisi.` }, 400);
      const count = await bulkReplace(env.DB, items);
      return json({ ok: true, imported: count });
    }

    if (method === "GET") {
      const { results = [] } = await env.DB.prepare(
        "SELECT id, data FROM pkwt_employees ORDER BY id ASC"
      ).all();
      return json(results.map(row => ({ ...JSON.parse(row.data), id: row.id })));
    }

    if (method === "POST") {
      const payload = await request.json();
      const record = clean(payload);
      const result = await env.DB.prepare(
        "INSERT INTO pkwt_employees (data, created_at, updated_at) VALUES (?, datetime('now'), datetime('now'))"
      ).bind(JSON.stringify(record)).run();
      const newId = Number(result.meta.last_row_id);
      return json({ ...record, id: newId }, 201);
    }

    if (!id) return json({ error: "ID karyawan tidak valid." }, 400);

    if (method === "PATCH") {
      const patch = await request.json();
      const current = await env.DB.prepare(
        "SELECT data FROM pkwt_employees WHERE id = ?"
      ).bind(id).first();
      if (!current) return json({ error: "Data karyawan tidak ditemukan." }, 404);

      const merged = clean({ ...JSON.parse(current.data), ...patch });
      await env.DB.prepare(
        "UPDATE pkwt_employees SET data = ?, updated_at = datetime('now') WHERE id = ?"
      ).bind(JSON.stringify(merged), id).run();
      return json({ ...merged, id });
    }

    if (method === "DELETE") {
      const result = await env.DB.prepare(
        "DELETE FROM pkwt_employees WHERE id = ?"
      ).bind(id).run();
      if (!result.meta.changes) return json({ error: "Data karyawan tidak ditemukan." }, 404);
      return json({ ok: true });
    }

    return json({ error: "Metode tidak didukung." }, 405);
  } catch (error) {
    return json({ error: error.message || "Terjadi kesalahan server." }, 500);
  }
}
