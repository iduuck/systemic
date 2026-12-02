import type { ComponentProps } from "react";

/**
 * Primary action.
 *
 * @systemic-allow className placement
 * @systemic-allow style none
 * @systemic-allow tone neutral danger
 */
export function Button({ className, ...props }: ComponentProps<"button"> & { tone?: string }) {
  return <button className={className} {...props} />;
}
