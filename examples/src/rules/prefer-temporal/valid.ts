export const dueDate = Temporal.PlainDate.from({ year: 2026, month: 1, day: 15 });
export const birthday = Temporal.PlainDate.from("2026-03-01");
// Plain millisecond timings are allowed by default.
export const startedAt = Date.now();
// Converting at a boundary to an API that needs a Date.
export const legacy = new Date(Temporal.Now.instant().epochMilliseconds);
