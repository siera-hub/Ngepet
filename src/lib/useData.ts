"use client";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase";
import { DEFAULT_CATEGORIES } from "./format";
import type { Budget, Category, Transaction, Wallet } from "./types";

export interface Data {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  budgets: Budget[];
}

const num = <T extends { amount?: number; initial_balance?: number }>(r: T): T => ({
  ...r,
  ...(r.amount !== undefined ? { amount: Number(r.amount) } : {}),
  ...(r.initial_balance !== undefined ? { initial_balance: Number(r.initial_balance) } : {}),
});

export function useData(userId: string) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const sb = getSupabase();
    const [w, c, t, b] = await Promise.all([
      sb.from("wallets").select("id,name,initial_balance").order("created_at"),
      sb.from("categories").select("id,name,type").order("created_at"),
      sb
        .from("transactions")
        .select("id,type,amount,date,note,wallet_id,to_wallet_id,category_id")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false }),
      sb.from("budgets").select("id,category_id,amount"),
    ]);
    const err = w.error || c.error || t.error || b.error;
    if (err) {
      setError(err.message);
      return;
    }
    let wallets = (w.data as Wallet[]).map(num);
    let categories = c.data as Category[];

    // Pengguna baru: buat dompet dan kategori awal
    if (wallets.length === 0 && categories.length === 0) {
      const [nw, nc] = await Promise.all([
        sb.from("wallets").insert([{ name: "Tunai", initial_balance: 0 }]).select("id,name,initial_balance"),
        sb.from("categories").insert(DEFAULT_CATEGORIES).select("id,name,type"),
      ]);
      wallets = ((nw.data ?? []) as Wallet[]).map(num);
      categories = (nc.data ?? []) as Category[];
    }

    setError(null);
    setData({
      wallets,
      categories,
      transactions: (t.data as Transaction[]).map(num),
      budgets: (b.data as Budget[]).map(num),
    });
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    reload();
  }, [reload, userId]);

  return { data, error, reload };
}

export const ADJUST_NOTE = "Penyesuaian saldo";
export const isAdjustment = (t: { category_id: string | null; note: string | null; type: string }) =>
  t.type !== "transfer" && !t.category_id && t.note === ADJUST_NOTE;

export function walletBalances(d: Data) {
  const bal = new Map<string, number>();
  for (const w of d.wallets) bal.set(w.id, w.initial_balance);
  for (const t of d.transactions) {
    const add = (id: string | null, v: number) => id && bal.set(id, (bal.get(id) ?? 0) + v);
    if (t.type === "income") add(t.wallet_id, t.amount);
    else if (t.type === "expense") add(t.wallet_id, -t.amount);
    else {
      add(t.wallet_id, -t.amount);
      add(t.to_wallet_id, t.amount);
    }
  }
  return bal;
}

/** Buat transaksi penyesuaian supaya saldo dompet sama dengan angka sebenarnya. */
export function adjustmentRow(walletId: string, current: number, target: number, date: string) {
  const diff = Math.round((target - current) * 100) / 100;
  if (!diff) return null;
  return {
    type: diff > 0 ? "income" : "expense",
    amount: Math.abs(diff),
    date,
    note: ADJUST_NOTE,
    wallet_id: walletId,
    to_wallet_id: null,
    category_id: null,
  };
}
