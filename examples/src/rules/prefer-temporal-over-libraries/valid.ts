import type { Locale } from "date-fns";

export const locale: Locale | undefined = undefined;
export const label = Temporal.Now.plainDateISO().toLocaleString("en", { dateStyle: "medium" });
