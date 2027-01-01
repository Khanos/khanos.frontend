import type { APIRoute } from "astro";
import {
  adminBody,
  adminResult,
  BlogAdminError,
} from "../../../server/blogAdmin";
import { blogLimits, isObject } from "../../../services/blog-admin-contract";
import { renderBlog } from "../../../utils/blog-render";
export const POST: APIRoute = ({ request }) =>
  adminResult(async () => {
    const body = await adminBody(request);
    if (
      !isObject(body) ||
      typeof body.content !== "string" ||
      body.content.length > blogLimits.content
    )
      throw new BlogAdminError(422, {
        content: "Enter Markdown with at most 80,000 characters.",
      });
    return { html: renderBlog(body.content) };
  });
