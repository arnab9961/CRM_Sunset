"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import CrmDashboardPage from "@/app/(app)/crm/page";

export default function DashboardPage() {
  const { user, can } = useAuth();

  if (can("crm", "view")) {
    return <CrmDashboardPage />;
  }

  return <PageHeader title={user ? `Welcome, ${user.name}` : "Welcome"} />;
}
