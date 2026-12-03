import { useQuery } from "@tanstack/react-query";
import { Suspense } from "react";

declare function fetchUser(): Promise<{ name: string; plan: string; bio?: string }>;
declare function Feed(): React.ReactNode;
declare function Skeleton(props: { className?: string }): React.ReactNode;

/** The skeleton holds the line's size while loading. */
export function AccountName() {
  const { data } = useQuery({ queryKey: ["user"], queryFn: fetchUser });
  return <p className="text-sm">{data ? <span>{data.name}</span> : <Skeleton className="h-4 w-24" />}</p>;
}

/** Optional content after loading is fine: the skeleton is decided above. */
export function Bio({ user }: { user: { bio?: string } }) {
  return user.bio ? <p>{user.bio}</p> : null;
}

export function Home() {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Feed />
    </Suspense>
  );
}
