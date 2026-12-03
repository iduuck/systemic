import type { ComponentProps } from "react";

/**
 * Primary action.
 *
 * @systomic-allow className placement
 * @systomic-allow style none
 * @systomic-allow tone neutral danger
 */
export function Button({ className, ...props }: ComponentProps<"button"> & { tone?: string }) {
  return <button className={className} {...props} />;
}
