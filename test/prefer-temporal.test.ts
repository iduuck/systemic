import path from "node:path";
import libraries from "../src/rules/prefer-temporal-over-libraries.ts";
import rule from "../src/rules/prefer-temporal.ts";
import { ruleTester } from "./rule-tester.ts";

const dbFile = path.join(import.meta.dirname, "fixtures/src/db/user.ts");
const appFile = path.join(import.meta.dirname, "fixtures/src/app/page.tsx");

ruleTester.run("prefer-temporal", rule, {
  valid: [
    `const now = Temporal.Now.instant();`,
    // Date.now() is a number; allowed by default.
    `const start = Date.now();`,
    // Converting back at a boundary.
    `const date = new Date(instant.epochMilliseconds);`,
    `const date = new Date(zoned.toInstant().epochMilliseconds);`,
    // A local `Date` isn't the global one.
    `import { Date } from "./calendar";\nconst d = new Date(); type T = Date;`,
    `class Date {}\nconst d = new Date();`,
    // Ignored paths.
    { filename: dbFile, code: `const created: Date = new Date();`, options: [{ ignore: ["src/db/**"] }] },
    // Source configured and imported.
    { code: `import { Temporal } from "temporal-polyfill";\nTemporal.Now.instant();`, options: [{ source: "temporal-polyfill" }] },
  ],
  invalid: [
    { code: `const now = new Date();`, errors: [{ messageId: "now" }] },
    { code: `const d = new Date("2026-12-02");`, errors: [{ messageId: "dateOnlyString", data: { value: "2026-12-02" } }] },
    { code: `const d = new Date("2026-12-02T10:00");`, errors: [{ messageId: "localString" }] },
    { code: `const d = new Date("2026-12-02T10:00:00Z");`, errors: [{ messageId: "parseString" }] },
    { code: "const d = new Date(`${y}-${m}-01`);", errors: [{ messageId: "parseString" }] },
    { code: `const d = new Date(2026, 0, 15);`, errors: [{ messageId: "components", data: { example: "{ year: 2026, month: 1, day: 15 }" } }] },
    { code: `const d = new Date(year, month, 1);`, errors: [{ messageId: "components", data: { example: "{ year, month: month + 1, day }" } }] },
    { code: `const d = new Date(timestamp);`, errors: [{ messageId: "epoch" }] },
    { code: `const s = Date();`, errors: [{ messageId: "call" }] },
    { code: `const t = Date.parse(input);`, errors: [{ messageId: "dateParse" }] },
    { code: `const t = Date.UTC(2026, 0, 1);`, errors: [{ messageId: "dateUtc" }] },
    { code: `const t = Date.now();`, options: [{ allowDateNow: false }], errors: [{ messageId: "dateNow" }] },
    { code: `if (value instanceof Date) {}`, errors: [{ messageId: "instanceOf" }] },
    { code: `interface Props { dueAt: Date; range?: [Date, Date] }`, errors: 3 },
    { filename: appFile, code: `const created: Date = new Date();`, options: [{ ignore: ["src/db/**"] }], errors: 2 },
    {
      // Global Temporal with a configured source: import added once.
      code: `const a = Temporal.Now.instant();\nconst b = Temporal.PlainDate.from("2026-12-02");`,
      options: [{ source: "temporal-polyfill" }],
      output: `import { Temporal } from "temporal-polyfill";\nconst a = Temporal.Now.instant();\nconst b = Temporal.PlainDate.from("2026-12-02");`,
      errors: [{ messageId: "importTemporal", data: { source: "temporal-polyfill" } }, { messageId: "importTemporal" }],
    },
  ],
});

ruleTester.run("prefer-temporal-over-libraries", libraries, {
  valid: [
    `import { Temporal } from "temporal-polyfill";`,
    `import { format } from "./date-fns";`,
    `import type { Locale } from "date-fns";`,
    { code: `import dayjs from "dayjs";`, options: [{ allow: ["dayjs"] }] },
    { filename: dbFile, code: `import { formatISO } from "date-fns";`, options: [{ ignore: ["src/db/**"] }] },
    { code: `import moment from "moment";`, options: [{ libraries: ["dayjs"] }] },
  ],
  invalid: [
    { code: `import moment from "moment";`, errors: [{ messageId: "library", data: { source: "moment", hint: "Temporal is immutable and covers parsing, math (`add`, `until`, `round`) and formatting (`toLocaleString`)" } }] },
    { code: `import { format, addDays } from "date-fns";`, errors: 1 },
    { code: `import { de } from "date-fns/locale";`, errors: 1 },
    { code: `import { TZDate } from "@date-fns/tz";`, errors: 1 },
    { code: `import utc from "dayjs/plugin/utc";`, errors: 1 },
    { code: `const { DateTime } = require("luxon");`, errors: 1 },
    { code: `const m = await import("moment-timezone");`, errors: 1 },
    { code: `export { format } from "date-fns";`, errors: 1 },
    { code: `import { parse } from "chrono-node";`, options: [{ libraries: ["chrono-node"] }], errors: 1 },
  ],
});
