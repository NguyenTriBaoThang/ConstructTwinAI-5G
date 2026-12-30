"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { Button } from "@/components/ui/Primitives";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch(`/auth/forgot-password?email=${encodeURIComponent(email)}`, { method: "POST" });
    setMsg(res.message);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-5 bg-industrial-grid">
      <div className="glass-panel w-full max-w-md rounded-2xl p-8">
        <h1 className="font-display text-2xl font-bold text-white">Password Reset</h1>
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <input required type="email" placeholder="Registered email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-white" />
          {msg && <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-2.5 text-xs text-cyan-200">{msg}</div>}
          <Button type="submit" className="w-full">Request Reset</Button>
        </form>
        <div className="mt-4 text-center text-xs text-slate-400"><Link href="/login" className="text-cyan-400 hover:underline">Back to Sign In</Link></div>
      </div>
    </div>
  );
}
