// expect-next-line: systemic/prefer-temporal-over-libraries
import { format } from "date-fns";
// expect-next-line: systemic/prefer-temporal-over-libraries
import dayjs from "dayjs";

export const label = format(dayjs().toDate(), "PP");
