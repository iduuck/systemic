import { format } from "date-fns";

export const dueDate = new Date(2026, 0, 15);
export const label = format(dueDate, "PP");
