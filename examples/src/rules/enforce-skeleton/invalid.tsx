import { useQuery } from "@tanstack/react-query";
import { Suspense } from "react";

declare function fetchUser(): Promise<{ name: string; plan: string }>;
declare function Feed(): React.ReactNode;

export function AccountName() {
  const { data } = useQuery({ queryKey: ["user"], queryFn: fetchUser });
  return (
    <p className="text-sm">
      {/* expect-next-line: systemic/enforce-skeleton */}
      {data && <span>{data.name}</span>}
    </p>
  );
}

export function PlanBadge() {
  const { data, isPending } = useQuery({ queryKey: ["user"], queryFn: fetchUser });
  // expect-next-line: systemic/enforce-skeleton
  if (isPending) return null;
  return <span className="rounded-full px-2">{data?.plan}</span>;
}

export function Home() {
  return (
    // expect-next-line: systemic/enforce-skeleton
    <Suspense fallback={null}>
      <Feed />
    </Suspense>
  );
}
