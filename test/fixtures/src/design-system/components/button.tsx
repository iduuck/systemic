import type { ComponentProps } from "react";

/**
 * Primary action.
 *
 * @system-allow className placement
 * @system-allow style none
 * @system-allow tone neutral danger
 */
export function Button({ className, ...props }: ComponentProps<"button"> & { tone?: string }) {
  return <button className={className} {...props} />;
}
