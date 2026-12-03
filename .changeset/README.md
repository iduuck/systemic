# Changesets

Every PR that changes what users get from the npm package (rules, presets, options, fixes) adds a changeset:

```sh
pnpm changeset
```

Pick the bump (`patch` for fixes, `minor` for new rules or options, `major` for breaking changes) and write one line for the changelog. Docs-site, CI and test-only PRs don't need one.

See the "Releasing" section in the root README for what happens after the merge.
