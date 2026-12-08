"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatRp } from "@/lib/format";
import { walletBalances, type Data } from "@/lib/useData";
import { Card } from "./ui";
import { bankFor } from "@/lib/banks";
import type { Wallet } from "@/lib/types";

export default function Settings({ data, reload, email, onWallet }: { data: Data; reload: () => void; email: string; onWallet: (w?: Wallet) => void }) {
  const sb = getSupabase();
  const bal = walletBalances(data);
  const [cName, setCName] = useState("");
  const [cType, setCType] = useState<"expense" | "income">("expense");
  const [err, setErr] = useState<string | null>(null);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await p;
    setErr(error ? error.message : null);
    reload();
  };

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
      {err && <p className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}
      <Card>
        <h3 className="mb-3 font-semibold">Dompet & kartu</h3>
        <ul className="mb-3 divide-y divide-slate-100">
          {data.wallets.map((w) => {
            const b = bankFor(w);
            return (
              <li key={w.id}>
                <button className="flex w-full items-center gap-3 py-2 text-left" onClick={() => onWallet(w)}>
                  <span className="flex h-8 w-12 shrink-0 items-center justify-center rounded-md text-[9px] font-bold text-white" style={{ background: `linear-gradient(135deg, ${b.from}, ${b.to})`, color: b.text ?? "#fff" }}>
                    {b.name.split(" ")[0].slice(0, 7)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{w.name}{w.card_last4 ? ` ·· ${w.card_last4}` : ""}</span>
                    <span className="block text-xs text-slate-500">Saldo {formatRp(bal.get(w.id) ?? 0)}</span>
                  </span>
                  <span className="text-slate-300">›</span>
                </button>
              </li>
            );
          })}
        </ul>
        <button className="btn-primary" onClick={() => onWallet()}>+ Tambah dompet / kartu</button>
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
