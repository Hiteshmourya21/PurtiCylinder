import { z } from "zod";

// warehouseId is deliberately not here — it's driven by local useState (a
// controlled Select, not a react-hook-form watch()) to avoid React
// Compiler's "watch() can't be safely memoized" warning; validated manually
// before submit instead.
export const createManagerSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  phone: z.string().optional(),
});

export type CreateManagerFormValues = z.infer<typeof createManagerSchema>;
