// One before/after demo per rule. Each file is named after its rule in PascalCase
// (TabularNums.astro to tabular-nums) and is picked up automatically.
const modules = import.meta.glob<{ default: (props: Record<string, never>) => unknown }>("./*.astro", {
  eager: true,
});

const kebab = (name: string) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

export const demos: Record<string, (props: Record<string, never>) => unknown> = Object.fromEntries(
  Object.entries(modules).map(([path, mod]) => [kebab(path.slice(2, -6)), mod.default]),
);
