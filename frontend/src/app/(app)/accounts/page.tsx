import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Accounts" };

export default function AccountsPage() {
  return (
    <ComingSoonPage
      title="Accounts"
      description="Chart of accounts, vouchers, ledgers and financial reporting will live here."
      planned={[
        "Chart of accounts and opening balances",
        "Payment, receipt and journal vouchers",
        "Ledger and trial balance views",
        "Financial year close and reports",
      ]}
    />
  );
}
