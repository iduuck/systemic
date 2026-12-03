// The setup prompt for coding agents, shown collapsed on the home page and on Installation
// ("or install with Claude, Codex and other agents."). The copy button copies the full prompt.
// Markup comes from here so Markdown (<!-- agent-prompt -->) and Astro pages render the same;
// styles live in global.css, the toggle and copy scripts in DocsLayout.

import { CLAUDE_LOGO } from "./brand-icons";

const SITE = (import.meta.env.SITE ?? "https://systomic.dev").replace(/\/$/, "");

export const AGENT_PROMPT = `Set up systomic in this project. systomic is an Oxlint plugin (with a Stylelint companion) that checks UI code against the design system. Docs for agents: ${SITE}/llms.txt (every page is also available as Markdown at its URL + ".md"). Read ${SITE}/installation.md and ${SITE}/configuration.md before you change anything.

The settings matter: with the wrong alias, packages or stylesheets, rules silently miss components and classes. Don't guess them, and don't just copy the defaults.

1. Look at the project first, without changing anything:
   - package manager, monorepo layout, existing Oxlint / ESLint / Stylelint config and lint scripts
   - import aliases (tsconfig "paths"), where the design-system components live (app folder, workspace package or published package)
   - how styles are written: Tailwind, CSS modules, global stylesheets, StyleX, inline styles; class helpers (cn, clsx, cva, tv)
   - UI and overlay libraries (Radix, Base UI, …), the icon library, the animation library, date libraries (date-fns, dayjs, moment, Luxon)

2. Ask me about the settings before you write them. If you have a tool for asking questions with options (question cards, e.g. AskUserQuestion in Claude Code, request_user_input in Codex), use it; otherwise ask in chat, a few questions at a time. Put your recommendation first, based on what you found, and say why. Ask about:
   - presets: recommended.json only, or also suggestions.json (good practice, warnings only)
   - Stylelint for .css/.scss files: yes or no (only if the project has stylesheets)
   - settings.systomic.alias: confirm the mapping you found (default { "@/": "src/" })
   - settings.systomic.packages: which packages to follow for annotations (recommended: only the design-system packages, so large libraries like icon sets aren't parsed)
   - settings.systomic.stylesheets: global stylesheets whose classes are used by name
   - severity during rollout: keep the preset severities, or start with everything on "warn" so CI doesn't break
   - rules to switch off or tune, where the project clearly differs from the defaults: prefer-temporal / prefer-temporal-over-libraries (is moving to Temporal wanted? which date libraries to allow for now), animation-duration (limits; components that should count as modal/dropdown/toast), no-hardcoded-values (ignore the design-system folder itself), required-parts (parts of composable components), class helpers beyond cn/clsx/cva/tv

3. Then set it up:
   - install with the project's package manager: systomic and oxlint (and stylelint if chosen) as dev dependencies
   - extend the chosen presets in .oxlintrc.json and add the settings under "settings": { "systomic": { … } }, plus rule options next to the rules
   - if chosen, stylelint.config.mjs with extends: ["systomic/configs/stylelint.mjs"]
   - lint scripts in package.json if there are none

4. Offer annotations, don't add them unasked: @systomic-allow / @systomic-disallow (what call sites may or may not pass), @systomic-parts (required parts) and @systomic-overlay on the main design-system components (see ${SITE}/annotations.md). Show me the list first.

5. Run the linters and give me a short summary: findings per rule, and which ones look like real issues vs. settings that need tuning. Don't fix findings in bulk; ask first.`;

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Simplified mark, drawn with currentColor (no official Codex mark in Simple Icons).
const CODEX = `<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 1.25c1.3 0 2.2.75 2.85 1.45.95-.1 2.1.1 2.75 1.2.65 1.1.3 2.25-.2 3.1.5.85.85 2 .2 3.1-.65 1.1-1.8 1.3-2.75 1.2-.65.7-1.55 1.45-2.85 1.45s-2.2-.75-2.85-1.45c-.95.1-2.1-.1-2.75-1.2-.65-1.1-.3-2.25.2-3.1-.5-.85-.85-2-.2-3.1.65-1.1 1.8-1.3 2.75-1.2C5.8 2 6.7 1.25 8 1.25Z"/><path d="m5.6 6.4 1.6 1.6-1.6 1.6M8.4 9.75h2" fill="none" stroke="var(--surface)" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const COPY_ICONS = `<svg class="i-copy" viewBox="0 0 16 16" aria-hidden="true"><rect x="6.25" y="6.25" width="7" height="7" rx="1.75" fill="none" stroke="currentColor" stroke-width="1.5"></rect><path d="M4.5 9.75A1.75 1.75 0 0 1 2.75 8V4.5a1.75 1.75 0 0 1 1.75-1.75H8a1.75 1.75 0 0 1 1.75 1.75" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg><svg class="i-check" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.4 7.9 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"></path></svg>`;

let count = 0;

export function agentPromptHTML() {
  const id = `agent-prompt-${++count}`;
  return `<div class="agent-prompt copy-line" data-agent-prompt>
  <button type="button" class="agent-prompt-toggle" aria-expanded="false" aria-controls="${id}">
    <span class="agent-prompt-line">or install with <span class="agent">${CLAUDE_LOGO}Claude</span>, <span class="agent">${CODEX}Codex</span> and other agents.</span>
    <svg class="chevron" viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 6.25 3.5 3.5 3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <span class="visually-hidden">Show the setup prompt</span>
  </button>
  <button type="button" data-copy="${escape(AGENT_PROMPT)}" aria-label="Copy setup prompt for your agent">${COPY_ICONS}</button>
  <div class="agent-prompt-body" id="${id}" inert><div><pre>${escape(AGENT_PROMPT)}</pre></div></div>
</div>`;
}
