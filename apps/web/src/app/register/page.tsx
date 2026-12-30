"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Primitives";

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");
    setMsg("");
    try {
      const res = await apiFetch("/auth/register", {
        method: "POST",
        body: JSON.stringify({ full_name: fullName, email, password }),
      });
      setMsg(res.message);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-5 bg-industrial-grid">
      <div className="glass-panel w-full max-w-md rounded-2xl p-8">
        <h1 className="font-display text-2xl font-bold text-white">Register Account</h1>
        <p className="mt-1 text-xs text-slate-400">New accounts require administrator role assignment before accessing tenant projects.</p>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-white" />
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-white" />
          <input required type="password" placeholder="Password (min 8 chars, Aa1)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-white" />
          {err && <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">{err}</div>}
          {msg && <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">{msg}</div>}
          <Button type="submit" className="w-full">Create Account</Button>
        </form>
        <div className="mt-4 text-center text-xs text-slate-400"><Link href="/login" className="text-cyan-400 hover:underline">Back to Sign In</Link></div>
      </div>
    </div>
  );
}
