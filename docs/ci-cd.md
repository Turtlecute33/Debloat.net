# CI/CD overview

## GitOps

CI/CD is automated using Git events and GitHub Actions. The
[`deploy.pages.yaml`](./../.github/workflows/deploy.pages.yaml) workflow builds
the web application and deploys it to GitHub Pages.

Everything that's merged in the master goes directly to production, once its unit and
integration tests pass.

## Workflows

| Workflow | Runs | Checks |
| --- | --- | --- |
| [`ci`](./../.github/workflows/ci.yaml) | Every branch push and pull request, Ubuntu only | Linting, unit and integration tests, production build, E2E tests |
| [`deploy.pages`](./../.github/workflows/deploy.pages.yaml) | Every push to `master` | Tests again, then builds, prerenders, and publishes the site |
| [`checks.security.sast`](./../.github/workflows/checks.security.sast.yaml) | Every branch push and pull request, weekly | CodeQL static analysis |
| [`checks.security.dependencies`](./../.github/workflows/checks.security.dependencies.yaml) | When `package.json` or the lockfile changes, weekly | `npm audit`: any advisory in production dependencies, high and critical ones in build tools |
| [`checks.external-urls`](./../.github/workflows/checks.external-urls.yaml) | Weekly, on demand | Links in the script documentation and Markdown files. Fails only for pages that are gone |
| [`checks.cross-platform`](./../.github/workflows/checks.cross-platform.yaml) | Weekly, on demand, when Docker files change | Tests and builds on macOS and Windows, the Docker image. A change of the Docker files checks only the image |
| [`checks.scripts`](./../.github/workflows/checks.scripts.yaml) | When the tooling scripts change, on demand | Developer tooling scripts on every OS (9 jobs). A push skips the 3 macOS jobs |
| [`checks.windows-scripts`](./../.github/workflows/checks.windows-scripts.yaml) | On demand | Every Windows script and both presets, applied and reverted on Windows 11 and Windows Server 2025 (about an hour) |
| [`checks.unix-scripts`](./../.github/workflows/checks.unix-scripts.yaml) | On demand | Every macOS and Linux script, applied and reverted on macOS, Ubuntu and four other distributions, and both presets on macOS and Ubuntu |
| [`maintenance.rerun-unstarted-jobs`](./../.github/workflows/maintenance.rerun-unstarted-jobs.yaml) | After `checks.cross-platform` and `checks.scripts` | Nothing. Starts a job again when GitHub had no machine for it |

What runs on every push is kept fast and deterministic: one OS, and no check that depends on
third-party websites. Link checks and cross-platform runs are weekly, where a site that is down or
rate-limits GitHub's runners cannot fail an unrelated commit. Run any of them on demand from the
repository's *Actions* tab.

Two weekly checks can still turn red without a commit, because reporting that is their purpose:

- `checks.external-urls` found a page that no longer exists. Replace the link, for example with a
  copy from the [Wayback Machine](https://web.archive.org). Sites that refuse the check or are down
  at that moment do not fail it. The summary of the run lists them.
- `checks.security.dependencies` found a new advisory. Run `npm audit fix` and commit the lockfile. If
  that does not fix it, update the dependency by hand, or force a newer version of the affected package
  with `overrides` in [`package.json`](./../package.json). It also fails when npm's audit service does not
  answer after three attempts. The log then says that nothing was checked. Run it again later.

A job that ends with "The job was not acquired by Runner" did not run: GitHub had no machine for it.
`maintenance.rerun-unstarted-jobs` starts it again, up to three times. This happens often with macOS,
so no push depends on a macOS machine. The weekly run covers tests and builds on macOS. After a push that
changes the tooling scripts, start `checks.scripts` by hand to test them on macOS. Pull requests that change
them are tested on macOS too.

GitHub turns off the weekly runs of a public repository after 60 days without a commit. Turn them on
again in the *Actions* tab.

Pushing a release tag starts nothing: the tag points at a commit its branch push already checked.
Every push trigger is limited to branches for this reason, because GitHub ignores `paths` filters
on tag pushes and would otherwise run the path-filtered checks on every release.

[`dependabot.yml`](./../.github/dependabot.yml) opens monthly pull requests for new versions of
actions, and for minor and patch versions of npm packages. The deploy workflow pins its actions to
commit SHAs, which Dependabot keeps current.

The Node.js version is set in [`setup-node`](./../.github/actions/setup-node/action.yml). Node 26 gets
updates until April 2029. To move to a newer one, also change the [`Dockerfile`](./../Dockerfile) and
`@types/node` in [`package.json`](./../package.json).

[![CI/CD using GitHub Actions](./../img/architecture/gitops.png)](../.github/workflows/)

## Pipeline files

debloat.net uses [GitHub Actions](https://github.com/features/actions) to define and run pipelines as code.

GitHub workflows i.e. pipelines exist in [`/.github/workflows/`](./../.github/workflows/) folder without any subfolders due to GitHub actions requirements [1] .

Local GitHub actions are defined in [`/.github/actions/`](./../.github/actions/) and used to reuse same workflow steps.

## Naming conventions

Sub-folders do not work for GitHub workflows [1], so file names carry a type prefix instead:
**`<type>.<name>.yaml`**, usually with the same text, minus `.yaml`, as the workflow's `name`.

- `checks`: controls such as vulnerability scans, link checks, or cross-platform runs.
- `deploy`: publishing the site.
- `maintenance`: workflows that look after other workflows.

[`ci.yaml`](./../.github/workflows/ci.yaml) is the one exception: it is the pipeline that runs on
every push.

[1]: https://web.archive.org/web/20250126141528/https://docs.github.com/en/actions/writing-workflows/workflow-syntax-for-github-actions#about-yaml-syntax-for-workflows "Workflow syntax for GitHub Actions - GitHub Docs | docs.github.com"
