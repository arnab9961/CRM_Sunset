"use client";

import { ArrowRight, LockKeyhole, Mail, ShieldCheck, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { BrandLogo } from "@/components/brand/LogoMark";
import { Button } from "@/components/ui/Button";
import { Input, PasswordInput } from "@/components/ui/Input";
import { ApiError } from "@/lib/api";

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const safeNext =
    nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/dashboard";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});

    if (!email.trim()) {
      setFieldErrors({ email: "Please enter your email address." });
      return;
    }
    if (!password) {
      setFieldErrors({ password: "Please enter your password." });
      return;
    }

    setLoading(true);
    try {
      await login(email.trim(), password);
      router.replace(safeNext);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
        setFieldErrors(caught.fieldErrors);
      } else {
        setError("Could not sign in. Please check your connection and try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[0.9fr_1.1fr]">
      <section className="login-brand-panel relative hidden flex-col justify-between overflow-hidden px-6 py-8 text-white sm:px-10 lg:flex lg:px-12 lg:py-10">
        <div className="flex items-center gap-3">
          <BrandLogo className="h-44 w-44 rounded-2xl" />
          <div>
            <p className="text-lg font-bold leading-tight">Sunset ERP</p>
            <p className="text-xs text-white/60">Real estate operations</p>
          </div>
        </div>

        <div className="hidden max-w-md py-16 lg:block">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
            <Sun className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            Foundation release
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight">
            One calm place to run your real estate business.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-white/70">
            Sign in to manage your team, permissions, approval layers and company
            settings. Business modules arrive step by step, without changing how the
            foundation works.
          </p>

          <ul className="mt-8 space-y-4 text-sm text-white/80">
            <li className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <span>Role-based permissions with clear own-versus-all visibility.</span>
            </li>
            <li className="flex items-start gap-3">
              <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <span>Secure sign-in with session refresh and audit history.</span>
            </li>
            <li className="flex items-start gap-3">
              <Mail className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
              <span>Approval layers, templates and notifications ready for later modules.</span>
            </li>
          </ul>
        </div>

        <p className="hidden text-xs text-white/40 lg:block">
          Single-company ERP · Phase 0 foundation
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-6 flex flex-col items-center gap-2 lg:hidden">
            <BrandLogo className="h-44 w-44" />
            <div className="text-center">
              <p className="text-lg font-bold leading-tight text-ink">Sunset ERP</p>
              <p className="text-xs text-muted">Real estate operations</p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-7">
            <div className="mb-6">
              <h2 className="text-[26px] font-bold leading-tight tracking-tight text-ink">
                Welcome back
              </h2>
              <p className="mt-1.5 text-sm text-muted">
                Sign in with the account your administrator created for you.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-lg border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger"
              >
                {error}
              </div>
            )}

            <form onSubmit={onSubmit} noValidate className="space-y-4">
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@company.com"
                value={email}
                error={fieldErrors.email}
                leftIcon={<Mail className="h-4 w-4" aria-hidden="true" />}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setFieldErrors((current) => ({ ...current, email: "" }));
                }}
              />

              <PasswordInput
                label="Password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                error={fieldErrors.password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setFieldErrors((current) => ({ ...current, password: "" }));
                }}
              />

              <div className="flex justify-end">
                <Link
                  href="/forgot-password"
                  className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-primary hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Forgot password?
                </Link>
              </div>

              <Button
                type="submit"
                className="w-full"
                loading={loading}
                rightIcon={!loading ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : undefined}
              >
                {loading ? "Signing in…" : "Sign in"}
              </Button>
            </form>

            <p className="mt-5 rounded-lg bg-neutralsoft px-3 py-2.5 text-xs leading-relaxed text-muted">
              Access is limited to active accounts. If you cannot sign in, ask your
              administrator to check your user status and role.
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-muted">
            Sunset ERP · Foundation release · Demo dashboard data is labelled.
          </p>
        </div>
      </section>
    </div>
  );
}
