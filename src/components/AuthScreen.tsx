"use client";
import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function AuthScreen() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const sb = getSupabase();
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg({ text: error.message === "Invalid login credentials" ? "Email atau kata sandi salah." : error.message });
    } else {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) setMsg({ text: error.message });
      else if (!data.session) setMsg({ ok: true, text: "Akun dibuat. Cek email kamu dan klik link konfirmasi, lalu masuk." });
    }
    setBusy(false);
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-b from-emerald-600 to-emerald-800 p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="text-center">
          <div className="text-4xl">💰</div>
          <h1 className="mt-2 text-xl font-bold">Keuanganku</h1>
          <p className="text-sm text-slate-500">{mode === "login" ? "Masuk ke akunmu" : "Buat akun baru"}</p>
        </div>
        <label className="block">
          <span className="label">Email</span>
          <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label className="block">
          <span className="label">Kata sandi</span>
          <input className="input" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} />
        </label>
        {msg && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-600"}`}>{msg.text}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? "Memproses..." : mode === "login" ? "Masuk" : "Daftar"}</button>
        <p className="text-center text-sm text-slate-500">
          {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
          <button type="button" className="font-medium text-emerald-700" onClick={() => { setMode(mode === "login" ? "signup" : "login"); setMsg(null); }}>
            {mode === "login" ? "Daftar" : "Masuk"}
          </button>
        </p>
      </form>
    </main>
  );
}
