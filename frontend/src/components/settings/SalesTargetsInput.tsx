"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button, IconButton } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface SalesTargetRow {
  year: number | "";
  target_amount: number | "";
  collection_amount: number | "";
}

const asNumber = (raw: string): number | "" => (raw === "" ? "" : Number(raw));

export function toSalesTargetRows(value: unknown): SalesTargetRow[] {
  return Array.isArray(value) ? (value as SalesTargetRow[]) : [];
}

/** Returns an error message for the rows, or null when they can be saved. */
export function validateSalesTargets(value: unknown): string | null {
  const rows = toSalesTargetRows(value);
  const years = new Set<number>();
  for (const row of rows) {
    if (row.year === "" || !Number.isInteger(row.year) || row.year < 2000 || row.year > 2100) {
      return "Enter a year between 2000 and 2100 on every row.";
    }
    if (years.has(row.year)) return `${row.year} is listed twice. Keep one row per year.`;
    years.add(row.year);
    for (const amount of [row.target_amount, row.collection_amount]) {
      if (amount === "" || Number.isNaN(amount) || amount < 0) {
        return "Enter the target and collection amounts (0 if none).";
      }
    }
  }
  return null;
}

function achievement(row: SalesTargetRow): string {
  if (row.target_amount === "" || row.collection_amount === "" || !row.target_amount) return "—";
  return `${Math.round((Number(row.collection_amount) / Number(row.target_amount)) * 100)}%`;
}

export function SalesTargetsInput({
  value,
  onChange,
  error,
}: {
  value: unknown;
  onChange: (rows: SalesTargetRow[]) => void;
  error?: string;
}) {
  const rows = toSalesTargetRows(value);

  function update(index: number, patch: Partial<SalesTargetRow>) {
    onChange(rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));
  }

  function addYear() {
    const years = rows.map((row) => Number(row.year)).filter((year) => Number.isInteger(year) && year > 0);
    const next = years.length ? Math.max(...years) + 1 : new Date().getFullYear();
    onChange([{ year: next, target_amount: 0, collection_amount: 0 }, ...rows]);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-ink">Sales target and collection by year</p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="shrink-0 whitespace-nowrap"
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={addYear}
        >
          Add year
        </Button>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-sm text-muted">
          No yearly targets yet.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div
              key={index}
              className="grid grid-cols-2 items-end gap-3 rounded-xl border border-border p-3 sm:grid-cols-[6rem_1fr_1fr_4rem_auto]"
            >
              <Input
                label="Year"
                type="number"
                min={2000}
                max={2100}
                step={1}
                value={String(row.year)}
                onChange={(event) => update(index, { year: asNumber(event.target.value) })}
              />
              <Input
                label="Target (BDT)"
                type="number"
                min={0}
                step={1}
                value={String(row.target_amount)}
                onChange={(event) => update(index, { target_amount: asNumber(event.target.value) })}
              />
              <Input
                label="Collection (BDT)"
                type="number"
                min={0}
                step={1}
                value={String(row.collection_amount)}
                onChange={(event) => update(index, { collection_amount: asNumber(event.target.value) })}
              />
              <div className="pb-2.5 text-sm">
                <p className="text-xs text-muted">Achieved</p>
                <p className="font-semibold text-ink">{achievement(row)}</p>
              </div>
              <IconButton
                type="button"
                label={`Remove ${row.year || "this year"}`}
                onClick={() => onChange(rows.filter((_, position) => position !== index))}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
          ))}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
