"use client";
import { useMemo } from "react";
import { Bar, BarChart, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatRp, monthKey, monthLabel, shiftMonth } from "@/lib/format";
import { isAdjustment, walletBalances, type Data } from "@/lib/useData";
import { Card, MonthPicker, Progress } from "./ui";
import BankCard from "./BankCard";
import type { Wallet } from "@/lib/types";

const COLORS = ["#10b981", "#0ea5e9", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899", "#14b8a6", "#f97316", "#64748b", "#84cc16"];
const short = (n: number) =>
  n >= 1e9 ? `${+(n / 1e9).toFixed(1)}M` : n >= 1e6 ? `${+(n / 1e6).toFixed(1)}jt` : n >= 1e3 ? `${+(n / 1e3).toFixed(0)}rb` : String(n);

export default function Dashboard({ data, month, setMonth, onWallet }: { data: Data; month: string; setMonth: (m: string) => void; onWallet: (w?: Wallet) => void }) {
  const stats = useMemo(() => {
    const real = data.transactions.filter((t) => !isAdjustment(t));
    const inMonth = real.filter((t) => monthKey(t.date) === month);
    const income = inMonth.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
    const expense = inMonth.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);

    const byCat = new Map<string, number>();
    for (const t of inMonth) if (t.type === "expense") byCat.set(t.category_id ?? "", (byCat.get(t.category_id ?? "") ?? 0) + t.amount);
    const catName = (id: string) => data.categories.find((c) => c.id === id)?.name ?? "Tanpa kategori";
    const pie = [...byCat.entries()].map(([id, value]) => ({ id, name: catName(id), value })).sort((a, b) => b.value - a.value);

    const months = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5));
    const bars = months.map((m) => {
      const tx = real.filter((t) => monthKey(t.date) === m);
      return {
        name: monthLabel(m, true),
        Pemasukan: tx.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0),
        Pengeluaran: tx.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0),
      };
    });

    const bal = walletBalances(data);
    const total = [...bal.values()].reduce((s, v) => s + v, 0);
    const budgets = data.budgets
      .map((b) => ({ ...b, name: catName(b.category_id), spent: byCat.get(b.category_id) ?? 0 }))
      .sort((a, b) => b.spent / b.amount - a.spent / a.amount);
    return { income, expense, pie, bars, bal, total, budgets };
  }, [data, month]);

  return (
    <div className="space-y-4">
      <section>
        <div className="mb-2 flex items-end justify-between">
          <div>
            <p className="text-sm text-slate-500">Total saldo</p>
            <p className="text-3xl font-bold tracking-tight">{formatRp(stats.total)}</p>
          </div>
          <button className="btn-ghost text-sm text-emerald-700" onClick={() => onWallet()}>+ Kartu</button>
        </div>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
          {data.wallets.map((w) => (
            <BankCard key={w.id} wallet={w} balance={stats.bal.get(w.id) ?? 0} onClick={() => onWallet(w)} />
          ))}
        </div>
      </section>

      <div className="flex justify-center"><MonthPicker value={month} onChange={setMonth} /></div>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card className="p-3! sm:p-4!"><p className="text-xs text-slate-500">Pemasukan</p><p className="font-semibold text-emerald-600 text-[13px] sm:text-lg break-words">{formatRp(stats.income)}</p></Card>
        <Card className="p-3! sm:p-4!"><p className="text-xs text-slate-500">Pengeluaran</p><p className="font-semibold text-rose-600 text-[13px] sm:text-lg break-words">{formatRp(stats.expense)}</p></Card>
        <Card className="p-3! sm:p-4!"><p className="text-xs text-slate-500">Selisih</p><p className={`font-semibold text-[13px] sm:text-lg break-words ${stats.income - stats.expense >= 0 ? "text-slate-800" : "text-rose-600"}`}>{formatRp(stats.income - stats.expense)}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h3 className="mb-2 font-semibold">Pengeluaran per kategori</h3>
          {stats.pie.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">Belum ada pengeluaran bulan ini.</p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={stats.pie} dataKey="value" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                      {stats.pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatRp(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {stats.pie.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="flex-1">{p.name}</span>
                    <span className="text-slate-400">{Math.round((p.value / stats.expense) * 100)}%</span>
                    <span className="w-32 text-right font-medium">{formatRp(p.value)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        <Card>
          <h3 className="mb-2 font-semibold">6 bulan terakhir</h3>
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={stats.bars} margin={{ left: -10 }}>
                <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis fontSize={12} tickFormatter={short} tickLine={false} axisLine={false} />
                <Tooltip formatter={(v) => formatRp(Number(v))} cursor={{ fill: "#f1f5f9" }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Pemasukan" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Pengeluaran" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {stats.budgets.length > 0 && (
        <Card>
          <h3 className="mb-3 font-semibold">Anggaran bulan ini</h3>
          <ul className="space-y-3">
            {stats.budgets.map((b) => (
              <li key={b.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{b.name}</span>
                  <span className={b.spent > b.amount ? "text-rose-600 font-medium" : "text-slate-500"}>
                    {formatRp(b.spent)} / {formatRp(b.amount)}
                  </span>
                </div>
                <Progress value={b.spent} max={b.amount} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
