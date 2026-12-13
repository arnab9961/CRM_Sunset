"use client";

import { useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { Page } from "@/lib/types";

/**
 * Loads a small list endpoint and builds an id -> label map for table display.
 * Option lists load independently in ResourcePage; this hook only improves labels.
 */
export function useLookup(
  endpoint: string | null,
  labelKey = "name",
): Record<string, string> {
  const [lookup, setLookup] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!endpoint) return;
    let cancelled = false;
    api
      .get<Page<Record<string, unknown>> | Record<string, unknown>[]>(endpoint, {
        page_size: 200,
      })
      .then((data) => {
        if (cancelled) return;
        const rows = Array.isArray(data) ? data : data.items;
        const map: Record<string, string> = {};
        for (const row of rows) {
          const id = String(row.id ?? "");
          if (id) map[id] = String(row[labelKey] ?? "—");
        }
        setLookup(map);
      })
      .catch(() => {
        if (!cancelled) setLookup({});
      });
    return () => {
      cancelled = true;
    };
  }, [endpoint, labelKey]);

  return lookup;
}
