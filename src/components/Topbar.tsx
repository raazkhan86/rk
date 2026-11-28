import { Bell, Plus, Search } from "./icons";

export default function Topbar({
  title,
  subtitle,
  addLabel,
  onAdd,
}: {
  title: string;
  subtitle?: string;
  addLabel?: string;
  onAdd?: () => void;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur sm:px-6">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold text-ink">{title}</h1>
          {subtitle && <p className="truncate text-sm text-ink-soft">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative hidden sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" />
            <input
              className="w-48 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none transition focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
              placeholder="Search…"
            />
          </div>
          <button
            className="relative rounded-xl p-2.5 text-ink-soft ring-1 ring-slate-200 transition hover:bg-slate-50"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-brand-500" />
          </button>
          {addLabel && (
            <button onClick={onAdd} className="btn-primary px-3.5 py-2.5">
              <Plus className="h-4 w-4" /> <span className="hidden sm:inline">{addLabel}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
