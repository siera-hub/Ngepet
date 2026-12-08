// Membaca file mutasi rekening (CSV / Excel) dari berbagai bank menjadi daftar transaksi.

export type Cell = string | number | boolean | Date | null;
export interface ParsedRow {
  date: string; // YYYY-MM-DD
  description: string;
  amount: number;
  type: "income" | "expense";
}
export interface Mapping {
  header: number; // index baris header
  date: number;
  desc: number;
  mode: "single" | "split";
  amount: number; // mode single
  dc: number; // kolom penanda CR/DB (-1 kalau tidak ada)
  debit: number; // mode split
  credit: number;
  balance: number;
}

const RX = {
  date: /^(tanggal|tgl|date|tanggal transaksi|transaction date|posting date|tgl\.? ?transaksi|waktu)/i,
  desc: /(keterangan|deskripsi|description|uraian|remark|detail|berita|transaksi)/i,
  amount: /^(jumlah|mutasi|amount|nominal|nilai)/i,
  dc: /^(db\/cr|d\/k|dk|cr\/db|jenis|type|tipe|d\/c)$/i,
  debit: /^(debit|debet|db|keluar|pengeluaran|uang keluar|withdrawal)/i,
  credit: /^(kredit|credit|cr|masuk|pemasukan|uang masuk|deposit)/i,
  balance: /^(saldo|balance)/i,
};

/** Parser CSV sederhana dengan dukungan tanda kutip; mendeteksi pemisah , ; atau tab. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const sample = text.split(/\r?\n/).slice(0, 20).join("\n");
  const count = (c: string) => sample.split(c).length;
  const delim = [",", ";", "\t", "|"].sort((a, b) => count(b) - count(a))[0];
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim().replace(/^'/, ""))).filter((r) => r.some((c) => c !== ""));
}

const str = (c: Cell) => (c instanceof Date ? c.toISOString().slice(0, 10) : c == null ? "" : String(c).trim());

export function guessMapping(rows: Cell[][]): Mapping | null {
  for (let h = 0; h < Math.min(rows.length, 40); h++) {
    const cells = rows[h].map((c) => str(c).toLowerCase());
    const find = (rx: RegExp, skip: number[] = []) => cells.findIndex((c, i) => !skip.includes(i) && rx.test(c));
    const date = find(RX.date);
    if (date < 0) continue;
    const debit = find(RX.debit);
    const credit = find(RX.credit);
    const amount = find(RX.amount);
    const dc = find(RX.dc);
    const balance = find(RX.balance);
    let desc = find(RX.desc, [date, debit, credit, amount, balance]);
    if (desc < 0) desc = cells.findIndex((_, i) => ![date, debit, credit, amount, balance, dc].includes(i));
    if (debit >= 0 && credit >= 0)
      return { header: h, date, desc, mode: "split", amount: -1, dc: -1, debit, credit, balance };
    if (amount >= 0) {
      let dcCol = dc;
      if (dcCol < 0) {
        // cari kolom tanpa judul yang isinya CR/DB (seperti mutasi BCA)
        const sample = rows.slice(h + 1, h + 30);
        const width = Math.max(...sample.map((r) => r.length), 0);
        for (let i = 0; i < width && dcCol < 0; i++) {
          if ([date, desc, amount, balance].includes(i)) continue;
          const vals = sample.map((r) => str(r[i] ?? null).toUpperCase()).filter(Boolean);
          if (vals.length && vals.filter((v) => /^(CR|DB|D|K|C|DEBIT|KREDIT|CREDIT|DEBET)$/.test(v)).length >= vals.length * 0.8) dcCol = i;
        }
      }
      return { header: h, date, desc, mode: "single", amount, dc: dcCol, debit: -1, credit: -1, balance };
    }
  }
  return null;
}

/** "1.250.000,00" / "1,250,000.00" / "Rp -50.000" / "50,000.00 DB" -> angka bertanda */
export function parseMoney(c: Cell): number {
  if (typeof c === "number") return c;
  let s = str(c);
  if (!s) return 0;
  const neg = /^-|^\(|-$|\bDB\b|\bD\b$/i.test(s.replace(/rp\.?\s*/i, ""));
  s = s.replace(/[^\d.,]/g, "");
  const lastSep = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let n: number;
  if (lastSep >= 0 && s.length - lastSep - 1 <= 2 && s.length - lastSep - 1 > 0) {
    n = Number(s.slice(0, lastSep).replace(/[.,]/g, "") + "." + s.slice(lastSep + 1));
  } else n = Number(s.replace(/[.,]/g, ""));
  return isNaN(n) ? 0 : neg ? -n : n;
}

const MON: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
const pad = (n: number) => String(n).padStart(2, "0");

export function parseDate(c: Cell, fallbackYear: number): string | null {
  if (c instanceof Date) return `${c.getFullYear()}-${pad(c.getMonth() + 1)}-${pad(c.getDate())}`;
  if (typeof c === "number" && c > 20000 && c < 80000) {
    // nomor tanggal Excel
    const d = new Date(Math.round((c - 25569) * 86400000));
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }
  const s = str(c).toLowerCase();
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2,4}))?/);
  if (m) {
    let y = m[3] ? +m[3] : fallbackYear;
    if (y < 100) y += 2000;
    const d = +m[1], mo = +m[2];
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad(mo)}-${pad(d)}`;
  }
  m = s.match(/^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{2,4})/);
  if (m && MON[m[2]]) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return `${y}-${pad(MON[m[2]])}-${pad(+m[1])}`;
  }
  return null;
}

export function extractRows(rows: Cell[][], map: Mapping, fallbackYear: number) {
  const out: ParsedRow[] = [];
  let lastBalance: number | null = null;
  for (const r of rows.slice(map.header + 1)) {
    const date = parseDate(r[map.date] ?? null, fallbackYear);
    if (!date) continue;
    let signed: number;
    if (map.mode === "split") {
      signed = Math.abs(parseMoney(r[map.credit] ?? null)) - Math.abs(parseMoney(r[map.debit] ?? null));
    } else {
      signed = parseMoney(r[map.amount] ?? null);
      const dcText = `${map.dc >= 0 ? str(r[map.dc] ?? null) : ""} ${str(r[map.amount] ?? null)}`.toUpperCase();
      if (/\b(DB|D|DEBIT|DEBET|K?ELUAR)\b/.test(dcText)) signed = -Math.abs(signed);
      else if (/\b(CR|K|C|KREDIT|CREDIT|MASUK)\b/.test(dcText)) signed = Math.abs(signed);
    }
    if (!signed) continue;
    if (map.balance >= 0) {
      const b = parseMoney(r[map.balance] ?? null);
      if (b || str(r[map.balance] ?? null)) lastBalance = b;
    }
    out.push({
      date,
      description: str(r[map.desc] ?? null).replace(/\s+/g, " "),
      amount: Math.abs(signed),
      type: signed > 0 ? "income" : "expense",
    });
  }
  return { rows: out, lastBalance };
}

const RULES: [RegExp, string][] = [
  [/gaji|payroll|salary/i, "Gaji"],
  [/bonus|thr/i, "Bonus"],
  [/gojek|gopay|grab|ovo|maxim|kai|krl|mrt|transjakarta|pertamina|spbu|shell|tol|e-?toll|parkir|bensin/i, "Transportasi"],
  [/indomaret|alfamart|alfamidi|superindo|hypermart|lotte|tokopedia|shopee|lazada|blibli|tiktok/i, "Belanja"],
  [/pln|listrik|pdam|bpjs|token|tagihan|cicilan|kartu kredit/i, "Tagihan & Listrik"],
  [/telkomsel|indosat|xl|axis|tri |smartfren|pulsa|paket data|indihome|biznet|first ?media|myrepublic/i, "Pulsa & Internet"],
  [/apotek|kimia farma|rumah sakit|rs |klinik|dokter|halodoc/i, "Kesehatan"],
  [/netflix|spotify|youtube|disney|bioskop|cgv|xxi|steam|game/i, "Hiburan"],
  [/resto|cafe|kopi|coffee|starbucks|mcd|kfc|warung|makan|food|bakery|janji jiwa|kenangan/i, "Makan & Minum"],
];

export function guessCategory(desc: string, type: "income" | "expense", cats: { id: string; name: string; type: string }[]) {
  const ofType = cats.filter((c) => c.type === type);
  for (const c of ofType) if (c.name.length > 2 && desc.toLowerCase().includes(c.name.toLowerCase())) return c.id;
  for (const [rx, name] of RULES) {
    if (!rx.test(desc)) continue;
    const hit = ofType.find((c) => c.name === name);
    if (hit) return hit.id;
  }
  return (ofType.find((c) => c.name === "Lainnya") ?? ofType[0])?.id ?? null;
}
