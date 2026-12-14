"use client";

import { Loader2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { LogoMark } from "@/components/brand/LogoMark";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/login${next}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <LogoMark className="h-12 w-12" />
          <p className="text-card font-semibold text-ink">Loading Sunset CRM…</p>
          <Loader2 className="h-5 w-5 animate-spin text-accent" aria-hidden="true" />
          <span className="sr-only">Loading</span>
        </div>
      </div>
    );
  }

  if (!user) return null;
  return <>{children}</>;
}
