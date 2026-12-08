"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatInput, formatRp, parseAmount, todayStr } from "@/lib/format";
import { adjustmentRow } from "@/lib/useData";
import type { Wallet } from "@/lib/types";
import { Modal } from "./ui";

export default function AdjustBalance({ wallet, current, onClose, onSaved }: { wallet: Wallet; current: number; onClose: () => void; onSaved: () => void }) {
  const [val, setVal] = useState(formatInput(String(Math.max(0, Math.round(current)))));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const target = parseAmount(val);
  const diff = target - current;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const row = adjustmentRow(wallet.id, current, target, todayStr());
    if (!row) return onClose();
    setBusy(true);
    const { error } = await getSupabase().from("transactions").insert(row);
    setBusy(false);
    if (error) return setErr(error.message);
    onSaved();
    onClose();
  }

  return (
    <Modal title={`Sesuaikan saldo ${wallet.name}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <p className="text-sm text-slate-500">Lihat saldo di m-banking atau ATM, lalu masukkan angkanya di sini. Selisihnya akan dicatat sebagai transaksi &quot;Penyesuaian saldo&quot;.</p>
        <p className="text-sm">Saldo di aplikasi: <b>{formatRp(current)}</b></p>
        <label className="block">
          <span className="label">Saldo sebenarnya (Rp)</span>
          <input className="input text-2xl font-semibold" inputMode="numeric" autoFocus value={val} onChange={(e) => setVal(formatInput(e.target.value))} />
        </label>
        {diff !== 0 && (
          <p className={`text-sm ${diff > 0 ? "text-emerald-700" : "text-rose-600"}`}>
            Selisih {diff > 0 ? "+" : "-"}{formatRp(Math.abs(diff))}
          </p>
        )}
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Menyimpan..." : "Simpan"}</button>
      </form>
    </Modal>
  );
}
