import { z } from "zod";

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters.`);

export const schoolSchema = z.object({
  name: text(120).min(1, "The school needs a name."),
  board: text(60),
  address: text(300),
  city: text(80),
  state: text(80),
  pincode: z.union([z.literal(""), z.string().trim().regex(/^\d{6}$/, "A PIN code has 6 digits.")]),
  phone: text(30),
  email: z.union([z.literal(""), z.email("Enter a valid email address.")]),
});
