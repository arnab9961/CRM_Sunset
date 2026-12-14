// Public address of the CRM, used for search engine metadata (canonical URL, sitemap, robots).
export const SITE_URL = (process.env.SITE_URL ?? "https://crm.sunsetgroup.tech").replace(/\/+$/, "");
export const SITE_NAME = "Sunset CRM";
export const SITE_DESCRIPTION =
  "Sunset CRM by Sunset Group. Sign in to manage real estate leads, follow-ups, site visits and sales.";
