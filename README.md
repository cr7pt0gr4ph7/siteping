# Build results of Siteping

The packages of the branch [`dev`](https://github.com/cr7pt0gr4ph7/siteping/tree/dev), built and packed as they would be published to npm. Nothing here is written by hand; change `dev` and build again.

Built from commit [`ebeb8b9d3fafff4e67054381af727445c85119b5`](https://github.com/cr7pt0gr4ph7/siteping/commit/ebeb8b9d3fafff4e67054381af727445c85119b5).

## Use a package

```sh
pnpm add "github:cr7pt0gr4ph7/siteping#<commit of this branch>&path:/packages/widget"
```

Name a commit rather than the branch, so that an install always gives the same files. The version numbers are those of `dev`, so they can be the same as on npm although the content differs. Packages that depend on each other name the versions on npm.

## Update

On `dev`: `bun install --frozen-lockfile`, `bun run build --filter='./packages/*'`, then `bun pm pack` in each package that isn't private. Replace `packages/` here with the unpacked archives, name the new commit above, and add a commit. Never rewrite this branch: programs refer to its commits.
