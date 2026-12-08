"use client";
import { useMemo, useState } from "react";
import { formatDate, formatRp, monthKey } from "@/lib/format";
import { isAdjustment, type Data } from "@/lib/useData";
import type { Transaction } from "@/lib/types";
import { Card, MonthPicker } from "./ui";

export default function Transactions({ data, month, setMonth, onEdit, onImport }: { data: Data; month: string; setMonth: (m: string) => void; onEdit: (t: Transaction) => void; onImport: () => void }) {
  const [q, setQ] = useState("");
  const [walletFilter, setWalletFilter] = useState("");
  const catName = (id: string | null) => data.categories.find((c) => c.id === id)?.name ?? "Tanpa kategori";
  const walletName = (id: string | null) => data.wallets.find((w) => w.id === id)?.name ?? "?";

  const groups = useMemo(() => {
    const ql = q.toLowerCase();
    const list = data.transactions.filter(
      (t) =>
        monthKey(t.date) === month &&
        (!walletFilter || t.wallet_id === walletFilter || t.to_wallet_id === walletFilter) &&
        (!ql || (t.note ?? "").toLowerCase().includes(ql) || catName(t.category_id).toLowerCase().includes(ql)),
    );
    const g = new Map<string, Transaction[]>();
    for (const t of list) g.set(t.date, [...(g.get(t.date) ?? []), t]);
    return [...g.entries()];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, month, q, walletFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center justify-between gap-2">
          <MonthPicker value={month} onChange={setMonth} />
          <button className="btn-secondary text-sm whitespace-nowrap" onClick={onImport}>⬆ Impor mutasi</button>
        </div>
        <div className="flex gap-2">
          <input className="input min-w-0 flex-1 sm:w-48" placeholder="Cari..." value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="input w-32 shrink-0" value={walletFilter} onChange={(e) => setWalletFilter(e.target.value)}>
            <option value="">Semua dompet</option>
            {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
        </div>
      </div>

      {groups.length === 0 && <Card><p className="py-10 text-center text-sm text-slate-400">Belum ada transaksi. Tekan tombol + untuk menambah.</p></Card>}

      {groups.map(([date, txs]) => {
        const net = txs.filter((t) => !isAdjustment(t)).reduce((s, t) => s + (t.type === "income" ? t.amount : t.type === "expense" ? -t.amount : 0), 0);
        return (
          <Card key={date} className="p-0">
            <div className="flex justify-between border-b border-slate-100 px-4 py-2 text-sm text-slate-500">
              <span>{formatDate(date)}</span>
              <span>{formatRp(net)}</span>
            </div>
            <ul>
              {txs.map((t) => (
                <li key={t.id}>
                  <button onClick={() => onEdit(t)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm ${t.type === "income" ? "bg-emerald-100 text-emerald-700" : t.type === "expense" ? "bg-rose-100 text-rose-700" : "bg-sky-100 text-sky-700"}`}>
                      {t.type === "income" ? "↓" : t.type === "expense" ? "↑" : "⇄"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.type === "transfer" ? "Transfer" : isAdjustment(t) ? "Penyesuaian saldo" : catName(t.category_id)}</span>
                      <span className="block truncate text-xs text-slate-500">
                        {t.type === "transfer" ? `${walletName(t.wallet_id)} → ${walletName(t.to_wallet_id)}` : walletName(t.wallet_id)}
                        {t.note && !isAdjustment(t) ? ` · ${t.note}` : ""}
                      </span>
                    </span>
                    <span className={`font-semibold ${t.type === "income" ? "text-emerald-600" : t.type === "expense" ? "text-rose-600" : "text-sky-700"}`}>
                      {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}{formatRp(t.amount)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
