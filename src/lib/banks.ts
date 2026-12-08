export interface Bank {
  id: string;
  name: string;
  kind: "bank" | "ewallet" | "cash";
  from: string;
  to: string;
  text?: string;
}

// Warna kartu dibuat mirip warna khas masing-masing bank/e-wallet.
export const BANKS: Bank[] = [
  { id: "bca", name: "BCA", kind: "bank", from: "#0b5fb0", to: "#003a75" },
  { id: "mandiri", name: "Mandiri", kind: "bank", from: "#0a3d7a", to: "#021e45" },
  { id: "bri", name: "BRI", kind: "bank", from: "#0a5aa8", to: "#00305f" },
  { id: "bni", name: "BNI", kind: "bank", from: "#f26522", to: "#006885" },
  { id: "bsi", name: "BSI", kind: "bank", from: "#00a39d", to: "#00625e" },
  { id: "btn", name: "BTN", kind: "bank", from: "#1a4c9c", to: "#f2a900" },
  { id: "cimb", name: "CIMB Niaga", kind: "bank", from: "#a6192e", to: "#5c0010" },
  { id: "danamon", name: "Danamon", kind: "bank", from: "#f58220", to: "#b34d00" },
  { id: "permata", name: "PermataBank", kind: "bank", from: "#2e7d32", to: "#0d3d12" },
  { id: "ocbc", name: "OCBC", kind: "bank", from: "#e2231a", to: "#7d0f0a" },
  { id: "jago", name: "Bank Jago", kind: "bank", from: "#ffb300", to: "#f57c00", text: "#2b1a00" },
  { id: "seabank", name: "SeaBank", kind: "bank", from: "#ff6a3d", to: "#c4381a" },
  { id: "blu", name: "blu by BCA", kind: "bank", from: "#33c2f0", to: "#0077b6" },
  { id: "jenius", name: "Jenius", kind: "bank", from: "#00a6e2", to: "#005a8c" },
  { id: "gopay", name: "GoPay", kind: "ewallet", from: "#00aed6", to: "#00880f" },
  { id: "ovo", name: "OVO", kind: "ewallet", from: "#6a4bc4", to: "#35207a" },
  { id: "dana", name: "DANA", kind: "ewallet", from: "#1a9cf0", to: "#0a5fb0" },
  { id: "shopeepay", name: "ShopeePay", kind: "ewallet", from: "#ff5722", to: "#c62f0c" },
  { id: "cash", name: "Tunai", kind: "cash", from: "#10b981", to: "#047857" },
  { id: "other", name: "Lainnya", kind: "bank", from: "#475569", to: "#1e293b" },
];

export const getBank = (id?: string | null) => BANKS.find((b) => b.id === id) ?? BANKS.find((b) => b.id === "other")!;

/** Tebak bank dari nama dompet untuk dompet lama yang belum diatur. */
export function bankFor(w: { bank?: string | null; name: string }): Bank {
  if (w.bank) return getBank(w.bank);
  const n = w.name.toLowerCase();
  if (/tunai|cash|dompet/.test(n)) return getBank("cash");
  const hit = BANKS.find((b) => b.id !== "other" && n.includes(b.name.toLowerCase().split(" ")[0]));
  return hit ?? getBank("other");
}
