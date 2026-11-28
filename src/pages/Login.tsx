import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, Globe, Lock, Mail, ChevronRight } from "../components/icons";
import { useStore } from "../lib/store";

const HERO =
  "https://readdy.ai/api/search-image?query=Warm%20friendly%20South%20Asian%20shopkeeper%20standing%20behind%20counter%20of%20a%20colorful%20neighborhood%20kirana%20grocery%20store%20holding%20smartphone%2C%20shelves%20of%20goods%20in%20background%2C%20soft%20golden%20evening%20light%2C%20editorial%20photography&width=1200&height=1400&seq=hk-login-01&orientation=portrait";

export default function Login() {
  const navigate = useNavigate();
  const { signIn } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [imgOk, setImgOk] = useState(true);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.includes("@") || password.length < 4) {
      setError("Please enter a valid email and password (4+ characters).");
      return;
    }
    setSubmitting(true);
    setError("");
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    navigate("/app", { replace: true });
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand / hero panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 via-brand-500 to-orange-400 lg:block">
        {imgOk && (
          <img
            src={HERO}
            alt="Shopkeeper using HisabKhata"
            onError={() => setImgOk(false)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-transparent" />

        <div className="relative flex h-full flex-col justify-between p-10 text-white">
          <div className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/30 backdrop-blur">
              <span className="text-2xl font-black">₹</span>
            </span>
            HisabKhata
          </div>

          <div className="max-w-md">
            <h1 className="text-4xl font-extrabold leading-tight drop-shadow">
              Khata, sales, expenses and cash of your shop — all in one place.
            </h1>
            <p className="mt-4 text-white/85">
              The simple ledger for neighbourhood shops. Track who owes you, what you sold,
              and how much cash is in the till — from your phone.
            </p>
          </div>

          <button
            type="button"
            className="inline-flex w-fit items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-sm font-semibold ring-1 ring-white/30 backdrop-blur transition hover:bg-white/25"
          >
            <Globe className="h-4 w-4" /> English
          </button>
        </div>
      </aside>

      {/* Form panel */}
      <main className="flex items-center justify-center bg-[#fafbfc] px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2 text-xl font-extrabold text-ink lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500 text-white">
              ₹
            </span>
            HisabKhata
          </div>

          <h2 className="text-3xl font-extrabold text-ink">Welcome back</h2>
          <p className="mt-2 text-ink-soft">Log in to your shop dashboard.</p>

          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@shop.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  className="input pl-11"
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-faint" />
                <input
                  id="password"
                  type={show ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError("");
                  }}
                  className="input px-11"
                />
                <button
                  type="button"
                  onClick={() => setShow((s) => !s)}
                  aria-label={show ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-ink-faint transition hover:bg-slate-100 hover:text-ink"
                >
                  {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
            </div>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-600">
                {error}
              </p>
            )}

            <button type="submit" className="btn-primary w-full" disabled={submitting}>
              {submitting ? "Logging in…" : "Log in"} <ChevronRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-[15px] text-ink-soft">
            New here?{" "}
            <button
              type="button"
              onClick={() => navigate("/signup")}
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              Create an account
            </button>
          </p>

          <p className="mt-10 text-center text-xs text-ink-faint">
            Powered by Supabase · your data is private to your account
          </p>
        </div>
      </main>
    </div>
  );
}
