// The small build of zod: the full one adds 90 KB to the page.
import * as z from "zod/mini";

// warehouseId is deliberately not here — it's driven by local useState (a
// controlled Select, not a react-hook-form watch()) to avoid React
// Compiler's "watch() can't be safely memoized" warning; validated manually
// before submit instead.
export const createManagerSchema = z.object({
  name: z.string().check(z.minLength(1, "Name is required")),
  email: z.email("Enter a valid email address"),
  password: z.string().check(z.minLength(6, "Password must be at least 6 characters")),
  phone: z.optional(z.string()),
});

export type CreateManagerFormValues = z.infer<typeof createManagerSchema>;
