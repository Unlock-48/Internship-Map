import { z } from "zod";

const noHtmlTags = (value: string) => !/<[^>]*>/.test(value);

export const internalCompanySchema = z.object({
  name: z.string().trim().min(2).max(150),
  website: z.string().trim().min(1).max(255).url().refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === "http:" || url.protocol === "https:")
        && Boolean(url.hostname)
        && !url.username
        && !url.password;
    } catch {
      return false;
    }
  }, "เว็บไซต์ต้องเป็น URL http หรือ https ที่ถูกต้อง"),
  location: z.string().trim().max(100).optional(),
  roles: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
  notes: z.string().trim().max(500).refine(noHtmlTags, "รายละเอียดห้ามมี HTML tags").optional()
}).strict();

export const internalCompanySearchSchema = z.string().trim().min(1).max(100);

export type InternalCompanyInput = z.infer<typeof internalCompanySchema>;

export function normalizeCompanyDomain(website: string): string {
  const hostname = new URL(website).hostname.toLowerCase().replace(/\.$/, "");
  return hostname.startsWith("www.") ? hostname.slice(4) : hostname;
}

export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export function getDomainSearchTerm(value: string): string {
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    return url.hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return value;
  }
}
