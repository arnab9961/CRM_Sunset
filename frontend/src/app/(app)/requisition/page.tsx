import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "Requisition" };

export default function RequisitionPage() {
  return (
    <ComingSoonPage
      title="Requisition"
      description="Material, service and fund requisitions will move through layered approvals here."
      planned={[
        "Raise material, service and fund requisitions",
        "Layered approve and reject with full history",
        "Automatic document numbering",
        "Convert approved requisitions into purchase records",
      ]}
    />
  );
}
