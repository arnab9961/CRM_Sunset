import type { ResourceField } from "@/components/settings/ResourcePage";

/**
 * Describes every CRM master list that is edited through the generic
 * /crm/settings/[entity] screen. The slug matches the API path
 * /crm/config/{slug}. Teams have their own screen (/crm/settings/teams).
 */

export type ConfigColumnKind = "text" | "percent" | "number" | "money" | "stage" | "source" | "formId";

export interface ConfigColumn {
  key: string;
  header: string;
  kind?: ConfigColumnKind;
  sortable?: boolean;
}

export interface ConfigEntity {
  slug: string;
  group: "pipeline" | "lead" | "visit";
  title: string;
  /** Singular, used in buttons ("Add Lead source"). */
  itemLabel: string;
  summary: string;
  description: string;
  fields: ResourceField[];
  columns: ConfigColumn[];
  emptyTitle: string;
  emptyMessage: string;
  searchPlaceholder: string;
}

const nameField = (label: string, placeholder: string): ResourceField => ({
  name: "name",
  label,
  type: "text",
  required: true,
  placeholder,
});

const descriptionField: ResourceField = {
  name: "description",
  label: "Description",
  type: "textarea",
  colSpan: 2,
  omitIfBlank: true,
  helper: "Optional. A short note so other people know what this is for.",
};

const orderField: ResourceField = {
  name: "sort_order",
  label: "Display order",
  type: "number",
  required: true,
  defaultValue: 0,
  min: 0,
  helper: "Smaller numbers appear first in lists.",
};

const activeField: ResourceField = {
  name: "is_active",
  label: "Active",
  type: "checkbox",
  defaultValue: true,
  helper: "Inactive items stay on old records but cannot be chosen for new ones.",
};

const simpleColumns: ConfigColumn[] = [
  { key: "name", header: "Name", sortable: true },
  { key: "description", header: "Description" },
  { key: "sort_order", header: "Order", kind: "number", sortable: true },
];

function simple(
  slug: string,
  group: ConfigEntity["group"],
  title: string,
  itemLabel: string,
  summary: string,
  namePlaceholder: string,
  description = summary,
): ConfigEntity {
  return {
    slug,
    group,
    title,
    itemLabel,
    summary,
    description,
    fields: [nameField(`${itemLabel} name`, namePlaceholder), descriptionField, orderField, activeField],
    columns: simpleColumns,
    emptyTitle: `No ${title.toLowerCase()} yet`,
    emptyMessage: `Add your first ${itemLabel.toLowerCase()} so your team can pick it on leads.`,
    searchPlaceholder: `Search ${title.toLowerCase()}…`,
  };
}

export const configEntities: ConfigEntity[] = [
  {
    slug: "lead-stages",
    group: "pipeline",
    title: "Lead Stages",
    itemLabel: "Lead stage",
    summary: "The steps a lead moves through, with the chance of a sale at each step.",
    description:
      "Stages show where a lead is in your sales process. The probability is used to estimate expected sales. The funnel position decides the order in the Sales Funnel report.",
    fields: [
      nameField("Stage name", "Token"),
      {
        name: "probability",
        label: "Sales probability (%)",
        type: "number",
        required: true,
        defaultValue: 0,
        min: 0,
        max: 100,
        helper: "How likely a lead at this stage is to buy, from 0 to 100.",
      },
      {
        name: "funnel_order",
        label: "Funnel position",
        type: "number",
        min: 1,
        helper: "Leave empty to keep this stage out of the funnel report. Each position can be used once.",
      },
      orderField,
      { ...descriptionField },
      activeField,
    ],
    columns: [
      { key: "name", header: "Stage", sortable: true },
      { key: "probability", header: "Probability", kind: "percent", sortable: true },
      { key: "funnel_order", header: "Funnel position", kind: "number", sortable: true },
      { key: "sort_order", header: "Order", kind: "number", sortable: true },
    ],
    emptyTitle: "No lead stages yet",
    emptyMessage: "Add the stages your sales process uses, for example New Lead, Follow Up and Sold.",
    searchPlaceholder: "Search stages…",
  },
  {
    slug: "communication-statuses",
    group: "pipeline",
    title: "Communication Statuses",
    itemLabel: "Communication status",
    summary: "The outcome of a call or message. Can move the lead to a stage automatically.",
    description:
      "Staff choose a communication status when they save a follow-up. If a status is linked to a stage, the lead moves to that stage automatically and the journey records it as automation.",
    fields: [
      nameField("Status name", "Call Back Later"),
      {
        name: "mapped_stage_id",
        label: "Move the lead to this stage",
        type: "select",
        optionsFrom: { endpoint: "/crm/config/lead-stages/options", emptyLabel: "Do not change the stage" },
        helper: "Optional. When someone saves a follow-up with this status, the lead moves to the chosen stage.",
      },
      orderField,
      descriptionField,
      activeField,
    ],
    columns: [
      { key: "name", header: "Status", sortable: true },
      { key: "mapped_stage_name", header: "Moves lead to", kind: "stage" },
      { key: "sort_order", header: "Order", kind: "number", sortable: true },
    ],
    emptyTitle: "No communication statuses yet",
    emptyMessage: "Add statuses such as Call Received or Busy so follow-ups can be recorded.",
    searchPlaceholder: "Search statuses…",
  },
  simple(
    "lead-categories",
    "pipeline",
    "Lead Categories",
    "Lead category",
    "How warm a lead is, for example Hot, Warm or Cold.",
    "Hot",
  ),
  simple(
    "lead-sources",
    "pipeline",
    "Lead Sources",
    "Lead source",
    "Where leads come from, for example Facebook or Walk-in.",
    "Walk-in",
  ),
  {
    slug: "campaigns",
    group: "pipeline",
    title: "Campaigns",
    itemLabel: "Campaign",
    summary: "Marketing campaigns, and the Facebook form each one uses.",
    description:
      "A campaign belongs to a lead source. Add the Facebook Form ID so leads from that form are linked to the right campaign once Facebook is connected.",
    fields: [
      nameField("Campaign name", "Eid Offer 2026"),
      {
        name: "source_id",
        label: "Lead source",
        type: "select",
        optionsFrom: { endpoint: "/crm/config/lead-sources/options", emptyLabel: "No source" },
      },
      {
        name: "facebook_form_id",
        label: "Facebook Form ID",
        type: "text",
        omitIfBlank: true,
        placeholder: "e.g. 1234567890",
        helper: "Optional. Each form can belong to only one active campaign.",
      },
      orderField,
      descriptionField,
      activeField,
    ],
    columns: [
      { key: "name", header: "Campaign", sortable: true },
      { key: "source_name", header: "Source", kind: "source" },
      { key: "facebook_form_id", header: "Facebook Form ID", kind: "formId" },
      { key: "sort_order", header: "Order", kind: "number", sortable: true },
    ],
    emptyTitle: "No campaigns yet",
    emptyMessage: "Add a campaign to track which marketing effort brings in leads.",
    searchPlaceholder: "Search campaigns…",
  },
  simple("professions", "lead", "Professions", "Profession", "What a lead does for a living.", "Engineer"),
  simple("areas", "lead", "Areas", "Area", "Areas or neighbourhoods leads are interested in.", "Dhanmondi"),
  simple(
    "projects",
    "lead",
    "Interested Projects",
    "Project",
    "The list of projects a lead can be interested in.",
    "Sunset Green Valley",
  ),
  {
    slug: "price-ranges",
    group: "lead",
    title: "Price Ranges",
    itemLabel: "Price range",
    summary: "Budget bands used when recording what a lead can afford.",
    description: "Price ranges are shown on lead requirements. Amounts are in Bangladeshi Taka (BDT).",
    fields: [
      nameField("Range name", "50-80 Lakh"),
      {
        name: "min_amount",
        label: "Minimum amount (BDT)",
        type: "number",
        defaultValue: 0,
        min: 0,
        step: 1,
      },
      {
        name: "max_amount",
        label: "Maximum amount (BDT)",
        type: "number",
        defaultValue: 0,
        min: 0,
        step: 1,
        helper: "Use 0 if there is no upper limit.",
      },
      orderField,
      activeField,
    ],
    columns: [
      { key: "name", header: "Range", sortable: true },
      { key: "min_amount", header: "Minimum", kind: "money" },
      { key: "max_amount", header: "Maximum", kind: "money" },
      { key: "sort_order", header: "Order", kind: "number", sortable: true },
    ],
    emptyTitle: "No price ranges yet",
    emptyMessage: "Add budget bands such as Below 50 Lakh or 1-2 Crore.",
    searchPlaceholder: "Search price ranges…",
  },
  simple(
    "requirement-types",
    "lead",
    "Requirement Types",
    "Requirement type",
    "What a lead wants to buy, for example Flat or Land.",
    "Flat",
  ),
  simple("offers", "lead", "Offers", "Offer", "Discounts and offers staff can mention to leads.", "10% Discount"),
  simple(
    "visit-places",
    "visit",
    "Visit Places",
    "Visit place",
    "Where a visit can take place, for example Office or Project Site.",
    "Project Site",
  ),
  simple(
    "visit-statuses",
    "visit",
    "Visit Statuses",
    "Visit status",
    "Scheduled, Visited, Cancelled and Missed.",
    "Scheduled",
    "Visit statuses describe what happened to a visit. The four standard statuses are used by the visit screens and reports, so rename them with care.",
  ),
  simple(
    "task-types",
    "visit",
    "Task Types",
    "Task type",
    "Kinds of tasks that can be scheduled on a lead.",
    "Document Collection",
  ),
];

export const configGroups: { key: ConfigEntity["group"]; title: string; description: string }[] = [
  { key: "pipeline", title: "Lead pipeline", description: "Stages, statuses, categories, sources and campaigns." },
  { key: "lead", title: "Lead details", description: "Lists used on the lead form and requirements." },
  { key: "visit", title: "Visits and tasks", description: "Places, statuses and task types for site visits." },
];

export function findConfigEntity(slug: string): ConfigEntity | undefined {
  return configEntities.find((entity) => entity.slug === slug);
}
