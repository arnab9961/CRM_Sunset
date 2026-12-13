import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Billing" };

export default function BillingPage() {
  return (
    <ComingSoonPage
      title="Billing"
      description="Bookings, invoices, collections and dues will live here."
      planned={[
        "Booking records linked to leads and units",
        "Invoices, money receipts and payment schedules",
        "Collection and due tracking in taka",
        "Print-ready receipts and invoices",
      ]}
    />
  );
}
