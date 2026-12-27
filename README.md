# Build results of Siteping

The packages of the branch [`dev`](https://github.com/cr7pt0gr4ph7/siteping/tree/dev), built and packed as they would be published to npm. Nothing here is written by hand; change `dev` and build again.

Built from commit [`af83cff67a93ac878140b748c8fd670a198ad679`](https://github.com/cr7pt0gr4ph7/siteping/commit/af83cff67a93ac878140b748c8fd670a198ad679).

## Use a package

```sh
pnpm add "github:cr7pt0gr4ph7/siteping#<commit of this branch>&path:/packages/widget"
```

Name a commit rather than the branch, so that an install always gives the same files. The version numbers are those of `dev`, so they can be the same as on npm although the content differs. Packages that depend on each other name the versions on npm.

## Update

On `dev`: `bun install --frozen-lockfile`, `bun run build --filter='./packages/*'`, then `bun pm pack` in each package that isn't private. Replace `packages/` here with the unpacked archives, name the new commit above, and add a commit. Never rewrite this branch: programs refer to its commits.
