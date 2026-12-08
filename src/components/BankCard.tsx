"use client";
import { bankFor } from "@/lib/banks";
import { formatRp } from "@/lib/format";
import type { Wallet } from "@/lib/types";

export default function BankCard({ wallet, balance, onClick, small }: { wallet: Wallet; balance: number; onClick?: () => void; small?: boolean }) {
  const bank = bankFor(wallet);
  const color = bank.text ?? "#fff";
  const kindLabel = bank.kind === "cash" ? "Uang tunai" : bank.kind === "ewallet" ? "E-wallet" : "Kartu debit";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative shrink-0 overflow-hidden rounded-2xl text-left shadow-md transition active:scale-[0.98] ${small ? "w-64 h-40" : "w-72 h-44 sm:w-80 sm:h-48"} p-4 snap-start`}
      style={{ background: `linear-gradient(135deg, ${bank.from}, ${bank.to})`, color }}
    >
      {/* hiasan lingkaran */}
      <span className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-16 -right-4 h-40 w-40 rounded-full bg-white/10" />

      <div className="relative flex h-full flex-col">
        <div className="flex items-start justify-between">
          <span className="text-lg font-extrabold tracking-tight">{bank.name}</span>
          <span className="text-[10px] uppercase tracking-wider opacity-80">{kindLabel}</span>
        </div>

        <div className="mt-2 flex items-center gap-3">
          {bank.kind === "cash" ? (
            <span className="text-2xl">💵</span>
          ) : bank.kind === "ewallet" ? (
            <span className="text-2xl">📱</span>
          ) : (
            <span className="h-7 w-9 rounded-md bg-gradient-to-br from-yellow-200 to-yellow-500 ring-1 ring-black/10" aria-hidden />
          )}
          <span className={`whitespace-nowrap font-mono opacity-90 ${small ? "text-xs tracking-wider" : "text-sm tracking-widest"}`}>
            {bank.kind !== "bank" ? "" : wallet.card_last4 ? `•••• •••• •••• ${wallet.card_last4}` : "•••• •••• •••• ••••"}
          </span>
        </div>

        <div className="mt-auto">
          <p className="text-[11px] opacity-80">{wallet.name}</p>
          <p className={`${small ? "text-xl" : "text-2xl"} font-bold tracking-tight`}>{formatRp(balance)}</p>
        </div>
      </div>
    </button>
  );
}
