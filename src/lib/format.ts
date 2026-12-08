const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});
export const formatRp = (n: number) => rupiah.format(n);

export const MONTHS = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

export const monthKey = (d: string) => d.slice(0, 7); // "YYYY-MM"
export const currentMonth = () => todayStr().slice(0, 7);
export function todayStr() {
  const d = new Date();
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
export function monthLabel(key: string, short = false) {
  const [y, m] = key.split("-").map(Number);
  const name = MONTHS[m - 1];
  return short ? `${name.slice(0, 3)} ${String(y).slice(2)}` : `${name} ${y}`;
}
export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function formatDate(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return `${day} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
}
/** "1.250.000" -> 1250000 */
export const parseAmount = (s: string) => Number(s.replace(/[^\d]/g, "")) || 0;
export const formatInput = (s: string) => {
  const n = parseAmount(s);
  return n ? n.toLocaleString("id-ID") : "";
};

export const DEFAULT_CATEGORIES: { name: string; type: "income" | "expense" }[] = [
  { name: "Gaji", type: "income" },
  { name: "Bonus", type: "income" },
  { name: "Lainnya", type: "income" },
  { name: "Makan & Minum", type: "expense" },
  { name: "Transportasi", type: "expense" },
  { name: "Belanja", type: "expense" },
  { name: "Tagihan & Listrik", type: "expense" },
  { name: "Pulsa & Internet", type: "expense" },
  { name: "Kesehatan", type: "expense" },
  { name: "Hiburan", type: "expense" },
  { name: "Lainnya", type: "expense" },
];
