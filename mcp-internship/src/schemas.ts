import { z } from "zod";

const noHtmlTags = (value: string) => !/<[^>]*>/.test(value);

export const searchCompanyInput = z.object({
  query: z.string().trim().min(1).max(100)
}).strict();

export const addCompanyInput = z.object({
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
  }, "Website must be a valid http or https URL"),
  location: z.string().trim().max(100).optional(),
  roles: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
  notes: z.string().trim().max(500).refine(noHtmlTags, "Notes must not contain HTML tags").optional()
}).strict();

export type AddCompanyInput = z.infer<typeof addCompanyInput>;
