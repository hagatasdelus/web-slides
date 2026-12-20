import { z } from "zod";

const FRONTMATTER_KEYS = [
  "title",
  "description",
  "slide",
  "theme",
  "telop",
  "author",
  "date",
  "conference",
  "image",
];

const dateString = z
  .union([z.string(), z.date()])
  .transform((value) => (typeof value === "string" ? value : toDateString(value)));

export const frontmatterSchema = z.strictObject({
  title: z.string(),
  description: z.string().default(""),
  slide: z.boolean().default(false),
  theme: z.enum(["dark", "light"]).default("dark"),
  telop: z.boolean().default(false),
  author: z.string().optional(),
  date: dateString.optional(),
  conference: z.string().optional(),
  image: z.string().optional(),
});

export type Frontmatter = z.output<typeof frontmatterSchema>;

export type FrontmatterResult =
  | { ok: true; frontmatter: Frontmatter }
  | { ok: false; error: string };

export function parseFrontmatter(input: unknown, fallbackTitle: string): FrontmatterResult {
  const candidate: unknown = input === undefined ? { title: fallbackTitle } : input;
  const parsed = frontmatterSchema.safeParse(candidate);

  if (parsed.success) {
    return { ok: true, frontmatter: parsed.data };
  }

  return {
    ok: false,
    error: parsed.error.issues.map((issue) => describeIssue(issue, candidate)).join("; "),
  };
}

function describeIssue(issue: z.core.$ZodIssue, input: unknown): string {
  if (issue.code === "unrecognized_keys") {
    return `unknown frontmatter key ${issue.keys.join(", ")}; allowed keys are ${FRONTMATTER_KEYS.join(", ")}`;
  }

  const received = issue.message.includes("received ")
    ? ""
    : `, received ${formatValue(valueAt(input, issue.path))}`;

  return `${issue.path.join(".") || "frontmatter"}: ${issue.message}${received}`;
}

function valueAt(input: unknown, path: PropertyKey[]): unknown {
  return path.reduce<unknown>(
    (value, key) =>
      typeof value === "object" && value !== null
        ? (value as Record<PropertyKey, unknown>)[key]
        : undefined,
    input,
  );
}

const formatValue = (value: unknown): string =>
  value === undefined ? "nothing" : JSON.stringify(value);

function toDateString(value: Date): string {
  const month = String(value.getUTCMonth() + 1).padStart(2, "0");
  const day = String(value.getUTCDate()).padStart(2, "0");
  return `${value.getUTCFullYear()}-${month}-${day}`;
}
