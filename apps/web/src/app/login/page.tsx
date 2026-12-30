"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lock, Mail } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";
import { Button, Badge } from "@/components/ui/Primitives";

const DEMO_ACCOUNTS = [
  { role: "Super Admin", email: "admin@constructtwin.local", pwd: "ChangeMe!Admin2026" },
  { role: "Project Manager", email: "pm@constructtwin.local", pwd: "DemoPass!PM2026" },
  { role: "Safety Officer", email: "safety@constructtwin.local", pwd: "DemoPass!Safe2026" },
  { role: "Site Engineer", email: "site@constructtwin.local", pwd: "DemoPass!Site2026" },
  { role: "Observer (Read-only)", email: "observer@constructtwin.local", pwd: "DemoPass!Obs2026" },
];

export default function LoginPage() {
  const router = useRouter();
  const setSession = useAppStore((s) => s.setSession);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSession(data.access_token, data.refresh_token, data.user);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.message || "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-5 bg-industrial-grid">
      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2">
        <div className="glass-panel rounded-2xl p-8">
          <Link href="/" className="mb-6 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500 to-amber-500 font-display font-bold text-navy-950">CT</div>
            <span className="font-display text-lg font-bold text-white">ConstructTwinAI-5G</span>
          </Link>
          <h1 className="font-display text-2xl font-bold text-white">Sign In</h1>
          <p className="mt-1 text-xs text-slate-400">JWT + Argon2id + Refresh Rotation + Tenant RBAC</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 pl-9 pr-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none" placeholder="name@constructtwin.local" />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 pl-9 pr-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none" />
              </div>
            </div>
            {error && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{error}</div>}
            <Button type="submit" disabled={loading} className="w-full">{loading ? "Signing in..." : "Sign In"}</Button>
          </form>

          <div className="mt-5 flex justify-between text-xs text-slate-400">
            <Link href="/register" className="hover:text-cyan-300">Create account</Link>
            <Link href="/forgot-password" className="hover:text-cyan-300">Forgot password?</Link>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">RBAC Evaluation Accounts</h2>
            <Badge status="SIMULATED">DEV / DEMO ONLY</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">Click an account to prefill credentials and verify enforced backend role scopes.</p>
          <div className="mt-4 space-y-2">
            {DEMO_ACCOUNTS.map((a) => (
              <button key={a.email} type="button" onClick={() => { setEmail(a.email); setPassword(a.pwd); }} className="flex w-full items-center justify-between rounded-lg border border-navy-700 bg-navy-900/70 px-3 py-2.5 text-left text-xs transition hover:border-cyan-500/50">
                <div>
                  <div className="font-medium text-slate-200">{a.role}</div>
                  <div className="font-mono text-[11px] text-cyan-400">{a.email}</div>
                </div>
                <span className="text-[10px] text-slate-500">Prefill</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
