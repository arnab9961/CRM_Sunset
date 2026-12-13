"use client";

import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { CrmAssignableUser, CrmLookups } from "@/lib/types";

import type { Option } from "@/components/ui/Select";

/**
 * Loads the combined CRM lookup endpoint once per screen. Lookups are small
 * (a few hundred rows at most) and are cached by the browser, so a simple
 * per-mount fetch keeps every screen consistent without extra state libraries.
 */
export function useCrmLookups() {
  const [lookups, setLookups] = useState<CrmLookups>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setLookups(await api.get<CrmLookups>("/crm/lookups"));
    } catch {
      setError("CRM lookup lists could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { lookups, loading, error, reload };
}

export function useAssignableUsers() {
  const [users, setUsers] = useState<CrmAssignableUser[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api
      .get<CrmAssignableUser[]>("/crm/assignable-users")
      .then((rows) => {
        if (!cancelled) setUsers(rows);
      })
      .catch(() => {
        if (!cancelled) setUsers([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { users, loading };
}

export function toOptions(
  items: { id: string; name: string }[] | undefined,
  placeholder?: string,
): Option[] {
  const options = (items ?? []).map((item) => ({ value: item.id, label: item.name }));
  if (placeholder) return [{ value: "", label: placeholder }, ...options];
  return options;
}

export function userOptions(users: CrmAssignableUser[], placeholder = "Choose a user"): Option[] {
  return [
    { value: "", label: placeholder },
    ...users.map((user) => ({
      value: user.id,
      label: user.team_name ? `${user.name} · ${user.team_name}` : user.name,
    })),
  ];
}

export function statusToneForLead(status?: string | null) {
  switch ((status ?? "").toLowerCase()) {
    case "active":
      return "info" as const;
    case "converted":
      return "success" as const;
    case "junk":
      return "danger" as const;
    case "sold":
      return "accent" as const;
    default:
      return "neutral" as const;
  }
}

export type { Option };
