import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";

// The rule docs stay in the repo's docs/ folder (they are linked from the README on GitHub);
// the site renders them as they are.
const ruleDocs = defineCollection({
  loader: glob({ pattern: "*.md", base: "../docs/rules" }),
});

const guides = defineCollection({
  loader: glob({ pattern: "*.md", base: "../docs" }),
});

export const collections = { ruleDocs, guides };
