import { z } from "zod";

// Shared by the Customers and Delivery Agents "create" dialogs — the shape
// is identical (name/email/password/phone/address), only the role differs.
export const createTenantUserSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().optional(),
  address: z.string().optional(),
  // Consumer only — ignored server-side for a delivery agent, same as address.
  area: z.string().optional(),
});

export type CreateTenantUserFormValues = z.infer<typeof createTenantUserSchema>;
