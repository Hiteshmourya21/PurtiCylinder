import { z } from "zod";

// Accepts the ways people write an Indian mobile number: spaces, dashes, a
// leading 0 or +91. The backend checks it again.
export function isIndianMobile(value: string): boolean {
  return /^(?:91|0)?[6-9]\d{9}$/.test(value.replace(/\D/g, ""));
}

export const demoRequestSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  agencyName: z.string().trim().min(1, "Enter your agency's name.").max(100),
  phone: z.string().refine(isIndianMobile, "Enter a 10 digit mobile number."),
  ordersPerDay: z.enum(["under_20", "20_to_100", "over_100"]),
  website: z.string().optional(),
});

export type DemoRequestValues = z.infer<typeof demoRequestSchema>;
