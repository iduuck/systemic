// Markdown version of every page at its URL + ".md" (see lib/markdown.ts).
import type { APIRoute, GetStaticPaths } from "astro";
import { markdownPages } from "../lib/markdown";

export const getStaticPaths: GetStaticPaths = () =>
  markdownPages().map(({ slug, body }) => ({ params: { slug }, props: { body } }));

export const GET: APIRoute = ({ props }) =>
  new Response((props.body as () => string)(), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
