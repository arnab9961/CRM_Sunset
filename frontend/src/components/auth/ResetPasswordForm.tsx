"use client";

import { CheckCircle2, KeyRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/Button";
import { PasswordInput } from "@/components/ui/Input";
import { ApiError } from "@/lib/api";

interface ResetResponse {
  message?: string;
  detail?: string;
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError("This reset link is missing its token. Please request a new link.");
      return;
    }
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
        cache: "no-store",
      });
      const data = (await response.json()) as ResetResponse;
      if (!response.ok) {
        throw new ApiError(response.status, data.detail ?? "Please try again.");
      }
      setDone(true);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Choose a new password"
      description="Use at least 8 characters. The new password signs out other active sessions."
      footer={
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold text-primary hover:text-accent"
        >
          Back to sign in
        </Link>
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft px-3 py-3 text-sm text-success">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            <p>Your password has been updated. You can sign in with the new password now.</p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Go to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}
          <PasswordInput
            label="New password"
            helper="At least 8 characters."
            autoComplete="new-password"
            autoFocus
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
          />
          <Button
            type="submit"
            className="w-full"
            loading={loading}
            leftIcon={<KeyRound className="h-4 w-4" aria-hidden="true" />}
          >
            Update password
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
