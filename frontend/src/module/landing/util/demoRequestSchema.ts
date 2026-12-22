// The small build of zod: the full one adds 90 KB to the page.
import * as z from "zod/mini";

// Accepts the ways people write an Indian mobile number: spaces, dashes, a
// leading 0 or +91. The backend checks it again.
export function isIndianMobile(value: string): boolean {
  return /^(?:91|0)?[6-9]\d{9}$/.test(value.replace(/\D/g, ""));
}

export const demoRequestSchema = z.object({
  name: z.string().check(z.trim(), z.minLength(1, "Enter your name."), z.maxLength(80)),
  agencyName: z.string().check(z.trim(), z.minLength(1, "Enter your agency's name."), z.maxLength(100)),
  phone: z.string().check(z.refine(isIndianMobile, "Enter a 10 digit mobile number.")),
  ordersPerDay: z.enum(["under_20", "20_to_100", "over_100"]),
  website: z.optional(z.string()),
});

export type DemoRequestValues = z.infer<typeof demoRequestSchema>;
