// The small build of zod: the full one adds 90 KB to the page.
import * as z from "zod/mini";

// Shared by the Customers and Delivery Agents "create" dialogs — the shape
// is identical (name/email/password/phone/address), only the role differs.
export const createTenantUserSchema = z.object({
  name: z.string().check(z.minLength(1, "Name is required")),
  email: z.email("Enter a valid email address"),
  password: z.string().check(z.minLength(6, "Password must be at least 6 characters")),
  phone: z.optional(z.string()),
  address: z.optional(z.string()),
  // Consumer only — ignored server-side for a delivery agent, same as address.
  area: z.optional(z.string()),
});

export type CreateTenantUserFormValues = z.infer<typeof createTenantUserSchema>;
