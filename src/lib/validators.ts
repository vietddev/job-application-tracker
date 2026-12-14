import { z } from "zod";
import { SALARY_PERIODS, SALARY_PERIOD_MESSAGE, coerceMoney, interpretSalaryFields } from "@/lib/salary";
import { STAGES } from "@/lib/types";

export const signupSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(80, "Name is too long"),
    email: z
      .string()
      .trim()
      .max(255)
      .email("Enter a valid email")
      .transform((value) => value.toLowerCase()),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(200, "Password is too long"),
    confirmPassword: z
      .string("Confirm your password")
      .min(1, "Confirm your password")
      .max(200, "Password is too long"),
  })
  .refine((value) => value.password === value.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Enter a valid email")
    .transform((value) => value.toLowerCase()),
  password: z.string().min(1, "Password is required").max(200),
});

const httpUrl = z
  .string()
  .trim()
  .max(500, "Link is too long")
  .refine(
    (value) => value === "" || /^https?:\/\/\S+$/i.test(value),
    "Use a link that starts with http:// or https://",
  )
  .transform((value) => (value === "" ? null : value));

const money = z.unknown().transform((value, ctx): number | null => {
  const parsed = coerceMoney(value);
  if (!parsed.ok) {
    ctx.addIssue({ code: "custom", message: parsed.message });
    return z.NEVER;
  }
  return parsed.value;
});

const applicationFields = z
  .object({
    company: z.string().trim().min(1, "Company is required").max(120, "Company is too long"),
    role: z.string().trim().min(1, "Role is required").max(120, "Role is too long"),
    jobUrl: httpUrl,
    // Empty means "not applied yet / unknown" (wishlist items, undated imports).
    dateApplied: z
      .union([z.string(), z.null()])
      .optional()
      .transform((value) => (value ?? "").trim())
      .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Enter a valid date")
      .refine((value) => value === "" || parseISODate(value) !== null, "Enter a real calendar date")
      .transform((value) => (value === "" ? null : value)),
    salaryMin: money,
    salaryMax: money,
    salaryPeriod: z.enum(SALARY_PERIODS).default("YEAR"),
    notes: z.string().max(5000, "Notes are too long").optional().default(""),
    stage: z.enum(STAGES),
  })
  .refine(
    (value) =>
      value.salaryMin == null ||
      value.salaryMax == null ||
      value.salaryMax >= value.salaryMin,
    { message: "Salary max must be at least the minimum", path: ["salaryMax"] },
  );

// Inspect the suffixes before the money transforms discard the original strings.
export const applicationSchema = z.preprocess((input, ctx) => {
  if (!input || typeof input !== "object") return input;
  const raw = input as Record<string, unknown>;
  const fields = interpretSalaryFields(
    typeof raw.salaryMin === "string" ? raw.salaryMin : "",
    typeof raw.salaryMax === "string" ? raw.salaryMax : "",
  );
  if (fields.errors.salaryMax === SALARY_PERIOD_MESSAGE) {
    ctx.addIssue({ code: "custom", path: ["salaryMax"], message: SALARY_PERIOD_MESSAGE });
    return z.NEVER;
  }
  return fields.period ? { ...raw, salaryPeriod: fields.period } : raw;
}, applicationFields);

export const stageSchema = z.object({
  stage: z.enum(STAGES),
});

export const applicationFormSchema = applicationSchema.and(
  z.object({
    jobDescription: z
      .string()
      .max(20_000, "Job description is too long")
      .optional()
      .default(""),
    cvFileId: z
      .string()
      .trim()
      .max(200)
      .nullable()
      .optional()
      .transform((value) => (value ? value : null)),
  }),
);

export type ApplicationInput = z.infer<typeof applicationSchema>;
export type ApplicationFormInput = z.infer<typeof applicationFormSchema>;

export function zodMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

export function parseISODate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}
