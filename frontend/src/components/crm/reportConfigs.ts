export type ReportFilterKey =
  | "user"
  | "team"
  | "source"
  | "stage"
  | "project"
  | "property_type"
  | "status"
  | "group";

export interface ReportConfig {
  slug: string;
  /** Filters shown in the filter drawer (the date range and search are always available). */
  filters: ReportFilterKey[];
  /** Plain-English statement of which date the range applies to. */
  dateAppliesTo: string;
  /** Default length of the date range in days. null means all dates. */
  defaultDays: number | null;
  searchPlaceholder: string;
  userLabel?: string;
  /** Options for the report-specific "group" filter. */
  groupLabel?: string;
  groupOptions?: { value: string; label: string }[];
  statusOptions?: { value: string; label: string }[];
  /** Show the "include junk leads" switch. Reports about people or calls do not need it, but it is harmless. */
  junkToggle?: boolean;
  emptyMessage: string;
}

const COMMON_EMPTY = "Try a wider date range or remove some filters.";

export const PROPERTY_TYPE_OPTIONS = ["Used", "Ready", "Ongoing", "Land Share", "Land"];

export const REPORT_CONFIGS: Record<string, ReportConfig> = {
  call: {
    slug: "call",
    filters: ["user", "team", "source", "stage"],
    dateAppliesTo: "the day each call or follow-up was logged",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Logged by",
    junkToggle: true,
    emptyMessage: "No calls or follow-ups were logged in this range. " + COMMON_EMPTY,
  },
  "call-details": {
    slug: "call-details",
    filters: ["user", "team", "source", "stage"],
    dateAppliesTo: "the day each entry was logged",
    defaultDays: 30,
    searchPlaceholder: "Lead, mobile or comment",
    userLabel: "Logged by",
    junkToggle: true,
    emptyMessage: "No entries were logged in this range. " + COMMON_EMPTY,
  },
  "user-wise": {
    slug: "user-wise",
    filters: ["user", "team", "source", "stage"],
    dateAppliesTo: "the lead date for lead counts, and the day of the work for calls, follow-ups and visits",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    junkToggle: true,
    emptyMessage: "No users have leads or activity in this range. " + COMMON_EMPTY,
  },
  "user-activity": {
    slug: "user-activity",
    filters: ["user", "team", "source", "stage", "group"],
    dateAppliesTo: "the day each activity was logged",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    junkToggle: true,
    groupLabel: "Show",
    groupOptions: [
      { value: "", label: "One row per user" },
      { value: "day", label: "One row per user per day" },
    ],
    emptyMessage: "No activity was logged in this range. " + COMMON_EMPTY,
  },
  "source-wise": {
    slug: "source-wise",
    filters: ["user", "team", "source", "stage", "project"],
    dateAppliesTo: "the lead date (when the lead was created)",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: true,
    emptyMessage: "No leads were created in this range. " + COMMON_EMPTY,
  },
  funnel: {
    slug: "funnel",
    filters: ["user", "team", "source", "project"],
    dateAppliesTo: "the lead date (when the lead was created)",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: true,
    emptyMessage: "No leads were created in this range. " + COMMON_EMPTY,
  },
  team: {
    slug: "team",
    filters: ["team", "user", "source", "stage", "project"],
    dateAppliesTo: "the lead date for lead counts, and the day of the work for follow-ups, calls and visits",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    junkToggle: true,
    emptyMessage: "No teams or leads match. " + COMMON_EMPTY,
  },
  "interested-property": {
    slug: "interested-property",
    filters: ["user", "team", "source", "stage", "project", "property_type"],
    dateAppliesTo: "the lead date (when the lead was created)",
    defaultDays: 30,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: true,
    emptyMessage: "No leads have a project or requirement recorded in this range. " + COMMON_EMPTY,
  },
  requirements: {
    slug: "requirements",
    filters: ["user", "team", "source", "stage", "project", "property_type"],
    dateAppliesTo: "the day each requirement was added",
    defaultDays: 30,
    searchPlaceholder: "Lead, description or pricing notes",
    userLabel: "Added by",
    junkToggle: true,
    emptyMessage: "No requirements were added in this range. " + COMMON_EMPTY,
  },
  "sales-probability": {
    slug: "sales-probability",
    filters: ["user", "team", "source", "stage", "project"],
    dateAppliesTo: "the lead date (when the lead was created)",
    defaultDays: null,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: false,
    emptyMessage: "There are no open leads that match.",
  },
  "property-sale": {
    slug: "property-sale",
    filters: ["user", "team", "source", "stage", "project", "property_type"],
    dateAppliesTo: "the sold date for sold leads, and the lead date for the others",
    defaultDays: null,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: false,
    emptyMessage: "No token, booking or sold leads match. " + COMMON_EMPTY,
  },
  missed: {
    slug: "missed",
    filters: ["user", "team", "source", "stage", "project"],
    dateAppliesTo: "the day the follow-up or visit was due",
    defaultDays: null,
    searchPlaceholder: "Lead name, mobile or code",
    userLabel: "Assigned to",
    junkToggle: false,
    emptyMessage: "Nothing is overdue. Great work.",
  },
  "deal-negotiation": {
    slug: "deal-negotiation",
    filters: ["user", "team", "source", "stage", "project", "status"],
    dateAppliesTo: "the day each negotiation round was created",
    defaultDays: 30,
    searchPlaceholder: "Lead or unit description",
    userLabel: "Created by",
    junkToggle: false,
    statusOptions: [
      { value: "pending", label: "Pending approval" },
      { value: "approved", label: "Approved" },
      { value: "rejected", label: "Rejected" },
    ],
    emptyMessage: "No negotiation rounds in this range. " + COMMON_EMPTY,
  },
  "call-log": {
    slug: "call-log",
    filters: ["user", "team", "source", "stage", "project"],
    dateAppliesTo: "the time of the call",
    defaultDays: 30,
    searchPlaceholder: "Phone number, lead or notes",
    userLabel: "Called by",
    junkToggle: false,
    emptyMessage: "No calls were recorded in this range. " + COMMON_EMPTY,
  },
  "call-log-details": {
    slug: "call-log-details",
    filters: ["user", "team", "source", "stage", "project"],
    dateAppliesTo: "the time of the call",
    defaultDays: 30,
    searchPlaceholder: "Phone number, lead or notes",
    userLabel: "Called by",
    junkToggle: false,
    emptyMessage: "No calls were recorded in this range. " + COMMON_EMPTY,
  },
};
