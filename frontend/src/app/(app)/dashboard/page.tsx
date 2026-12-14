"use client";

import { useAuth } from "@/components/auth/AuthProvider";
import { PageHeader } from "@/components/ui/PageHeader";
import { CrmDashboard } from "@/components/crm/CrmDashboard";

export default function DashboardPage() {
  const { user, can } = useAuth();

  if (can("crm", "view")) {
    return <CrmDashboard />;
  }

  return <PageHeader title={user ? `Welcome, ${user.name}` : "Welcome"} />;
}
