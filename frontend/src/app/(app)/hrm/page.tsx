import { ComingSoonPage } from "@/components/layout/ComingSoonPage";

export const metadata = { title: "HRM" };

export default function HrmPage() {
  return (
    <ComingSoonPage
      title="HRM"
      description="Attendance, leave, payroll and performance will live here. Employee records already work in Settings."
      planned={[
        "Attendance and shift tracking",
        "Leave requests with approval layers",
        "Monthly salary sheets and salary slips",
        "Performance and target tracking",
      ]}
    />
  );
}
