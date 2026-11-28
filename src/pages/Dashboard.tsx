import { useMemo, useState, type ReactNode } from "react";
import Sidebar, { type View } from "../components/Sidebar";
import Topbar from "../components/Topbar";
import Modal from "../components/Modal";
import {
  ArrowDown,
  ArrowUp,
  Khata,
  Receipt,
  Rupee,
  Sales,
  TrendingUp,
  Users,
  Wallet,
} from "../components/icons";
import { useStore, useTotals } from "../lib/store";
import {
  formatCurrency,
  formatDate,
  relativeDay,
  signedCurrency,
} from "../lib/format";
import type { CashEntry, Expense, Party, Sale, SaleMode } from "../lib/types";

const META: Record<View, { title: string; subtitle: string; addLabel: string }> = {
  dashboard: { title: "Dashboard", subtitle: "Your shop at a glance", addLabel: "Add sale" },
  khata: { title: "Khata (Ledger)", subtitle: "Who owes you, and what you owe", addLabel: "Add party" },
  sales: { title: "Sales", subtitle: "Everything you sold", addLabel: "Add sale" },
  expenses: { title: "Expenses", subtitle: "Money going out", addLabel: "Add expense" },
  cash: { title: "Cash", subtitle: "Cash in hand & till movements", addLabel: "Add cash" },
};

type ModalKind = "sale" | "expense" | "cash" | "party" | null;

export default function Dashboard() {
  const [view, setView] = useState<View>("dashboard");
  const [modal, setModal] = useState<ModalKind>(null);
  const store = useStore();
  const totals = useTotals();
  const cur = store.data.currency;

  const openFor = (v: View): ModalKind =>
    v === "khata" ? "party" : v === "expenses" ? "expense" : v === "cash" ? "cash" : "sale";

  const m = META[view];

  return (
    <div className="flex min-h-screen bg-[#f6f7f9]">
      <Sidebar view={view} onNavigate={setView} />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          title={m.title}
          subtitle={m.subtitle}
          addLabel={m.addLabel}
          onAdd={() => setModal(openFor(view))}
        />

        <main className="flex-1 space-y-6 p-4 sm:p-6">
          {view === "dashboard" && (
            <DashboardView totals={totals} cur={cur} store={store} />
          )}
          {view === "khata" && <KhataView store={store} cur={cur} />}
          {view === "sales" && <SalesView store={store} cur={cur} />}
          {view === "expenses" && <ExpensesView store={store} cur={cur} />}
          {view === "cash" && <CashView store={store} cur={cur} />}
        </main>
      </div>

      {modal === "sale" && (
        <SaleModal cur={cur} parties={store.data.parties} onClose={() => setModal(null)} onSave={store.addSale} />
      )}
      {modal === "expense" && (
        <ExpenseModal cur={cur} onClose={() => setModal(null)} onSave={store.addExpense} />
      )}
      {modal === "cash" && (
        <CashModal cur={cur} onClose={() => setModal(null)} onSave={store.addCash} />
      )}
      {modal === "party" && (
        <PartyModal cur={cur} onClose={() => setModal(null)} onSave={store.addParty} />
      )}
    </div>
  );
}

/* ----------------------------- Dashboard ------------------------------ */

function StatCard({
  label,
  value,
  icon,
  tone,
  hint,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  tone: "brand" | "green" | "red" | "slate";
  hint?: string;
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-600",
    green: "bg-emerald-50 text-emerald-600",
    red: "bg-rose-50 text-rose-600",
    slate: "bg-slate-100 text-ink-soft",
  };
  return (
    <div className="card">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-ink-soft">{label}</span>
        <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-faint">{hint}</p>}
    </div>
  );
}

function DashboardView({
  totals,
  cur,
  store,
}: {
  totals: ReturnType<typeof useTotals>;
  cur: string;
  store: ReturnType<typeof useStore>;
}) {
  const chart = useMemo(() => last7Days(store.data.sales, store.data.expenses), [store.data]);
  const max = Math.max(1, ...chart.map((c) => Math.max(c.sales, c.expenses)));

  const recent = useMemo(() => {
    const rows: {
      key: string;
      label: string;
      sub: string;
      amount: number;
      date: string;
      kind: "Sale" | "Expense" | "Cash in" | "Cash out";
    }[] = [
      ...store.data.sales.map((s) => ({
        key: s.id,
        label: s.item,
        sub: s.mode === "credit" ? `Credit · ${s.party ?? "party"}` : s.mode.toUpperCase(),
        amount: s.amount,
        date: s.date,
        kind: "Sale" as const,
      })),
      ...store.data.expenses.map((e) => ({
        key: e.id,
        label: e.category,
        sub: e.note ?? "",
        amount: -e.amount,
        date: e.date,
        kind: "Expense" as const,
      })),
      ...store.data.cash.map((c) => ({
        key: c.id,
        label: c.note,
        sub: c.type === "in" ? "Cash in" : "Cash out",
        amount: c.type === "in" ? c.amount : -c.amount,
        date: c.date,
        kind: c.type === "in" ? ("Cash in" as const) : ("Cash out" as const),
      })),
    ];
    return rows.sort((a, b) => +new Date(b.date) - +new Date(a.date)).slice(0, 6);
  }, [store.data]);

  const topDebtors = store.data.parties
    .filter((p) => p.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 5);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Today's sales" value={formatCurrency(totals.salesToday, cur)} tone="brand" icon={<Sales className="h-5 w-5" />} hint="Recorded today" />
        <StatCard label="Cash in hand" value={formatCurrency(totals.cashInHand, cur)} tone="green" icon={<Wallet className="h-5 w-5" />} hint="Till + cash sales" />
        <StatCard label="Receivables" value={formatCurrency(totals.receivables, cur)} tone="slate" icon={<Users className="h-5 w-5" />} hint="Credit given" />
        <StatCard label="Expenses" value={formatCurrency(totals.totalExpenses, cur)} tone="red" icon={<Receipt className="h-5 w-5" />} hint="All time" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-bold text-ink">Last 7 days</h3>
            <div className="flex items-center gap-4 text-xs text-ink-soft">
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-500" /> Sales</span>
              <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-rose-400" /> Expenses</span>
            </div>
          </div>
          <div className="flex h-44 items-end justify-between gap-2">
            {chart.map((c, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end justify-center gap-1">
                  <div
                    className="w-2.5 rounded-t bg-brand-500"
                    style={{ height: `${(c.sales / max) * 100}%`, minHeight: 3 }}
                    title={`Sales ${formatCurrency(c.sales, cur)}`}
                  />
                  <div
                    className="w-2.5 rounded-t bg-rose-400"
                    style={{ height: `${(c.expenses / max) * 100}%`, minHeight: 3 }}
                    title={`Expenses ${formatCurrency(c.expenses, cur)}`}
                  />
                </div>
                <span className="text-[11px] text-ink-faint">{c.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h3 className="mb-3 font-bold text-ink">Top receivables</h3>
          {topDebtors.length === 0 ? (
            <p className="text-sm text-ink-faint">No credit given yet.</p>
          ) : (
            <ul className="space-y-3">
              {topDebtors.map((p) => (
                <li key={p.id} className="flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                    <p className="text-xs text-ink-faint">{p.phone ?? "—"}</p>
                  </div>
                  <span className="chip bg-amber-50 text-amber-700">{formatCurrency(p.balance, cur)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="card">
        <h3 className="mb-3 font-bold text-ink">Recent activity</h3>
        <ul className="divide-y divide-slate-100">
          {recent.map((r) => (
            <li key={r.key} className="flex items-center justify-between py-3">
              <div className="flex items-center gap-3">
                <span
                  className={`grid h-9 w-9 place-items-center rounded-xl ${
                    r.amount >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                  }`}
                >
                  {r.amount >= 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-sm font-semibold text-ink">{r.label}</p>
                  <p className="text-xs text-ink-faint">
                    {r.kind} · {relativeDay(r.date)}
                  </p>
                </div>
              </div>
              <span className={`text-sm font-bold ${r.amount >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                {signedCurrency(r.amount, cur)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/* ------------------------------- Khata --------------------------------- */

function KhataView({ store, cur }: { store: ReturnType<typeof useStore>; cur: string }) {
  const debtors = store.data.parties.filter((p) => p.balance > 0);
  const creditors = store.data.parties.filter((p) => p.balance < 0);
  const render = (list: Party[]) => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((p) => (
        <div key={p.id} className="card">
          <div className="flex items-center justify-between">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-brand-50 text-brand-600">
              <Users className="h-5 w-5" />
            </div>
            <span
              className={`chip ${
                p.balance > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-ink-soft"
              }`}
            >
              {p.balance > 0 ? "Owes you" : "Advance"}
            </span>
          </div>
          <p className="mt-3 font-bold text-ink">{p.name}</p>
          <p className="text-xs text-ink-faint">{p.phone ?? "No phone"}</p>
          <p className="mt-3 text-lg font-extrabold text-ink">{formatCurrency(Math.abs(p.balance), cur)}</p>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <section>
        <h3 className="mb-3 flex items-center gap-2 font-bold text-ink">
          <Khata className="h-5 w-5 text-brand-500" /> Receivables ({debtors.length})
        </h3>
        {debtors.length ? render(debtors) : <Empty text="No one owes you right now." />}
      </section>
      <section>
        <h3 className="mb-3 font-bold text-ink">Advances / Payables ({creditors.length})</h3>
        {creditors.length ? render(creditors) : <Empty text="No advances recorded." />}
      </section>
    </div>
  );
}

/* ------------------------------- Sales --------------------------------- */

function SalesView({ store, cur }: { store: ReturnType<typeof useStore>; cur: string }) {
  const rows = [...store.data.sales].sort((a, b) => +new Date(b.date) - +new Date(a.date));
  const credit = store.data.sales.filter((s) => s.mode === "credit").reduce((a, s) => a + s.amount, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Total sales" value={formatCurrency(store.data.sales.reduce((a, s) => a + s.amount, 0), cur)} tone="brand" icon={<Sales className="h-5 w-5" />} />
        <StatCard label="On credit" value={formatCurrency(credit, cur)} tone="slate" icon={<Khata className="h-5 w-5" />} />
        <StatCard label="Entries" value={String(store.data.sales.length)} tone="green" icon={<TrendingUp className="h-5 w-5" />} />
      </div>
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-ink-faint">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Party</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3 font-medium text-ink">{s.item}</td>
                <td className="px-4 py-3 text-ink-soft">{s.party ?? "—"}</td>
                <td className="px-4 py-3">
                  <span className={`chip ${modeChip(s.mode)}`}>{s.mode}</span>
                </td>
                <td className="px-4 py-3 text-ink-soft">{formatDate(s.date)}</td>
                <td className="px-4 py-3 text-right font-semibold text-ink">{formatCurrency(s.amount, cur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ------------------------------ Expenses ------------------------------- */

function ExpensesView({ store, cur }: { store: ReturnType<typeof useStore>; cur: string }) {
  const rows = [...store.data.expenses].sort((a, b) => +new Date(b.date) - +new Date(a.date));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Total expenses" value={formatCurrency(store.data.expenses.reduce((a, e) => a + e.amount, 0), cur)} tone="red" icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Entries" value={String(store.data.expenses.length)} tone="slate" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard label="Avg / entry" value={formatCurrency(rows.length ? store.data.expenses.reduce((a, e) => a + e.amount, 0) / rows.length : 0, cur)} tone="brand" icon={<Rupee className="h-5 w-5" />} />
      </div>
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-ink-faint">
            <tr>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Note</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3 font-medium text-ink">{e.category}</td>
                <td className="px-4 py-3 text-ink-soft">{e.note ?? "—"}</td>
                <td className="px-4 py-3 text-ink-soft">{formatDate(e.date)}</td>
                <td className="px-4 py-3 text-right font-semibold text-rose-600">−{formatCurrency(e.amount, cur)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------- Cash --------------------------------- */

function CashView({ store, cur }: { store: ReturnType<typeof useStore>; cur: string }) {
  const rows = [...store.data.cash].sort((a, b) => +new Date(b.date) - +new Date(a.date));
  const inflow = store.data.cash.filter((c) => c.type === "in").reduce((a, c) => a + c.amount, 0);
  const outflow = store.data.cash.filter((c) => c.type === "out").reduce((a, c) => a + c.amount, 0);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <StatCard label="Cash in" value={formatCurrency(inflow, cur)} tone="green" icon={<ArrowUp className="h-5 w-5" />} />
        <StatCard label="Cash out" value={formatCurrency(outflow, cur)} tone="red" icon={<ArrowDown className="h-5 w-5" />} />
        <StatCard label="Net movement" value={signedCurrency(inflow - outflow, cur)} tone="brand" icon={<Wallet className="h-5 w-5" />} />
      </div>
      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-ink-faint">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Note</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((c: CashEntry) => (
              <tr key={c.id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <span className={`chip ${c.type === "in" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
                    {c.type === "in" ? "In" : "Out"}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-ink">{c.note}</td>
                <td className="px-4 py-3 text-ink-soft">{formatDate(c.date)}</td>
                <td className={`px-4 py-3 text-right font-semibold ${c.type === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                  {c.type === "in" ? "+" : "−"}{formatCurrency(c.amount, cur)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="card border border-dashed text-center text-sm text-ink-faint">{text}</div>
  );
}

function modeChip(mode: SaleMode) {
  if (mode === "credit") return "bg-amber-50 text-amber-700";
  if (mode === "upi") return "bg-violet-50 text-violet-600";
  return "bg-emerald-50 text-emerald-600";
}

/* --------------------------- Add entry modals -------------------------- */

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

function SaleModal({
  cur,
  parties,
  onClose,
  onSave,
}: {
  cur: string;
  parties: Party[];
  onClose: () => void;
  onSave: ReturnType<typeof useStore>["addSale"];
}) {
  const [item, setItem] = useState("");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<SaleMode>("cash");
  const [party, setParty] = useState("");
  const [newParty, setNewParty] = useState("");

  const submit = () => {
    const amt = Number(amount);
    if (!item.trim() || !amt) return;
    const finalParty = mode === "credit" ? newParty.trim() || party || undefined : undefined;
    onSave({ item: item.trim(), amount: amt, mode, party: finalParty });
    onClose();
  };

  return (
    <Modal open onClose={onClose} title="Add sale">
      <div className="space-y-4">
        <Field label="Item / description">
          <input className="input" value={item} onChange={(e) => setItem(e.target.value)} placeholder="e.g. Groceries bill #1043" />
        </Field>
        <Field label={`Amount (${cur})`}>
          <input className="input" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Payment mode">
          <div className="grid grid-cols-3 gap-2">
            {(["cash", "upi", "credit"] as SaleMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-xl py-2.5 text-sm font-semibold capitalize transition ${
                  mode === m ? "bg-brand-500 text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </Field>
        {mode === "credit" && (
          <Field label="Credit party">
            <select className="input" value={party} onChange={(e) => setParty(e.target.value)}>
              <option value="">Select existing…</option>
              {parties.map((p) => (
                <option key={p.id} value={p.name}>{p.name}</option>
              ))}
            </select>
            <input className="input mt-2" value={newParty} onChange={(e) => setNewParty(e.target.value)} placeholder="…or type a new party name" />
          </Field>
        )}
        <button onClick={submit} className="btn-primary w-full">Save sale</button>
      </div>
    </Modal>
  );
}

function ExpenseModal({
  cur,
  onClose,
  onSave,
}: {
  cur: string;
  onClose: () => void;
  onSave: ReturnType<typeof useStore>["addExpense"];
}) {
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const submit = () => {
    const amt = Number(amount);
    if (!category.trim() || !amt) return;
    onSave({ category: category.trim(), note: note.trim() || undefined, amount: amt });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Add expense">
      <div className="space-y-4">
        <Field label="Category">
          <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Rent, Electricity, Transport…" />
        </Field>
        <Field label="Note (optional)">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Monthly shop rent" />
        </Field>
        <Field label={`Amount (${cur})`}>
          <input className="input" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <button onClick={submit} className="btn-primary w-full">Save expense</button>
      </div>
    </Modal>
  );
}

function CashModal({
  cur,
  onClose,
  onSave,
}: {
  cur: string;
  onClose: () => void;
  onSave: ReturnType<typeof useStore>["addCash"];
}) {
  const [type, setType] = useState<CashEntry["type"]>("in");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const submit = () => {
    const amt = Number(amount);
    if (!note.trim() || !amt) return;
    onSave({ type, note: note.trim(), amount: amt });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Add cash movement">
      <div className="space-y-4">
        <Field label="Type">
          <div className="grid grid-cols-2 gap-2">
            {(["in", "out"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-xl py-2.5 text-sm font-semibold capitalize transition ${
                  type === t ? "bg-brand-500 text-white" : "bg-slate-100 text-ink-soft hover:bg-slate-200"
                }`}
              >
                Cash {t}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Note">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Change for till" />
        </Field>
        <Field label={`Amount (${cur})`}>
          <input className="input" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
        </Field>
        <button onClick={submit} className="btn-primary w-full">Save</button>
      </div>
    </Modal>
  );
}

function PartyModal({
  cur,
  onClose,
  onSave,
}: {
  cur: string;
  onClose: () => void;
  onSave: ReturnType<typeof useStore>["addParty"];
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [balance, setBalance] = useState("");
  const submit = () => {
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      phone: phone.trim() || undefined,
      balance: Number(balance) || 0,
    });
    onClose();
  };
  return (
    <Modal open onClose={onClose} title="Add party to khata">
      <div className="space-y-4">
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ravi General Stores" />
        </Field>
        <Field label="Phone (optional)">
          <input className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 …" />
        </Field>
        <Field label={`Opening balance (${cur}) — positive = they owe you`}>
          <input className="input" type="number" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0" />
        </Field>
        <button onClick={submit} className="btn-primary w-full">Add party</button>
      </div>
    </Modal>
  );
}

/* ------------------------------- Helpers ------------------------------- */

function last7Days(sales: Sale[], expenses: Expense[]) {
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const next = new Date(d.getTime() + 86400000);
    const s = sales.filter((x) => {
      const t = new Date(x.date);
      return t >= d && t < next;
    }).reduce((a, x) => a + x.amount, 0);
    const e = expenses.filter((x) => {
      const t = new Date(x.date);
      return t >= d && t < next;
    }).reduce((a, x) => a + x.amount, 0);
    days.push({
      label: d.toLocaleDateString("en-IN", { weekday: "short" }).charAt(0),
      sales: s,
      expenses: e,
    });
  }
  return days;
}
