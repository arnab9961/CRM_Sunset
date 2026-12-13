/**
 * DEMO dashboard data only.
 *
 * Every name, phone number and amount below is fabricated placeholder data for
 * previewing the layout. None of it represents a real customer, employee or
 * transaction. Dashboard numbers move to the CRM API in a later phase.
 */

export interface DashboardStat {
  key: string;
  label: string;
  value: number;
  helper: string;
  money?: boolean;
  trend?: string;
  trendTone?: "success" | "warning" | "muted";
  icon: "leads" | "new" | "followup" | "visit" | "collection" | "due";
}

export interface TodoItem {
  id: string;
  lead: string;
  mobile: string;
  stage: string;
  time: string;
  assignee: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  description: string;
  time: string;
  tone: "info" | "success" | "warning" | "accent";
}

export interface Performer {
  id: string;
  name: string;
  role: string;
  total: number;
  target: number;
}

export const demoStats: DashboardStat[] = [
  { key: "total_leads", label: "Total Leads", value: 1248, helper: "All demo leads", trend: "Demo", trendTone: "muted", icon: "leads" },
  { key: "new_leads", label: "New Leads", value: 86, helper: "This month", trend: "+12%", trendTone: "success", icon: "new" },
  { key: "followup", label: "Today's Follow-up", value: 34, helper: "8 already done", trend: "Demo", trendTone: "muted", icon: "followup" },
  { key: "visits", label: "Visits", value: 17, helper: "Scheduled this week", trend: "Demo", trendTone: "muted", icon: "visit" },
  { key: "collection", label: "Collection", value: 4250000, helper: "This month", money: true, trend: "Demo", trendTone: "muted", icon: "collection" },
  { key: "due", label: "Due", value: 1875000, helper: "Across demo bookings", money: true, trend: "Demo", trendTone: "muted", icon: "due" },
];

export const demoDateRanges = [
  { value: "this_month", label: "This month" },
  { value: "last_30", label: "Last 30 days" },
  { value: "this_quarter", label: "This quarter" },
  { value: "this_year", label: "This year" },
];

export const demoBarChart = {
  title: "New leads by day",
  subtitle: "This week · demo numbers",
  data: [
    { label: "Sat", value: 18 },
    { label: "Sun", value: 24 },
    { label: "Mon", value: 31 },
    { label: "Tue", value: 22 },
    { label: "Wed", value: 38 },
    { label: "Thu", value: 29 },
    { label: "Fri", value: 42 },
  ],
};

export const demoDonutChart = {
  title: "Lead sources",
  subtitle: "All demo leads",
  data: [
    { label: "Facebook", value: 380, color: "var(--color-info)" },
    { label: "Walk-in", value: 290, color: "var(--color-accent)" },
    { label: "Referral", value: 240, color: "var(--color-success)" },
    { label: "Website", value: 210, color: "var(--color-warning)" },
    { label: "Phone", value: 128, color: "var(--color-muted)" },
  ],
};

export const demoTodos: Record<"today" | "missed" | "next", TodoItem[]> = {
  today: [
    { id: "t1", lead: "Demo Lead A", mobile: "01XXXXXXXXX", stage: "Follow Up", time: "10:00 AM", assignee: "Demo User A" },
    { id: "t2", lead: "Demo Lead B", mobile: "01XXXXXXXXX", stage: "Interested", time: "11:30 AM", assignee: "Demo User B" },
    { id: "t3", lead: "Demo Lead C", mobile: "01XXXXXXXXX", stage: "High Potential", time: "03:00 PM", assignee: "Demo User A" },
    { id: "t4", lead: "Demo Lead D", mobile: "01XXXXXXXXX", stage: "New Lead", time: "04:30 PM", assignee: "Demo User C" },
  ],
  missed: [
    { id: "m1", lead: "Demo Lead E", mobile: "01XXXXXXXXX", stage: "Potential", time: "Yesterday, 02:00 PM", assignee: "Demo User B" },
    { id: "m2", lead: "Demo Lead F", mobile: "01XXXXXXXXX", stage: "Follow Up", time: "Yesterday, 05:00 PM", assignee: "Demo User C" },
  ],
  next: [
    { id: "n1", lead: "Demo Lead G", mobile: "01XXXXXXXXX", stage: "Interested", time: "Tomorrow, 10:30 AM", assignee: "Demo User A" },
    { id: "n2", lead: "Demo Lead H", mobile: "01XXXXXXXXX", stage: "New Lead", time: "Tomorrow, 01:00 PM", assignee: "Demo User B" },
    { id: "n3", lead: "Demo Lead I", mobile: "01XXXXXXXXX", stage: "Token", time: "14 Dec 2026, 11:00 AM", assignee: "Demo User A" },
  ],
};

export const demoActivities: ActivityItem[] = [
  { id: "a1", title: "Demo Lead A moved to Interested", description: "Stage changed after a demo follow-up call.", time: "12 min ago", tone: "success" },
  { id: "a2", title: "Demo visit scheduled", description: "Demo User B set a site visit for 12 Dec 2026.", time: "48 min ago", tone: "info" },
  { id: "a3", title: "Demo Lead B needs follow-up", description: "Follow-up date passed without a response.", time: "2 hours ago", tone: "warning" },
  { id: "a4", title: "Demo collection recorded", description: "A demo booking payment was marked as received.", time: "4 hours ago", tone: "accent" },
  { id: "a5", title: "Demo Lead C assigned", description: "Assigned to Demo User A by the demo admin.", time: "Yesterday", tone: "info" },
];

export const demoPerformers: Performer[] = [
  { id: "p1", name: "Demo User A", role: "Sales Executive", total: 86, target: 100 },
  { id: "p2", name: "Demo User B", role: "Sales Executive", total: 72, target: 100 },
  { id: "p3", name: "Demo User C", role: "CRM User", total: 64, target: 90 },
  { id: "p4", name: "Demo User D", role: "CRM User", total: 51, target: 80 },
];
