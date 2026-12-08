"use client";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { currentMonth } from "@/lib/format";
import { useData } from "@/lib/useData";
import type { Transaction } from "@/lib/types";
import AuthScreen from "./AuthScreen";
import Dashboard from "./Dashboard";
import Transactions from "./Transactions";
import Budgets from "./Budgets";
import Settings from "./Settings";
import TxForm from "./TxForm";
import ImportModal from "./ImportModal";
import WalletForm from "./WalletForm";
import AdjustBalance from "./AdjustBalance";
import { walletBalances } from "@/lib/useData";
import type { Wallet } from "@/lib/types";

type Tab = "home" | "tx" | "budget" | "settings";
const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "home", label: "Ringkasan", icon: "📊" },
  { id: "tx", label: "Transaksi", icon: "🧾" },
  { id: "budget", label: "Anggaran", icon: "🎯" },
  { id: "settings", label: "Pengaturan", icon: "⚙️" },
];

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    if (!supabaseConfigured) return;
    const sb = getSupabase();
    sb.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    return () => data.subscription.unsubscribe();
  }, []);

  if (!supabaseConfigured)
    return (
      <main className="mx-auto max-w-md p-6 text-sm">
        <h1 className="mb-2 text-lg font-bold">Supabase belum disambungkan</h1>
        <p>Isi <code>NEXT_PUBLIC_SUPABASE_URL</code> dan <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> di Environment Variables Vercel (atau file <code>.env.local</code>), lalu deploy ulang.</p>
      </main>
    );
  if (session === undefined) return <Loading />;
  if (!session) return <AuthScreen />;
  return <Main userId={session.user.id} email={session.user.email ?? ""} />;
}

function Loading() {
  return <div className="flex min-h-dvh items-center justify-center text-slate-400">Memuat...</div>;
}

function Main({ userId, email }: { userId: string; email: string }) {
  const { data, error, reload } = useData(userId);
  const [tab, setTab] = useState<Tab>("home");
  const [month, setMonth] = useState(currentMonth());
  const [form, setForm] = useState<{ tx?: Transaction } | null>(null);
  const [importing, setImporting] = useState(false);
  const [walletForm, setWalletForm] = useState<{ wallet?: Wallet } | null>(null);
  const [adjust, setAdjust] = useState<Wallet | null>(null);

  if (error) return <div className="p-6 text-rose-600">Gagal memuat data: {error}</div>;
  if (!data) return <Loading />;

  return (
    <div className="min-h-dvh bg-slate-50 pb-24 sm:pb-8">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
          <span className="text-lg font-bold text-emerald-700">💰 Ngepet</span>
          <nav className="ml-auto hidden gap-1 sm:flex">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === t.id ? "bg-emerald-50 text-emerald-700" : "text-slate-600 hover:bg-slate-100"}`}>
                {t.label}
              </button>
            ))}
          </nav>
          <button onClick={() => setForm({})} className="btn-primary hidden sm:block">+ Transaksi</button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl p-4">
        {tab === "home" && <Dashboard data={data} month={month} setMonth={setMonth} onWallet={(wallet) => setWalletForm({ wallet })} />}
        {tab === "tx" && <Transactions data={data} month={month} setMonth={setMonth} onEdit={(tx) => setForm({ tx })} onImport={() => setImporting(true)} />}
        {tab === "budget" && <Budgets data={data} month={month} setMonth={setMonth} reload={reload} />}
        {tab === "settings" && <Settings data={data} reload={reload} email={email} onWallet={(wallet) => setWalletForm({ wallet })} />}
      </main>

      <button
        onClick={() => setForm({})}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-3xl text-white shadow-lg sm:hidden"
        aria-label="Tambah transaksi"
      >
        +
      </button>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] sm:hidden">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-col items-center py-2 text-xs ${tab === t.id ? "text-emerald-700 font-medium" : "text-slate-500"}`}>
            <span className="text-lg">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      {walletForm && (
        <WalletForm
          wallet={walletForm.wallet}
          balance={walletForm.wallet ? walletBalances(data).get(walletForm.wallet.id) ?? 0 : undefined}
          onClose={() => setWalletForm(null)}
          onSaved={reload}
          onAdjust={() => { setAdjust(walletForm.wallet!); setWalletForm(null); }}
        />
      )}
      {adjust && <AdjustBalance wallet={adjust} current={walletBalances(data).get(adjust.id) ?? 0} onClose={() => setAdjust(null)} onSaved={reload} />}
      {importing && <ImportModal data={data} onClose={() => setImporting(false)} onSaved={reload} />}
      {form && <TxForm data={data} tx={form.tx} onClose={() => setForm(null)} onSaved={reload} />}
    </div>
  );
}
