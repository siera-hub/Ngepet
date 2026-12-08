"use client";
import { useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatDate, formatRp, todayStr } from "@/lib/format";
import { adjustmentRow, walletBalances, type Data } from "@/lib/useData";
import { extractRows, guessCategory, guessMapping, parseCsv, type Cell, type Mapping } from "@/lib/importer";
import { Modal } from "./ui";

interface Row {
  date: string;
  description: string;
  amount: number;
  type: "income" | "expense";
  category_id: string | null;
  include: boolean;
  duplicate: boolean;
}

export default function ImportModal({ data, onClose, onSaved }: { data: Data; onClose: () => void; onSaved: () => void }) {
  const [walletId, setWalletId] = useState(data.wallets[0]?.id ?? "");
  const [raw, setRaw] = useState<Cell[][] | null>(null);
  const [fileName, setFileName] = useState("");
  const [map, setMap] = useState<Mapping | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [overrides, setOverrides] = useState<Record<number, Partial<Row>>>({});
  const [syncBalance, setSyncBalance] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onFile(f: File) {
    setErr(null);
    setOverrides({});
    setFileName(f.name);
    try {
      let rows: Cell[][];
      if (/\.xlsx$/i.test(f.name)) {
        const { readSheet } = await import("read-excel-file/browser");
        rows = (await readSheet(f)) as Cell[][];
      } else if (/\.xls$/i.test(f.name)) {
        return setErr("Format .xls lama belum didukung. Buka filenya di Excel lalu simpan sebagai .xlsx atau .csv.");
      } else if (/\.pdf$/i.test(f.name)) {
        return setErr("File PDF belum didukung. Unduh mutasi dalam format CSV atau Excel dari internet banking.");
      } else rows = parseCsv(await f.text());
      setRaw(rows);
      const m = guessMapping(rows);
      setMap(m);
      if (!m) setErr("Kolom tanggal/jumlah tidak terdeteksi otomatis. Atur kolomnya secara manual di bawah.");
    } catch (e) {
      setErr("Gagal membaca file: " + (e as Error).message);
    }
  }

  const header = useMemo(() => (raw && map ? raw[map.header].map((c, i) => `${i + 1}. ${String(c ?? "").slice(0, 25) || "(kosong)"}`) : []), [raw, map]);

  const parsed = useMemo(() => {
    if (!raw || !map) return { rows: [] as Row[], lastBalance: null as number | null };
    const { rows, lastBalance } = extractRows(raw, map, year);
    const existing = new Set(
      data.transactions.filter((t) => t.wallet_id === walletId).map((t) => `${t.date}|${t.type}|${t.amount}|${t.note ?? ""}`),
    );
    const list: Row[] = rows.map((r, i) => {
      const duplicate = existing.has(`${r.date}|${r.type}|${r.amount}|${r.description}`);
      return { ...r, category_id: guessCategory(r.description, r.type, data.categories), include: !duplicate, duplicate, ...overrides[i] };
    });
    return { rows: list, lastBalance };
  }, [raw, map, year, data, walletId, overrides]);

  const selected = parsed.rows.filter((r) => r.include);
  const setRow = (i: number, p: Partial<Row>) => setOverrides((o) => ({ ...o, [i]: { ...o[i], ...p } }));

  async function doImport() {
    setBusy(true);
    setErr(null);
    const sb = getSupabase();
    const inserts: Record<string, unknown>[] = selected.map((r) => ({
      type: r.type, amount: r.amount, date: r.date, note: r.description || null, wallet_id: walletId, to_wallet_id: null, category_id: r.category_id,
    }));
    if (syncBalance && parsed.lastBalance != null) {
      const current = (walletBalances(data).get(walletId) ?? 0) + selected.reduce((s, r) => s + (r.type === "income" ? r.amount : -r.amount), 0);
      const lastDate = selected.reduce((d, r) => (r.date > d ? r.date : d), "") || todayStr();
      const adj = adjustmentRow(walletId, current, parsed.lastBalance, lastDate);
      if (adj) inserts.push(adj);
    }
    if (inserts.length) {
      const { error } = await sb.from("transactions").insert(inserts);
      if (error) { setBusy(false); return setErr(error.message); }
    }
    setBusy(false);
    onSaved();
    onClose();
  }

  const colSelect = (label: string, key: keyof Mapping, optional = false) => (
    <label className="block">
      <span className="label">{label}</span>
      <select className="input text-sm" value={map?.[key] as number} onChange={(e) => setMap({ ...map!, [key]: Number(e.target.value) })}>
        {optional && <option value={-1}>(tidak ada)</option>}
        {header.map((h, i) => <option key={i} value={i}>{h}</option>)}
      </select>
    </label>
  );

  return (
    <Modal title="Impor mutasi rekening" onClose={onClose} wide>
      <div className="space-y-3">
        <p className="text-sm text-slate-500">
          Unduh mutasi dari internet banking atau m-banking dalam format <b>CSV</b> atau <b>Excel (.xlsx)</b>, lalu pilih filenya di sini. Transaksi yang sudah pernah diimpor akan otomatis dilewati.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label">Masukkan ke dompet</span>
            <select className="input" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
              {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="label">File mutasi</span>
            <input className="input text-sm file:mr-2 file:rounded file:border-0 file:bg-emerald-50 file:px-2 file:text-emerald-700" type="file" accept=".csv,.txt,.xlsx,.xls,.pdf" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
          </label>
        </div>

        {raw && !map && (
          <button className="btn-secondary text-sm" onClick={() => setMap({ header: 0, date: 0, desc: 1, mode: "single", amount: 2, dc: -1, debit: -1, credit: -1, balance: -1 })}>
            Atur kolom manual
          </button>
        )}

        {raw && map && (
          <details className="rounded-lg bg-slate-50 p-3 text-sm" open={parsed.rows.length === 0}>
            <summary className="cursor-pointer font-medium">Pengaturan kolom ({fileName})</summary>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <label className="block">
                <span className="label">Baris judul kolom</span>
                <input className="input text-sm" type="number" min={1} max={raw.length} value={map.header + 1} onChange={(e) => setMap({ ...map, header: Math.max(0, Number(e.target.value) - 1) })} />
              </label>
              {colSelect("Tanggal", "date")}
              {colSelect("Keterangan", "desc")}
              <label className="block">
                <span className="label">Format jumlah</span>
                <select className="input text-sm" value={map.mode} onChange={(e) => setMap({ ...map, mode: e.target.value as Mapping["mode"], debit: map.debit < 0 ? 0 : map.debit, credit: map.credit < 0 ? 0 : map.credit, amount: map.amount < 0 ? 0 : map.amount })}>
                  <option value="single">Satu kolom jumlah</option>
                  <option value="split">Kolom debit & kredit terpisah</option>
                </select>
              </label>
              {map.mode === "single" ? (
                <>
                  {colSelect("Jumlah", "amount")}
                  {colSelect("Penanda DB/CR", "dc", true)}
                </>
              ) : (
                <>
                  {colSelect("Debit (keluar)", "debit")}
                  {colSelect("Kredit (masuk)", "credit")}
                </>
              )}
              {colSelect("Saldo", "balance", true)}
              <label className="block">
                <span className="label">Tahun (kalau tanggal tanpa tahun)</span>
                <input className="input text-sm" type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} />
              </label>
            </div>
          </details>
        )}

        {err && <p className="text-sm text-rose-600">{err}</p>}

        {parsed.rows.length > 0 && (
          <>
            <div className="max-h-[45dvh] overflow-auto rounded-lg ring-1 ring-slate-100">
              <table className="w-full table-fixed text-sm">
                <tbody>
                  {parsed.rows.map((r, i) => (
                    <tr key={i} className={`border-b border-slate-100 ${r.include ? "" : "opacity-40"}`}>
                      <td className="w-8 p-2 align-top"><input type="checkbox" checked={r.include} onChange={(e) => setRow(i, { include: e.target.checked })} /></td>
                      <td className="p-2 align-top">
                        <div className="flex justify-between gap-2">
                          <span className="text-xs text-slate-500">{formatDate(r.date)}{r.duplicate && " · sudah ada"}</span>
                          <span className={`font-semibold ${r.type === "income" ? "text-emerald-600" : "text-rose-600"}`}>{r.type === "income" ? "+" : "-"}{formatRp(r.amount)}</span>
                        </div>
                        <div className="truncate text-xs" title={r.description}>{r.description || "(tanpa keterangan)"}</div>
                        <select className="mt-1 w-full rounded border border-slate-200 bg-white px-1 py-0.5 text-xs" value={r.category_id ?? ""} onChange={(e) => setRow(i, { category_id: e.target.value })}>
                          {data.categories.filter((c) => c.type === r.type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {parsed.lastBalance != null && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={syncBalance} onChange={(e) => setSyncBalance(e.target.checked)} />
                <span>Samakan saldo dompet dengan saldo akhir di file: <b>{formatRp(parsed.lastBalance)}</b></span>
              </label>
            )}
            <button className="btn-primary w-full" disabled={busy || (!selected.length && !(syncBalance && parsed.lastBalance != null))} onClick={doImport}>
              {busy ? "Mengimpor..." : `Impor ${selected.length} transaksi`}
            </button>
          </>
        )}
        {raw && map && parsed.rows.length === 0 && !err && <p className="text-sm text-amber-700">Belum ada transaksi yang terbaca. Cek pengaturan kolom di atas.</p>}
      </div>
    </Modal>
  );
}
