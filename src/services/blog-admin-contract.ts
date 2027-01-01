import type { BlogPage, BlogPost, BlogPostSummary } from "../types/blog";

export const blogLimits = {
  jsonBytes: 100 * 1024,
  slug: 200,
  excerpt: 1000,
  content: 80_000,
} as const;

export type BlogInput = Pick<
  BlogPost,
  | "title"
  | "language"
  | "slug"
  | "coverImage"
  | "content"
  | "categories"
  | "author"
  | "anonymous"
  | "excerpt"
  | "status"
> & { publishedAt?: string };
export const inputFields = [
  "title",
  "language",
  "slug",
  "coverImage",
  "content",
  "categories",
  "author",
  "anonymous",
  "excerpt",
  "status",
  "publishedAt",
] as const;
export const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const validDate = (value: unknown) =>
  typeof value === "string" && Number.isFinite(Date.parse(value));
export const validBlogId = (id: string) => /^[a-f0-9]{24}$/.test(id);
export function suggestSlug(title: string, language: "en" | "es") {
  const part = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${language}/${part}`;
}
function validateText(value: Record<string, unknown>) {
  const errors: Record<string, string> = {};
  for (const [key, max] of [
    ["title", 300],
    ["author", 200],
    ["excerpt", blogLimits.excerpt],
    ["content", blogLimits.content],
    ["coverImage", 2048],
  ] as const) {
    if (typeof value[key] !== "string" || value[key].length > max)
      errors[key] =
        `Must be text with at most ${max.toLocaleString()} characters.`;
  }
  for (const key of ["title", "content", "coverImage"])
    if (typeof value[key] === "string" && !value[key].trim())
      errors[key] = "Required.";
  return errors;
}

const validLanguage = (language: unknown) => language === "en" || language === "es";
const validStatus = (status: unknown) => status === "draft" || status === "published";
function matchesLanguage(slug: unknown, language: unknown): slug is string {
  return (
    validLanguage(language) &&
    typeof slug === "string" &&
    /^(en|es)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) &&
    slug.startsWith(`${language}/`)
  );
}

function validCover(value: unknown) {
  // oxlint-disable-next-line no-control-regex
  if (typeof value !== "string" || /[\s\x00-\x1f\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validCategories(value: unknown) {
  return (
    Array.isArray(value) &&
    value.length <= 20 &&
    new Set(value).size === value.length &&
    value.every((item) =>
      typeof item === "string" && item.trim().length > 0 && item.length <= 80,
    )
  );
}

function validPublicationDate(value: unknown) {
  if (value === undefined) return true;
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z)?$/.test(value) &&
    validDate(value) &&
    new Date(value).toISOString().slice(0, 10) === value.slice(0, 10)
  );
}

export function validateBlogInput(value: unknown): Record<string, string> {
  if (!isObject(value)) return { content: "Expected a JSON post." };
  const errors = validateText(value);
  if (!validLanguage(value.language)) errors.language = "Choose English or Spanish.";
  if (!matchesLanguage(value.slug, value.language) || value.slug.length > blogLimits.slug)
    errors.slug =
      "Use the selected language prefix and lowercase words separated by hyphens.";
  if (!validCover(value.coverImage))
    errors.coverImage = "Enter an HTTPS image URL without credentials.";
  if (!validCategories(value.categories))
    errors.categories = "Use up to 20 unique categories, each at most 80 characters.";
  if (typeof value.anonymous !== "boolean")
    errors.anonymous = "Choose whether the post is anonymous.";
  if (!validStatus(value.status)) errors.status = "Choose draft or published.";
  if (!validPublicationDate(value.publishedAt))
    errors.publishedAt = "Enter a valid publication date.";
  return errors;
}

function hasAdminDates(value: Record<string, unknown>) {
  return (
    (value.publishedAt === undefined || validDate(value.publishedAt)) &&
    (value.displayDate === undefined || typeof value.displayDate === "string") &&
    validDate(value.createdAt) &&
    validDate(value.updatedAt)
  );
}

function hasSummaryFields(value: Record<string, unknown>) {
  return (
    ["title", "author", "excerpt", "coverImage"].every(
      (key) => typeof value[key] === "string",
    ) &&
    typeof value.anonymous === "boolean" &&
    Array.isArray(value.categories) &&
    value.categories.every((item) => typeof item === "string") &&
    Number.isInteger(value.readingMinutes) &&
    Number(value.readingMinutes) >= 0
  );
}

export function isAdminSummary(value: unknown): value is BlogPostSummary {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    validBlogId(value.id) &&
    matchesLanguage(value.slug, value.language) &&
    validStatus(value.status) &&
    hasAdminDates(value) &&
    hasSummaryFields(value)
  );
}
export function isAdminPost(value: unknown): value is BlogPost {
  return (
    isAdminSummary(value) &&
    "content" in value &&
    typeof value.content === "string"
  );
}
export function isAdminPage(value: unknown): value is BlogPage {
  return (
    isObject(value) &&
    Array.isArray(value.data) &&
    value.data.every(isAdminSummary) &&
    isObject(value.pagination) &&
    ["page", "limit", "total", "pages"].every(
      (key) =>
        Number.isInteger((value.pagination as Record<string, unknown>)[key]) &&
        Number((value.pagination as Record<string, unknown>)[key]) >=
          (key === "page" || key === "limit" ? 1 : 0),
    )
  );
}
