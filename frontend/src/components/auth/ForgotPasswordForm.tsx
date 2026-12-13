"use client";

import { Mail, Send } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { AuthCard } from "@/components/auth/AuthCard";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { ApiError } from "@/lib/api";

interface ForgotResponse {
  message?: string;
  reset_token?: string;
  detail?: string;
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
        cache: "no-store",
      });
      const data = (await response.json()) as ForgotResponse;
      if (!response.ok) {
        throw new ApiError(response.status, data.detail ?? "Please try again.");
      }
      setSent(data.message ?? "If this email is registered, a reset link has been sent.");
      setDevToken(data.reset_token ?? null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard
      title="Reset your password"
      description="Enter the email address linked to your account. We will prepare a reset link if the account exists."
      footer={
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-semibold text-primary hover:text-accent"
        >
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-success/30 bg-success-soft px-3 py-3 text-sm text-success">
            {sent}
          </div>
          {devToken && (
            <div className="rounded-lg border border-info/30 bg-info-soft px-3 py-3 text-sm text-info">
              <p className="font-semibold">Development only</p>
              <p className="mt-1 leading-relaxed">
                Email delivery is not connected yet. Use this reset link to continue
                testing.
              </p>
              <Link
                href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                className="mt-2 inline-flex min-h-11 items-center font-semibold underline"
              >
                Open reset link
              </Link>
            </div>
          )}
          <p className="text-sm text-muted">
            If you do not see an email, wait a moment and try again, or ask your
            administrator to reset your password.
          </p>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger">
              {error}
            </div>
          )}
          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="you@company.com"
            value={email}
            leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button
            type="submit"
            className="w-full"
            loading={loading}
            leftIcon={<Send className="h-4 w-4" aria-hidden="true" />}
          >
            Send reset link
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
