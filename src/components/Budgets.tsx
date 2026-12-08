"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { formatInput, formatRp, monthKey, parseAmount } from "@/lib/format";
import type { Data } from "@/lib/useData";
import { Card, MonthPicker, Progress } from "./ui";

export default function Budgets({ data, month, setMonth, reload }: { data: Data; month: string; setMonth: (m: string) => void; reload: () => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const [val, setVal] = useState("");
  const spent = new Map<string, number>();
  for (const t of data.transactions)
    if (t.type === "expense" && t.category_id && monthKey(t.date) === month && t.category_id) spent.set(t.category_id, (spent.get(t.category_id) ?? 0) + t.amount);

  const cats = data.categories.filter((c) => c.type === "expense");
  const totalBudget = data.budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = data.budgets.reduce((s, b) => s + (spent.get(b.category_id) ?? 0), 0);

  async function save(categoryId: string) {
    const amount = parseAmount(val);
    const sb = getSupabase();
    if (amount) await sb.from("budgets").upsert({ category_id: categoryId, amount }, { onConflict: "user_id,category_id" });
    else await sb.from("budgets").delete().eq("category_id", categoryId);
    setEditing(null);
    reload();
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-center"><MonthPicker value={month} onChange={setMonth} /></div>
      <Card>
        <p className="text-sm text-slate-500">Total anggaran bulanan</p>
        <p className="text-xl font-semibold">{formatRp(totalSpent)} <span className="text-base font-normal text-slate-400">dari {formatRp(totalBudget)}</span></p>
        <div className="mt-2"><Progress value={totalSpent} max={totalBudget} /></div>
        <p className="mt-2 text-xs text-slate-500">Anggaran berlaku setiap bulan. Ketuk kategori untuk mengatur batasnya, kosongkan untuk menghapus.</p>
      </Card>
      <Card className="p-0">
        <ul className="divide-y divide-slate-100">
          {cats.map((c) => {
            const b = data.budgets.find((x) => x.category_id === c.id);
            const s = spent.get(c.id) ?? 0;
            return (
              <li key={c.id} className="px-4 py-3">
                {editing === c.id ? (
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); save(c.id); }}>
                    <span className="self-center flex-1 font-medium">{c.name}</span>
                    <input className="input w-36" inputMode="numeric" autoFocus placeholder="Rp" value={val} onChange={(e) => setVal(formatInput(e.target.value))} />
                    <button className="btn-primary">OK</button>
                  </form>
                ) : (
                  <button className="w-full text-left" onClick={() => { setEditing(c.id); setVal(b ? formatInput(String(b.amount)) : ""); }}>
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{c.name}</span>
                      <span className={b && s > b.amount ? "text-rose-600 font-medium" : "text-slate-500"}>
                        {b ? `${formatRp(s)} / ${formatRp(b.amount)}` : s ? `${formatRp(s)} · atur anggaran` : "Atur anggaran"}
                      </span>
                    </div>
                    {b && <div className="mt-1.5"><Progress value={s} max={b.amount} /></div>}
                    {b && s > b.amount && <p className="mt-1 text-xs text-rose-600">Lewat {formatRp(s - b.amount)}</p>}
                    {b && s <= b.amount && <p className="mt-1 text-xs text-slate-400">Sisa {formatRp(b.amount - s)}</p>}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
