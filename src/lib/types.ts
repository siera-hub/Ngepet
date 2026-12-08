export type TxType = "income" | "expense" | "transfer";

export interface Wallet {
  id: string;
  name: string;
  initial_balance: number;
  bank?: string | null;
  card_last4?: string | null;
}
export interface Category {
  id: string;
  name: string;
  type: "income" | "expense";
}
export interface Transaction {
  id: string;
  type: TxType;
  amount: number;
  date: string;
  note: string | null;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
}
export interface Budget {
  id: string;
  category_id: string;
  amount: number;
}
