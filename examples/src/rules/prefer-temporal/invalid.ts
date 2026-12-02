// expect-next-line: systemic/prefer-temporal
export const dueDate = new Date(2026, 0, 15);
// expect-next-line: systemic/prefer-temporal
export const birthday = new Date("2026-03-01");
// expect-next-line: systemic/prefer-temporal
export const parsed = Date.parse("2026-03-01T10:00:00Z");
// expect-next-line: systemic/prefer-temporal
export function isDate(value: unknown) { return value instanceof Date; }
