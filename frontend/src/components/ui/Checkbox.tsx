"use client";

import { Check, X } from "lucide-react";
import { useId, type InputHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  /** Visible text beside the box. */
  label?: string;
  /**
   * Accessible name for a box that has no visible text (for example a table
   * row selector). Read by screen readers only.
   */
  srOnlyLabel?: string;
  helper?: string;
}

export function Checkbox({ label, srOnlyLabel, helper, className, id, ...props }: CheckboxProps) {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  return (
    <div className={cn("min-h-11", className)}>
      <label htmlFor={checkboxId} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink">
        <input
          id={checkboxId}
          type="checkbox"
          className="peer sr-only"
          {...props}
        />
        <span
          aria-hidden="true"
          className="flex h-5 w-5 shrink-0 items-center justify-center rounded border border-border bg-surface text-white peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
        >
          <Check className="h-3.5 w-3.5" />
        </span>
        {label ? <span>{label}</span> : srOnlyLabel ? <span className="sr-only">{srOnlyLabel}</span> : null}
      </label>
      {helper && <p className="mt-0.5 pl-8 text-sm text-muted">{helper}</p>}
    </div>
  );
}

export function PermissionCheckbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-center">
      <span className="sr-only">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded border bg-surface text-white transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent",
          checked ? "border-primary bg-primary" : "border-border",
          disabled && "opacity-50",
        )}
      >
        {checked ? <Check className="h-4 w-4" /> : <X className="h-3 w-3 text-border" />}
      </span>
    </label>
  );
}
