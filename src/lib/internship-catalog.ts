export const INTERNSHIP_DOMAINS = [
  { name: "Web Development", slug: "web-development" },
  { name: "Java Development", slug: "java" },
  { name: "Python Development", slug: "python" },
  { name: "Data Science", slug: "data-science" },
  { name: "Machine Learning", slug: "machine-learning" },
  { name: "Artificial Intelligence", slug: "artificial-intelligence" },
  { name: "Cyber Security", slug: "cyber-security" },
  { name: "Cloud Computing", slug: "cloud-computing" },
  { name: "Full Stack Development", slug: "full-stack-development" },
  { name: "Digital Marketing", slug: "digital-marketing" },
  { name: "UI/UX Design", slug: "ui-ux-design" },
  { name: "Graphic Design", slug: "graphic-design" },
  { name: "Android Development", slug: "android-development" },
  { name: "Business Development", slug: "business-development" },
  { name: "Content Writing", slug: "content-writing" },
  { name: "Data Analytics", slug: "data-analytics" },
] as const;

export const INTERNSHIP_PACKAGES = [
  { months: 1, priceInr: 199 },
  { months: 2, priceInr: 299 },
  { months: 3, priceInr: 499 },
] as const;

export const TRACKED_DOCUMENTS = [
  { key: "offer_letter", label: "Offer Letter" },
  { key: "lor", label: "Letter of Recommendation (LOR)" },
  { key: "internship_certificate", label: "Internship Certificate" },
] as const;

export type TrackedDocumentKey = (typeof TRACKED_DOCUMENTS)[number]["key"];
export type DocumentStatus = "pending" | "issued" | "not_applicable";

export function canDownloadDocument(status: DocumentStatus, filePath: string | null): boolean {
  return status === "issued" && Boolean(filePath);
}

export function formatRupees(amount: number): string {
  return `₹${amount}`;
}