export type Party = {
  id: string;
  name: string;
  phone?: string;
  /** Positive = they owe the shop (receivable); negative = advance paid by shop */
  balance: number;
};

export type SaleMode = "cash" | "credit" | "upi";

export type Sale = {
  id: string;
  date: string; // ISO timestamp
  party?: string; // party name, for credit sales
  item: string;
  amount: number;
  mode: SaleMode;
};

export type Expense = {
  id: string;
  date: string; // ISO timestamp
  category: string;
  note?: string;
  amount: number;
};

export type CashEntry = {
  id: string;
  date: string; // ISO timestamp
  type: "in" | "out";
  note: string;
  amount: number;
};

export type DataState = {
  shopName: string;
  currency: string;
  parties: Party[];
  sales: Sale[];
  expenses: Expense[];
  cash: CashEntry[];
};
