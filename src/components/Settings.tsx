"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatInput, formatRp, parseAmount } from "@/lib/format";
import { walletBalances, type Data } from "@/lib/useData";
import { Card } from "./ui";
import AdjustBalance from "./AdjustBalance";
import type { Wallet } from "@/lib/types";

export default function Settings({ data, reload, email }: { data: Data; reload: () => void; email: string }) {
  const sb = getSupabase();
  const bal = walletBalances(data);
  const [wName, setWName] = useState("");
  const [wInit, setWInit] = useState("");
  const [cName, setCName] = useState("");
  const [cType, setCType] = useState<"expense" | "income">("expense");
  const [err, setErr] = useState<string | null>(null);
  const [adjust, setAdjust] = useState<Wallet | null>(null);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    setErr(error ? error.message : null);
    reload();
  };

  async function addWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!wName.trim()) return;
    await run(sb.from("wallets").insert({ name: wName.trim(), initial_balance: parseAmount(wInit) }));
    setWName(""); setWInit("");
  }
  async function renameWallet(id: string, old: string) {
    const name = prompt("Nama dompet", old);
    if (name?.trim()) await run(sb.from("wallets").update({ name: name.trim() }).eq("id", id));
  }
  async function deleteWallet(id: string, name: string) {
    if (confirm(`Hapus dompet "${name}"? Semua transaksi di dompet ini ikut terhapus.`)) await run(sb.from("wallets").delete().eq("id", id));
  }
  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!cName.trim()) return;
    await run(sb.from("categories").insert({ name: cName.trim(), type: cType }));
    setCName("");
  }
  async function deleteCategory(id: string, name: string) {
    if (confirm(`Hapus kategori "${name}"? Transaksinya tetap ada tapi tanpa kategori.`)) await run(sb.from("categories").delete().eq("id", id));
  }

  function exportCsv() {
    const cat = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? "";
    const wal = (id: string | null) => data.wallets.find((w) => w.id === id)?.name ?? "";
    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const rows = [["Tanggal", "Jenis", "Jumlah", "Kategori", "Dompet", "Ke dompet", "Catatan"]];
    const label = { income: "Pemasukan", expense: "Pengeluaran", transfer: "Transfer" };
    for (const t of data.transactions)
      rows.push([t.date, label[t.type], String(t.amount), cat(t.category_id), wal(t.wallet_id), wal(t.to_wallet_id), t.note ?? ""]);
    const blob = new Blob(["﻿" + rows.map((r) => r.map(esc).join(",")).join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ngepet-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="space-y-4">
      {adjust && <AdjustBalance wallet={adjust} current={bal.get(adjust.id) ?? 0} onClose={() => setAdjust(null)} onSaved={reload} />}
      {err && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}
      <Card>
        <h3 className="mb-3 font-semibold">Dompet & rekening</h3>
        <ul className="mb-3 divide-y divide-slate-100">
          {data.wallets.map((w) => (
            <li key={w.id} className="flex items-center gap-2 py-2">
              <span className="flex-1">
                <span className="font-medium">{w.name}</span>
                <span className="block text-xs text-slate-500">Saldo {formatRp(bal.get(w.id) ?? 0)} · awal {formatRp(w.initial_balance)}</span>
              </span>
              <button className="btn-ghost text-sm text-emerald-700" onClick={() => setAdjust(w)}>Sesuaikan</button>
              <button className="btn-ghost text-sm" onClick={() => renameWallet(w.id, w.name)}>Ubah</button>
              <button className="btn-ghost text-sm text-rose-600" onClick={() => deleteWallet(w.id, w.name)}>Hapus</button>
            </li>
          ))}
        </ul>
        <form onSubmit={addWallet} className="flex flex-wrap gap-2">
          <input className="input flex-1 min-w-32" placeholder="Nama, mis. BCA, GoPay" value={wName} onChange={(e) => setWName(e.target.value)} />
          <input className="input w-36" inputMode="numeric" placeholder="Saldo awal" value={wInit} onChange={(e) => setWInit(formatInput(e.target.value))} />
          <button className="btn-primary">Tambah</button>
        </form>
      </Card>

      <Card>
        <h3 className="mb-3 font-semibold">Kategori</h3>
        {(["expense", "income"] as const).map((type) => (
          <div key={type} className="mb-3">
            <p className="mb-1 text-xs font-medium uppercase text-slate-500">{type === "expense" ? "Pengeluaran" : "Pemasukan"}</p>
            <div className="flex flex-wrap gap-2">
              {data.categories.filter((c) => c.type === type).map((c) => (
                <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-slate-100 py-1 pl-3 pr-1 text-sm">
                  {c.name}
                  <button className="rounded-full px-1.5 text-slate-400 hover:bg-slate-200 hover:text-rose-600" onClick={() => deleteCategory(c.id, c.name)} aria-label={`Hapus ${c.name}`}>×</button>
                </span>
              ))}
            </div>
          </div>
        ))}
        <form onSubmit={addCategory} className="flex flex-wrap gap-2">
          <input className="input flex-1 min-w-32" placeholder="Kategori baru" value={cName} onChange={(e) => setCName(e.target.value)} />
          <select className="input w-36" value={cType} onChange={(e) => setCType(e.target.value as "expense" | "income")}>
            <option value="expense">Pengeluaran</option>
            <option value="income">Pemasukan</option>
          </select>
          <button className="btn-primary">Tambah</button>
        </form>
      </Card>

      <Card>
        <h3 className="mb-3 font-semibold">Akun</h3>
        <p className="mb-3 text-sm text-slate-500">Masuk sebagai {email}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-secondary" onClick={exportCsv}>Unduh data (CSV/Excel)</button>
          <button className="btn-danger" onClick={() => sb.auth.signOut()}>Keluar</button>
        </div>
      </Card>
    </div>
  );
}
