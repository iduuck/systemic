import rule from "../src/rules/enforce-skeleton.ts";
import { ruleTester } from "./rule-tester.ts";

const tanstack = `const { data, isLoading } = useQuery({ queryKey: ["user"], queryFn });\n`;
const convex = `const tasks = useQuery(api.tasks.list);\n`;

ruleTester.run("enforce-skeleton", rule, {
  valid: [
    // Skeletons and loading indicators.
    tanstack + `<p>{isLoading ? <Skeleton className="h-4 w-24" /> : data.name}</p>`,
    tanstack + `<>{isLoading && <Spinner />}</>`,
    convex + `function Tasks() { if (tasks === undefined) return <TasksSkeleton />; return <List items={tasks} />; }`,
    // Not about loading: optional content, empty states, errors, local state.
    `function Bio({ user }) { return user.bio ? <p>{user.bio}</p> : null; }`,
    tanstack + `<>{data?.length === 0 && <EmptyState />}</>`,
    `const { error } = useQuery(options);\n<>{error && <ErrorMessage error={error} />}</>`,
    `const services = useQuery(options);\n<>{services.isError ? <p>error</p> : null}</>`,
    `const services = useQuery(options);\n<>{services.isError && <ErrorMessage />}</>`,
    `const query = useQuery(options);\n<>{query.isLoadingError || query.isRefetchError ? <Retry /> : null}</>`,
    `const query = useQuery(options);\n<>{query.failureReason ? <Retry /> : null}</>`,
    `const { status } = useQuery(options);\n<>{status === "error" ? <ErrorMessage /> : null}</>`,
    `const query = useQuery(options);\n<>{query.status === "error" && <ErrorMessage />}</>`,
    `const [open, setOpen] = useState(false);\n<>{open && <Details />}</>`,
    `function Profile({ user }) { if (!user) return null; return <p>{user.name}</p>; }`,
    // Suspense hooks always have data; overlays don't shift layout.
    `const { data } = useSuspenseQuery(options);\n<>{data && <List items={data} />}</>`,
    tanstack + `<>{data && <Dialog open />}</>`,
    // Not a component.
    convex + `function load() { if (!tasks) return null; return tasks.length; }`,
    `<Suspense fallback={<FeedSkeleton />}><Feed /></Suspense>`,
  ],
  invalid: [
    { code: tanstack + `<p>{data && <span>{data.name}</span>}</p>`, errors: [{ messageId: "empty", data: { condition: "data" } }] },
    { code: tanstack + `<p>{isLoading ? null : <span>{data.name}</span>}</p>`, errors: [{ messageId: "empty", data: { condition: "isLoading" } }] },
    { code: tanstack + `<p>{!isLoading && <span>{data.name}</span>}</p>`, errors: [{ messageId: "empty" }] },
    { code: tanstack + `<p>{data ? <span>{data.name}</span> : undefined}</p>`, errors: [{ messageId: "empty" }] },
    { code: tanstack + `<p>{data?.user && <Avatar user={data.user} />}</p>`, errors: [{ messageId: "empty", data: { condition: "data?.user" } }] },
    { code: tanstack + `<p>{data && isAdmin && <AdminBadge />}</p>`, errors: [{ messageId: "empty", data: { condition: "data && isAdmin" } }] },
    // Renamed data, query objects, status, Convex, SWR, tRPC.
    { code: `const { data: user } = useSWR("/api/user", fetcher);\n<>{user && <Name user={user} />}</>`, errors: 1 },
    { code: `const query = useQuery(options);\n<>{query.data && <List items={query.data} />}</>`, errors: 1 },
    { code: `const query = useQuery(options);\n<>{query.isPending ? null : <List items={query.data} />}</>`, errors: 1 },
    { code: `const { status, data } = useQuery(options);\n<>{status === "pending" ? null : <List items={data} />}</>`, errors: 1 },
    { code: `const query = useQuery(options);\n<>{query.isSuccess ? <List items={query.data} /> : null}</>`, errors: 1 },
    { code: `const query = useQuery(options);\n<>{query.status === "success" && <List items={query.data} />}</>`, errors: 1 },
    { code: `const posts = api.post.all.useQuery();\n<>{posts.data && <Posts posts={posts.data} />}</>`, errors: 1 },
    { code: convex + `<>{tasks !== undefined && <List items={tasks} />}</>`, errors: [{ messageId: "empty", data: { condition: "tasks !== undefined" } }] },
    { code: `const project = useProject(id);\n<>{project && <Header project={project} />}</>`, options: [{ hooks: ["useProject"] }], errors: 1 },
    // Early returns in components.
    {
      code: convex + `function Tasks() { if (tasks === undefined) return null; return <List items={tasks} />; }`,
      errors: [{ messageId: "earlyReturn", data: { condition: "tasks === undefined" } }],
    },
    { code: tanstack + `const Card = () => { if (isLoading || !data) { return; } return <div>{data.name}</div>; };`, errors: [{ messageId: "earlyReturn" }] },
    // Suspense.
    { code: `<Suspense><Feed /></Suspense>`, errors: [{ messageId: "suspense", data: { reason: "without a fallback" } }] },
    { code: `<React.Suspense fallback={null}><Feed /></React.Suspense>`, errors: [{ messageId: "suspense", data: { reason: "with `fallback={null}`" } }] },
  ],
});
