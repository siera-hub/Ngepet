"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { BANKS, bankFor } from "@/lib/banks";
import { formatInput, parseAmount } from "@/lib/format";
import type { Wallet } from "@/lib/types";
import BankCard from "./BankCard";
import { Modal } from "./ui";

export default function WalletForm({ wallet, balance, onClose, onSaved, onAdjust }: { wallet?: Wallet; balance?: number; onClose: () => void; onSaved: () => void; onAdjust?: () => void }) {
  const [name, setName] = useState(wallet?.name ?? "");
  const [bank, setBank] = useState(wallet ? bankFor(wallet).id : "bca");
  const [last4, setLast4] = useState(wallet?.card_last4 ?? "");
  const [init, setInit] = useState(wallet ? formatInput(String(wallet.initial_balance)) : "");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const b = BANKS.find((x) => x.id === bank)!;

  const preview: Wallet = { id: "p", name: name || b.name, initial_balance: 0, bank, card_last4: last4.length === 4 ? last4 : null };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const row = {
      name: name.trim() || b.name,
      bank,
      card_last4: b.kind !== "cash" && /^\d{4}$/.test(last4) ? last4 : null,
      initial_balance: parseAmount(init),
    };
    const sb = getSupabase();
    const { error } = wallet ? await sb.from("wallets").update(row).eq("id", wallet.id) : await sb.from("wallets").insert(row);
    setBusy(false);
    if (error) {
      return setErr(
        /bank|card_last4|schema cache/i.test(error.message)
          ? "Database belum diperbarui untuk fitur kartu. Jalankan file 02-kartu-bank.sql di SQL Editor Supabase dulu."
          : error.message,
      );
    }
    onSaved();
    onClose();
  }

  async function remove() {
    if (!wallet || !confirm(`Hapus dompet "${wallet.name}"? Semua transaksi di dompet ini ikut terhapus.`)) return;
    const { error } = await getSupabase().from("wallets").delete().eq("id", wallet.id);
    if (error) return setErr(error.message);
    onSaved();
    onClose();
  }

  return (
    <Modal title={wallet ? "Ubah dompet" : "Tambah dompet / kartu"} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div className="flex justify-center"><BankCard wallet={preview} balance={balance ?? parseAmount(init)} small /></div>
        <label className="block">
          <span className="label">Bank / e-wallet</span>
          <select className="input" value={bank} onChange={(e) => setBank(e.target.value)}>
            <optgroup label="Bank">{BANKS.filter((x) => x.kind === "bank").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
            <optgroup label="E-wallet">{BANKS.filter((x) => x.kind === "ewallet").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
            <optgroup label="Lainnya">{BANKS.filter((x) => x.kind === "cash").map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="label">Nama</span>
            <input className="input" placeholder={b.name} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {b.kind !== "cash" && (
            <label className="block">
              <span className="label">4 digit terakhir (opsional)</span>
              <input className="input font-mono" inputMode="numeric" maxLength={4} placeholder="1234" value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, "").slice(0, 4))} />
            </label>
          )}
        </div>
        <label className="block">
          <span className="label">Saldo awal (Rp)</span>
          <input className="input" inputMode="numeric" placeholder="0" value={init} onChange={(e) => setInit(formatInput(e.target.value))} />
          <span className="mt-1 block text-xs text-slate-400">Saldo saat mulai dicatat. Untuk menyamakan dengan saldo sekarang, pakai &quot;Sesuaikan saldo&quot;.</span>
        </label>
        <p className="text-xs text-slate-400">Cukup 4 digit terakhir. Jangan pernah memasukkan nomor kartu lengkap, PIN, atau CVV.</p>
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <div className="flex flex-wrap gap-2 pt-1">
          {wallet && <button type="button" className="btn-danger" onClick={remove}>Hapus</button>}
          {wallet && onAdjust && <button type="button" className="btn-secondary" onClick={onAdjust}>Sesuaikan saldo</button>}
          <button className="btn-primary flex-1" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</button>
        </div>
      </form>
    </Modal>
  );
}
