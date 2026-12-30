"use client";

import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, Card, PageHeader } from "@/components/ui/Primitives";
import { useAppStore } from "@/store/useAppStore";
import { apiFetch } from "@/lib/api";

export default function SettingsPage() {
  const { user, locale, setLocale, reducedMotion, toggleReducedMotion } = useAppStore();
  const [mfaData, setMfaData] = useState<{ secret: string; provisioning_uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");

  const setupMfa = async () => {
    const d = await apiFetch("/auth/mfa/setup", { method: "POST" });
    setMfaData(d);
    setMsg("");
  };

  const enableMfa = async () => {
    try {
      await apiFetch(`/auth/mfa/enable?code=${encodeURIComponent(code)}`, { method: "POST" });
      setMsg("TOTP MFA enabled on your account.");
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  return (
    <AppShell>
      <PageHeader title="Account & Accessibility Settings" subtitle="Configure language, reduced-motion accessibility, and optional TOTP multi-factor authentication." />
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="font-display text-base font-semibold text-white">Interface Preferences</h2>
          <div className="flex items-center justify-between text-sm">
            <span>Language / Ngôn ngữ</span>
            <div className="flex gap-2">
              <Button size="sm" variant={locale === "vi" ? "primary" : "outline"} onClick={() => setLocale("vi")}>Tiếng Việt</Button>
              <Button size="sm" variant={locale === "en" ? "primary" : "outline"} onClick={() => setLocale("en")}>English</Button>
            </div>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span>Reduced Motion (3D Camera & Transitions)</span>
            <Button size="sm" variant={reducedMotion ? "secondary" : "outline"} onClick={toggleReducedMotion}>
              {reducedMotion ? "Enabled" : "Disabled"}
            </Button>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">TOTP MFA Security</h2>
            <Badge status={user?.mfa_enabled ? "COMPLETED" : "UNVERIFIED"}>{user?.mfa_enabled ? "ENABLED" : "OPTIONAL"}</Badge>
          </div>
          {!mfaData ? (
            <Button size="sm" onClick={setupMfa}>Generate TOTP Secret</Button>
          ) : (
            <div className="space-y-2 text-xs">
              <div className="rounded bg-navy-900 p-2 font-mono text-cyan-300 break-all">Secret: {mfaData.secret}</div>
              <div className="flex gap-2">
                <input placeholder="6-digit code" value={code} onChange={(e) => setCode(e.target.value)} className="rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-sm" />
                <Button size="sm" onClick={enableMfa}>Verify & Enable</Button>
              </div>
            </div>
          )}
          {msg && <div className="text-xs text-cyan-300">{msg}</div>}
        </Card>
      </div>
    </AppShell>
  );
}
