"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatInput, parseAmount, todayStr } from "@/lib/format";
import type { Data } from "@/lib/useData";
import type { Transaction, TxType } from "@/lib/types";
import { Modal } from "./ui";

const TYPES: { v: TxType; label: string; cls: string }[] = [
  { v: "expense", label: "Pengeluaran", cls: "bg-rose-500" },
  { v: "income", label: "Pemasukan", cls: "bg-emerald-600" },
  { v: "transfer", label: "Transfer", cls: "bg-sky-600" },
];

export default function TxForm({ data, tx, onClose, onSaved }: { data: Data; tx?: Transaction; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<TxType>(tx?.type ?? "expense");
  const [amount, setAmount] = useState(tx ? formatInput(String(tx.amount)) : "");
  const [date, setDate] = useState(tx?.date ?? todayStr());
  const [walletId, setWalletId] = useState(tx?.wallet_id ?? data.wallets[0]?.id ?? "");
  const [toWalletId, setToWalletId] = useState(tx?.to_wallet_id ?? data.wallets[1]?.id ?? "");
  const [categoryId, setCategoryId] = useState(tx?.category_id ?? "");
  const [note, setNote] = useState(tx?.note ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const cats = data.categories.filter((c) => c.type === type);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const amt = parseAmount(amount);
    if (!amt) return setErr("Isi jumlahnya dulu.");
    if (!walletId) return setErr("Buat dompet dulu di menu Pengaturan.");
    if (type === "transfer" && (!toWalletId || toWalletId === walletId)) return setErr("Pilih dompet tujuan yang berbeda.");
    setBusy(true);
    const row = {
      type,
      amount: amt,
      date,
      note: note.trim() || null,
      wallet_id: walletId,
      to_wallet_id: type === "transfer" ? toWalletId : null,
      category_id: type === "transfer" ? null : categoryId || cats[0]?.id || null,
    };
    const sb = getSupabase();
    const { error } = tx ? await sb.from("transactions").update(row).eq("id", tx.id) : await sb.from("transactions").insert(row);
    setBusy(false);
    if (error) return setErr(error.message);
    onSaved();
    onClose();
  }

  async function remove() {
    if (!tx || !confirm("Hapus transaksi ini?")) return;
    setBusy(true);
    const { error } = await getSupabase().from("transactions").delete().eq("id", tx.id);
    setBusy(false);
    if (error) return setErr(error.message);
    onSaved();
    onClose();
  }

  return (
    <Modal title={tx ? "Ubah transaksi" : "Tambah transaksi"} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
          {TYPES.map((t) => (
            <button
              type="button"
              key={t.v}
              onClick={() => { setType(t.v); setCategoryId(""); }}
              className={`rounded-lg py-2 text-sm font-medium ${type === t.v ? `${t.cls} text-white` : "text-slate-600"}`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label className="block">
          <span className="label">Jumlah (Rp)</span>
          <input className="input text-2xl font-semibold" inputMode="numeric" autoFocus placeholder="0" value={amount} onChange={(e) => setAmount(formatInput(e.target.value))} />
        </label>
        {type !== "transfer" && (
          <label className="block">
            <span className="label">Kategori</span>
            <select className="input" value={categoryId || cats[0]?.id || ""} onChange={(e) => setCategoryId(e.target.value)}>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">{type === "transfer" ? "Dari dompet" : "Dompet"}</span>
            <select className="input" value={walletId} onChange={(e) => setWalletId(e.target.value)}>
              {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </label>
          {type === "transfer" ? (
            <label className="block">
              <span className="label">Ke dompet</span>
              <select className="input" value={toWalletId} onChange={(e) => setToWalletId(e.target.value)}>
                <option value="">Pilih...</option>
                {data.wallets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </label>
          ) : (
            <label className="block">
              <span className="label">Tanggal</span>
              <input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
          )}
        </div>
        {type === "transfer" && (
          <label className="block">
            <span className="label">Tanggal</span>
            <input className="input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        )}
        <label className="block">
          <span className="label">Catatan (opsional)</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="mis. makan siang" />
        </label>
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <div className="flex gap-2 pt-1">
          {tx && <button type="button" className="btn-danger" onClick={remove} disabled={busy}>Hapus</button>}
          <button className="btn-primary flex-1" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Modal>
  );
}
