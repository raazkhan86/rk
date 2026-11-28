import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Home,
  Khata,
  Sales,
  Receipt,
  Wallet,
  LogOut,
  Menu,
  X,
} from "./icons";
import { useStore, useTotals } from "../lib/store";
import { formatCurrency } from "../lib/format";

export type View = "dashboard" | "khata" | "sales" | "expenses" | "cash";

const NAV: { id: View; label: string; Icon: typeof Home }[] = [
  { id: "dashboard", label: "Dashboard", Icon: Home },
  { id: "khata", label: "Khata (Ledger)", Icon: Khata },
  { id: "sales", label: "Sales", Icon: Sales },
  { id: "expenses", label: "Expenses", Icon: Receipt },
  { id: "cash", label: "Cash", Icon: Wallet },
];

export default function Sidebar({
  view,
  onNavigate,
}: {
  view: View;
  onNavigate: (v: View) => void;
}) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { data } = useStore();
  const { receivables } = useTotals();

  const logout = () => {
    localStorage.removeItem("hisabkhata.auth");
    navigate("/login", { replace: true });
  };

  const content = (
    <div className="flex h-full flex-col bg-ink text-white">
      <div className="flex items-center gap-2 px-5 py-5 text-xl font-extrabold">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-white">
          ₹
        </span>
        HisabKhata
      </div>

      <nav className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => {
              onNavigate(id);
              setOpen(false);
            }}
            className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition ${
              view === id
                ? "bg-brand-500 text-white shadow-soft"
                : "text-white/70 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon className="h-5 w-5" />
            {label}
          </button>
        ))}
      </nav>

      <div className="m-3 rounded-xl bg-white/5 p-3">
        <p className="truncate text-sm font-semibold">{data.shopName}</p>
        <p className="text-xs text-white/50">
          Receivables {formatCurrency(receivables, data.currency)}
        </p>
      </div>

      <button
        onClick={logout}
        className="m-3 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
      >
        <LogOut className="h-5 w-5" /> Log out
      </button>
    </div>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="flex items-center justify-between bg-ink px-4 py-3 text-white lg:hidden">
        <div className="flex items-center gap-2 text-lg font-extrabold">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500">₹</span>
          HisabKhata
        </div>
        <button
          onClick={() => setOpen(true)}
          className="rounded-lg p-2 hover:bg-white/10"
          aria-label="Open menu"
        >
          <Menu className="h-6 w-6" />
        </button>
      </div>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{content}</aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 h-full w-64">{content}</div>
          <button
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 rounded-lg bg-white/10 p-2 text-white"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}
    </>
  );
}
