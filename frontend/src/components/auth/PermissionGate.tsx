"use client";

import type { ReactNode } from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { AccessDenied } from "@/components/layout/AccessDenied";

export function PermissionGate({
  group,
  children,
  title,
  message,
}: {
  group: string;
  children: ReactNode;
  title?: string;
  message?: string;
}) {
  const { can } = useAuth();
  if (!can(group, "view")) {
    return <AccessDenied title={title} message={message} />;
  }
  return <>{children}</>;
}
