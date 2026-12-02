import { cva } from "class-variance-authority";

export const menuContent = cva("data-[state=open]:animate-in data-[state=open]:zoom-in-95", {
  variants: { size: { sm: "p-1", md: "p-2" } },
});

export const menuContentWithOrigin = cva("origin-(--radix-dropdown-menu-content-transform-origin) data-[state=open]:zoom-in-95");

export const tabular = "tabular-nums";

export const focusRing = "focus:ring-2";

export function badgeClasses(tone: string) {
  return cn("rounded-full", tone === "danger" && "bg-red-500");
}
