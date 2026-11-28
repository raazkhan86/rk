import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { supabase } from "./supabase";
import type { User } from "@supabase/supabase-js";
import type { CashEntry, DataState, Expense, Party, Sale, SaleMode } from "./types";

const today = () => new Date().toISOString().slice(0, 10);

const emptyData: DataState = {
  shopName: "",
  currency: "₹",
  parties: [],
  sales: [],
  expenses: [],
  cash: [],
};

type StoreContextValue = {
  user: User | null;
  shopId: string | null;
  shopName: string;
  loading: boolean;
  authLoading: boolean;
  data: DataState;
  refresh: () => Promise<void>;
  signUp: (email: string, password: string, shopName: string) => Promise<{ error?: string }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  addParty: (p: { name: string; phone?: string; balance?: number }) => Promise<void>;
  addSale: (s: { item: string; amount: number; mode: SaleMode; party?: string }) => Promise<void>;
  addExpense: (e: { category: string; note?: string; amount: number }) => Promise<void>;
  addCash: (c: { type: "in" | "out"; note: string; amount: number }) => Promise<void>;
};

const StoreContext = createContext<StoreContextValue | null>(null);

async function ensureShop(user: User, fallbackName?: string): Promise<string> {
  const { data: existing } = await supabase
    .from("shops")
    .select("id, name")
    .eq("owner_id", user.id)
    .maybeSingle();
  if (existing) return existing.id;
  const name = fallbackName || user.email?.split("@")[0] + "'s Shop" || "My Shop";
  const { data: created, error } = await supabase
    .from("shops")
    .insert({ owner_id: user.id, name, business_type: "kirana", currency: "₹" })
    .select("id")
    .single();
  if (error) {
    // Race with the auth-state listener: another call may have created the
    // shop between our select and insert (owner_id is UNIQUE) — re-read it.
    const { data: retry } = await supabase
      .from("shops")
      .select("id")
      .eq("owner_id", user.id)
      .maybeSingle();
    if (retry) return retry.id;
    throw error;
  }
  return created.id;
}

async function loadData(shopId: string, shopName: string): Promise<DataState> {
  const [partiesRes, txRes, cashRes] = await Promise.all([
    supabase.from("parties").select("*").eq("shop_id", shopId).eq("party_type", "customer"),
    supabase.from("party_transactions").select("*").eq("shop_id", shopId),
    supabase
      .from("cash_entries")
      .select("*")
      .eq("shop_id", shopId)
      .order("entry_date", { ascending: false }),
  ]);

  const partiesRaw = partiesRes.data ?? [];
  const tx = txRes.data ?? [];
  const cash = cashRes.data ?? [];

  const parties: Party[] = partiesRaw.map((p) => {
    const got = tx
      .filter((t) => t.party_id === p.id && t.direction === "got")
      .reduce((a, t) => a + Number(t.amount), 0);
    const gave = tx
      .filter((t) => t.party_id === p.id && t.direction === "gave")
      .reduce((a, t) => a + Number(t.amount), 0);
    return {
      id: p.id,
      name: p.name,
      phone: p.phone ?? undefined,
      balance: gave - got,
    };
  });

  const cashSales: Sale[] = cash
    .filter((c) => c.entry_type === "sale")
    .map((c) => ({
      id: c.id,
      date: c.entry_date,
      item: c.category ?? "Sale",
      amount: Number(c.amount),
      mode: (c.payment_mode === "qr" ? "upi" : "cash") as SaleMode,
      party: c.note ?? undefined,
    }));

  const creditSales: Sale[] = tx
    .filter((t) => t.direction === "gave")
    .map((t) => {
      const party = partiesRaw.find((p) => p.id === t.party_id);
      return {
        id: t.id,
        date: t.entry_date,
        item: t.note ?? "Credit sale",
        amount: Number(t.amount),
        mode: "credit" as SaleMode,
        party: party?.name,
      };
    });

  const sales = [...cashSales, ...creditSales];

  const expenses: Expense[] = cash
    .filter((c) => c.entry_type === "expense")
    .map((c) => ({
      id: c.id,
      date: c.entry_date,
      category: c.category ?? "Expense",
      note: c.note ?? undefined,
      amount: Number(c.amount),
    }));

  const cashEntries: CashEntry[] = [
    ...cash
      .filter((c) => c.entry_type === "income" || c.entry_type === "sale")
      .map((c) => ({
        id: c.id as string,
        date: c.entry_date as string,
        type: "in" as const,
        note: (c.note || c.category || "Cash in") as string,
        amount: Number(c.amount),
      })),
    ...cash
      .filter((c) => c.entry_type === "expense")
      .map((c) => ({
        id: c.id as string,
        date: c.entry_date as string,
        type: "out" as const,
        note: (c.note || c.category || "Cash out") as string,
        amount: Number(c.amount),
      })),
  ];

  return { shopName, currency: "₹", parties, sales, expenses, cash: cashEntries };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [shopName, setShopName] = useState("");
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [data, setData] = useState<DataState>(emptyData);

  const loadAndSet = useCallback(async (sid: string, sname: string) => {
    const d = await loadData(sid, sname);
    setData(d);
  }, []);

  const refresh = useCallback(async () => {
    if (!shopId) return;
    try {
      await loadAndSet(shopId, shopName);
    } catch (err) {
      console.error("refresh failed:", err);
    }
  }, [shopId, shopName, loadAndSet]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: sess }) => {
      const u = sess.session?.user ?? null;
      setUser(u);
      if (u) {
        ensureShop(u)
          .then(async (sid) => {
            if (!active) return;
            setShopId(sid);
            const { data: shop } = await supabase
              .from("shops")
              .select("name")
              .eq("id", sid)
              .maybeSingle();
            const sname = shop?.name ?? u.email?.split("@")[0] ?? "My Shop";
            setShopName(sname);
            await loadAndSet(sid, sname);
          })
          .catch(() => {});
      }
      setLoading(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        ensureShop(u)
          .then(async (sid) => {
            setShopId(sid);
            const { data: shop } = await supabase
              .from("shops")
              .select("name")
              .eq("id", sid)
              .maybeSingle();
            const sname = shop?.name ?? u.email?.split("@")[0] ?? "My Shop";
            setShopName(sname);
            await loadAndSet(sid, sname);
          })
          .catch(() => {});
      } else {
        setShopId(null);
        setData(emptyData);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadAndSet]);

  const signUp: StoreContextValue["signUp"] = async (email, password, name) => {
    setAuthLoading(true);
    try {
      const { data: res, error } = await supabase.auth.signUp({ email, password });
      if (error) return { error: error.message };
      if (res.user) {
        const sid = await ensureShop(res.user, name);
        setShopId(sid);
        setShopName(name);
        await loadAndSet(sid, name);
      }
      return {};
    } finally {
      setAuthLoading(false);
    }
  };

  const signIn: StoreContextValue["signIn"] = async (email, password) => {
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      return {};
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  const addParty: StoreContextValue["addParty"] = async (p) => {
    if (!shopId) return;
    const { data: created, error } = await supabase
      .from("parties")
      .insert({
        shop_id: shopId,
        party_type: "customer",
        name: p.name,
        phone: p.phone ?? null,
      })
      .select("id")
      .single();
    if (error) {
      console.error("addParty failed:", error.message);
      return;
    }
    // Opening balance is stored as an initial khata transaction:
    // positive → party owes you ("gave"), negative → you owe them ("got").
    const opening = Number(p.balance) || 0;
    if (created && opening !== 0) {
      await supabase.from("party_transactions").insert({
        shop_id: shopId,
        party_id: created.id,
        direction: opening > 0 ? "gave" : "got",
        amount: Math.abs(opening),
        payment_mode: "credit",
        note: "Opening balance",
        entry_date: today(),
      });
    }
    await refresh();
  };

  const addSale: StoreContextValue["addSale"] = async (s) => {
    if (!shopId) return;
    try {
      if (s.mode === "credit") {
        let partyId: string | null = null;
        if (s.party) {
          const { data: existing } = await supabase
            .from("parties")
            .select("id")
            .eq("shop_id", shopId)
            .eq("name", s.party)
            .maybeSingle();
          if (existing) {
            partyId = existing.id;
          } else {
            const { data: created } = await supabase
              .from("parties")
              .insert({ shop_id: shopId, party_type: "customer", name: s.party })
              .select("id")
              .single();
            partyId = created?.id ?? null;
          }
        }
        await supabase.from("party_transactions").insert({
          shop_id: shopId,
          party_id: partyId,
          direction: "gave",
          amount: s.amount,
          payment_mode: "credit",
          note: s.item,
          entry_date: today(),
        });
      } else {
        await supabase.from("cash_entries").insert({
          shop_id: shopId,
          entry_type: "sale",
          category: s.item,
          amount: s.amount,
          payment_mode: s.mode === "upi" ? "qr" : "cash",
          note: s.party ?? null,
          entry_date: today(),
        });
      }
      await refresh();
    } catch (err) {
      console.error("addSale failed:", err);
    }
  };

  const addExpense: StoreContextValue["addExpense"] = async (e) => {
    if (!shopId) return;
    try {
      await supabase.from("cash_entries").insert({
        shop_id: shopId,
        entry_type: "expense",
        category: e.category,
        amount: e.amount,
        note: e.note ?? null,
        payment_mode: "cash",
        entry_date: today(),
      });
      await refresh();
    } catch (err) {
      console.error("addExpense failed:", err);
    }
  };

  const addCash: StoreContextValue["addCash"] = async (c) => {
    if (!shopId) return;
    try {
      await supabase.from("cash_entries").insert({
        shop_id: shopId,
        entry_type: c.type === "in" ? "income" : "expense",
        category: "cash",
        amount: c.amount,
        note: c.note,
        payment_mode: "cash",
        entry_date: today(),
      });
      await refresh();
    } catch (err) {
      console.error("addCash failed:", err);
    }
  };

  const value = useMemo<StoreContextValue>(
    () => ({
      user,
      shopId,
      shopName,
      loading,
      authLoading,
      data,
      refresh,
      signUp,
      signIn,
      signOut,
      addParty,
      addSale,
      addExpense,
      addCash,
    }),
    [user, shopId, shopName, loading, authLoading, data, refresh, signUp, signIn, signOut, addParty, addSale, addExpense, addCash]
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
    const cashInHand = cashIn - cashOut;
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
