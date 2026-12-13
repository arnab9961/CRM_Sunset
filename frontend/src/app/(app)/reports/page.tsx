import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Reports" };

export default function ReportsPage() {
  return (
    <ComingSoonPage
      title="Reports"
      description="Cross-module reports and exports will live here."
      planned={[
        "CRM performance and lead source reports",
        "Project cost and inventory reports",
        "Collection and due reports",
        "Export to Excel and print-ready PDF",
      ]}
    />
  );
}
