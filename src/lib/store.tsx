import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  CashEntry,
  DataState,
  Expense,
  Party,
  Sale,
} from "./types";
import { uid, todayISO } from "./format";

const STORAGE_KEY = "hisabkhata.v1";

function seed(): DataState {
  const now = Date.now();
  const day = 86400000;
  const iso = (offsetDays: number) =>
    new Date(now - offsetDays * day).toISOString();

  const parties: Party[] = [
    { id: uid(), name: "Ravi General Stores", phone: "+91 98765 43210", balance: 4200 },
    { id: uid(), name: "Meena Tailors", phone: "+91 99887 66554", balance: 1750 },
    { id: uid(), name: "Anwar Bhai Provisions", phone: "+91 91234 56789", balance: -950 },
    { id: uid(), name: "Lakshmi Wholesale", phone: "+91 90123 45678", balance: 8800 },
  ];

  const sales: Sale[] = [
    { id: uid(), date: iso(0), item: "Groceries (bill #1042)", amount: 1850, mode: "cash" },
    { id: uid(), date: iso(0), party: "Ravi General Stores", item: "Tea & snacks supply", amount: 2400, mode: "credit" },
    { id: uid(), date: iso(1), item: "Stationery pack", amount: 640, mode: "upi" },
    { id: uid(), date: iso(1), party: "Meena Tailors", item: "Cold drinks crate", amount: 1750, mode: "credit" },
    { id: uid(), date: iso(2), item: "Daily essentials", amount: 1120, mode: "cash" },
    { id: uid(), date: iso(3), party: "Lakshmi Wholesale", item: "Biscuit carton", amount: 3300, mode: "credit" },
    { id: uid(), date: iso(5), item: "Festival gift box", amount: 2600, mode: "upi" },
  ];

  const expenses: Expense[] = [
    { id: uid(), date: iso(0), category: "Electricity", note: "Shop meter", amount: 1450 },
    { id: uid(), date: iso(1), category: "Transport", note: "Goods pickup", amount: 320 },
    { id: uid(), date: iso(2), category: "Rent", note: "Monthly shop rent", amount: 9000 },
    { id: uid(), date: iso(3), category: "Staff", note: "Helper wage", amount: 2500 },
    { id: uid(), date: iso(6), category: "Misc", note: "Packaging material", amount: 540 },
  ];

  const cash: CashEntry[] = [
    { id: uid(), date: iso(0), type: "in", note: "Morning cash sales", amount: 3100 },
    { id: uid(), date: iso(0), type: "out", note: "Change for till", amount: 2000 },
    { id: uid(), date: iso(1), type: "in", note: "UPI settlement", amount: 640 },
    { id: uid(), date: iso(2), type: "out", note: "Supplier advance", amount: 1500 },
  ];

  return {
    shopName: "Sharma Kirana Store",
    currency: "₹",
    parties,
    sales,
    expenses,
    cash,
  };
}

function load(): DataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DataState;
  } catch {
    /* ignore corrupt storage */
  }
  const initial = seed();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  } catch {
    /* ignore */
  }
  return initial;
}

type StoreContextValue = {
  data: DataState;
  setShopName: (name: string) => void;
  addParty: (p: Omit<Party, "id" | "balance"> & { balance?: number }) => void;
  addSale: (s: Omit<Sale, "id" | "date"> & { date?: string }) => void;
  addExpense: (e: Omit<Expense, "id" | "date"> & { date?: string }) => void;
  addCash: (c: Omit<CashEntry, "id" | "date"> & { date?: string }) => void;
  reset: () => void;
};

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DataState>(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* ignore */
    }
  }, [data]);

  const setShopName = useCallback((name: string) => {
    setData((d) => ({ ...d, shopName: name }));
  }, []);

  const addParty = useCallback<StoreContextValue["addParty"]>((p) => {
    setData((d) => ({
      ...d,
      parties: [
        ...d.parties,
        { id: uid(), balance: p.balance ?? 0, name: p.name, phone: p.phone },
      ],
    }));
  }, []);

  const addSale = useCallback<StoreContextValue["addSale"]>((s) => {
    setData((d) => {
      let parties = d.parties;
      // A credit sale to a known party increases what they owe the shop.
      if (s.mode === "credit" && s.party) {
        parties = d.parties.map((p) =>
          p.name === s.party ? { ...p, balance: p.balance + s.amount } : p
        );
      }
      return {
        ...d,
        parties,
        sales: [{ id: uid(), date: s.date ?? todayISO(), ...s }, ...d.sales],
      };
    });
  }, []);

  const addExpense = useCallback<StoreContextValue["addExpense"]>((e) => {
    setData((d) => ({
      ...d,
      expenses: [{ id: uid(), date: e.date ?? todayISO(), ...e }, ...d.expenses],
    }));
  }, []);

  const addCash = useCallback<StoreContextValue["addCash"]>((c) => {
    setData((d) => ({
      ...d,
      cash: [{ id: uid(), date: c.date ?? todayISO(), ...c }, ...d.cash],
    }));
  }, []);

  const reset = useCallback(() => setData(seed()), []);

  const value = useMemo<StoreContextValue>(
    () => ({ data, setShopName, addParty, addSale, addExpense, addCash, reset }),
    [data, setShopName, addParty, addSale, addExpense, addCash, reset]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used within StoreProvider");
  return ctx;
}

/** Derived totals used across the dashboard. */
export function useTotals() {
  const { data } = useStore();
  return useMemo(() => {
    const salesToday = data.sales
      .filter((s) => new Date(s.date).toDateString() === new Date().toDateString())
      .reduce((a, s) => a + s.amount, 0);
    const totalSales = data.sales.reduce((a, s) => a + s.amount, 0);
    const totalExpenses = data.expenses.reduce((a, e) => a + e.amount, 0);
    const cashIn = data.cash.filter((c) => c.type === "in").reduce((a, c) => a + c.amount, 0);
    const cashOut = data.cash.filter((c) => c.type === "out").reduce((a, c) => a + c.amount, 0);
    const cashInHand = cashIn - cashOut + data.sales.filter((s) => s.mode === "cash").reduce((a, s) => a + s.amount, 0);
    const receivables = data.parties
      .filter((p) => p.balance > 0)
      .reduce((a, p) => a + p.balance, 0);
    const payables = data.parties
      .filter((p) => p.balance < 0)
      .reduce((a, p) => a + Math.abs(p.balance), 0);
    return {
      salesToday,
      totalSales,
      totalExpenses,
      cashInHand,
      receivables,
      payables,
      profit: totalSales - totalExpenses,
    };
  }, [data]);
}
