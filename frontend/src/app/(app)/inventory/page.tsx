import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Inventory" };

export default function InventoryPage() {
  return (
    <ComingSoonPage
      title="Inventory"
      description="Items, stock, purchase records and property units will live here."
      planned={[
        "Item master with units and categories",
        "Stock in, stock out and store transfers",
        "Property unit availability and holds",
        "Purchase records linked to requisitions",
      ]}
    />
  );
}
