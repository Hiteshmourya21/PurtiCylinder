import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

const isPhone = (value: string) => /^\+?[\d\s-]{10,16}$/.test(value);

// Customers often have no email, so their phone works too.
export const customerLoginSchema = z.object({
  login: z
    .string()
    .trim()
    .refine((value) => isPhone(value) || z.email().safeParse(value).success, "Enter your phone number or email"),
  password: z.string().min(1, "Password is required"),
});

export type CustomerLoginFormValues = z.infer<typeof customerLoginSchema>;

export const loginField = (login: string) => (isPhone(login) ? { phone: login } : { email: login });
