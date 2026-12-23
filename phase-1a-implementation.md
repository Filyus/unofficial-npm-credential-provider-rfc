# Phase 1a implementation

The [`tokenHelper` prototype](phase-1a-token-helper.md) lets npm ask a user-configured program for a registry credential. **Review the fetch callback first.** npm/cli decides which helper to run and checks the route before it starts. The library asks for a header. An active helper takes precedence over a stored token at the same key. Without a helper, npm keeps its usual credential selection. Redirects, the HTTP cache index and error responses are unchanged.

## Submissions

PR 1 has no dependencies and is ready for review. PR 2 stays in draft until PR 1 ships as npm-registry-fetch 20.1.0. The CLI requires `^20.1.0`. PR 3 is written. Open it after PR 2 merges and ships. The series ends when PR 3 merges.

| # | Repository | Patch commit |
|---|---|---|
| 1 | npm-registry-fetch | Commit `2dc6788` on `6b4159a`, 125 lib lines |
| 2 | npm/cli | Commit `3fa93c4` on `ae98c62`, 1177 lib lines |
| 3 | npm/cli | Commit `9c9563c` on `3fa93c4`, 118 lib lines |

[1. Callback and cancellation](#1-npm-registry-fetch-optsgetauthorization) · [2. Config, runner and commands](#2-npmcli-the-token-helper) · [3. Profile, 401 and diagnostics](#3-npmcli-the-profile-guard-the-401-hint-and-the-runners-diagnostics)

Apply [the fetch patch](poc/patches/npm-registry-fetch.patch) (one commit) and [the CLI patch](poc/patches/npm-cli.patch) (both CLI commits) with `git am` in their respective trees. [Prepare the checkouts](docs/checks/phase-1a.md#reproducing-the-checks) first. The CLI needs its dependencies installed **before** patching.

From the directory containing `rfc` and both prepared, patched trees, check the [rule-to-test map](#rule-by-rule) and run npm against a local registry.

```sh
node rfc/poc/claims/check.js npm-cli npm-registry-fetch
node rfc/poc/npm-e2e/run.js npm-cli npm-registry-fetch
```

[PR drafts](docs/phase-1a-prs.md) · [Coverage](#how-it-is-checked) · [Limits](#limits) · [Review history](#audit-history) · [Sources](sources.md)

### 1. npm-registry-fetch: `opts.getAuthorization`

In `lib/auth.js` the callback gets `{ regKey, uri }` for each matching key, longest first. It can return a header value or decline. A caller with a token for one key can pass this option.

```js
const options = {
  getAuthorization: async ({ regKey, uri }) =>
    regKey === key ? 'Bearer ' + token : undefined,
}
```

`regFetch()` watches the request body and `opts.signal` while it waits. The library never runs a program. See the [callback contract](phase-1a-token-helper.md#implementation), [key order](phase-1a-token-helper.md#which-requests-get-the-credential) and [fetch tests](#which-requests-get-the-credential).

#### Pull request text

[PR 1 draft · Fetch callback](docs/phase-1a-prs.md#1-fetch-callback)

### 2. npm/cli: the token helper

`@npmcli/config` decides which files can set `//<registry>/:tokenHelper`. `lib/npm.js` builds the callback from that trusted map. `lib/utils/token-helper.js` checks each request and starts the program via `@npmcli/promise-spawn`.

For a local trial, use a disposable user npmrc with `//localhost:<port>/:tokenHelper=<absolute path of a script that prints a test token>` and run `npm whoami --registry http://localhost:<port>/` with the patched library under npm.

Review [trust](phase-1a-token-helper.md#trust), [file selection](phase-1a-token-helper.md#where-it-may-be-set), [execution](phase-1a-token-helper.md#how-the-helper-runs), [output](phase-1a-token-helper.md#output-and-failures), [routes](phase-1a-token-helper.md#which-requests-get-the-credential) and [commands](phase-1a-token-helper.md#precedence-and-commands).

#### Pull request text

[PR 2 draft · CLI integration](docs/phase-1a-prs.md#2-cli-integration)

### 3. npm/cli: the `profile` guard, the 401 hint and the runner's diagnostics

With the second CLI commit applied and an active registry helper, `npm profile enable-2fa` fails with `ETOKENHELPER` before the first request. The follow-up also explains [startup errors](phase-1a-token-helper.md#output-and-failures) and [401 responses](phase-1a-token-helper.md#precedence-and-commands). See the [command tests](#precedence-and-commands).

#### Pull request text

[PR 3 draft · Profile and diagnostics](docs/phase-1a-prs.md#3-profile-and-diagnostics)

## How it is checked

<a name="coverage"></a>
<a name="the-checks"></a>
<a name="reproducing-the-checks"></a>

[Build both trees and run the tests](docs/checks/phase-1a.md#reproducing-the-checks). For PR 1 alone, use the fetch setup and run `npm test --ignore-scripts` and `npm run eslint --ignore-scripts` in that tree. tap requires 100% coverage there. The [verification guide](docs/checks/phase-1a.md#coverage) explains which CLI jobs enforce coverage, the platform matrix and the checks retired at the phase split. [Reproduce the patch sizes](docs/checks/phase-1a.md#patch-sizes).

## Rule by rule

Suppose a user sets `//registry.example/team/:tokenHelper=/opt/bin/team-token` in `~/.npmrc`. A request for `https://registry.example/team/pkg` illustrates how the two patches work together. The [submission](#submissions) numbers identify the PRs behind each rule. Each rule links to its full text and tests in [Evidence](#evidence).

[Config](#where-tokenhelper-may-come-from) · [Requests](#which-requests-get-the-credential) · [Runner](#running-the-helper) · [Commands](#precedence-and-commands) · [CLI suites](#the-rest-of-npm) · [Python model](#phase-1a-rules-in-the-python-model)

### Where `tokenHelper` may come from

Only trusted user and global files can name `/opt/bin/team-token`. A repository can request a package from this registry. Its own `.npmrc` cannot supply a helper, even indirectly by choosing another config file.

| Config sources | Submission |
|---|---|
| [Trusted files](#trusted-files) | 2 |
| [publishConfig entries](#publishconfig-entries) | 2 |
| [pnpm key forms](#pnpm-key-forms) | 2 |
| [Callback creation](#callback-creation) | 2 |
| [Home variables](#home-variables) | 2 |
| [Invalid sibling entries](#invalid-sibling-entries) | 2 |
| [Fixed registry keys](#fixed-registry-keys) | 2 |

| File selection | Submission |
|---|---|
| [Selector expansion](#selector-expansion) | 2 |
| [Project selectors](#project-selectors) | 2 |
| [CLI and environment paths](#cli-and-environment-paths) | 2 |
| [Repository markers](#repository-markers) | 2 |
| [Default config paths](#default-config-paths) | 2 |
| [Alternate user file paths](#alternate-user-file-paths) | 2 |
| [Unresolved files and pipes](#unresolved-files-and-pipes) | 2 |
| [Indirect global config](#indirect-global-config) | 2 |
| [Unix DESTDIR](#unix-destdir) | 2 |
| [Home directory boundary](#home-directory-boundary) | 2 |
| [Dotfiles repositories](#dotfiles-repositories) | 2 |

| Child processes | Submission |
|---|---|
| [Export precedence](#export-precedence) | 2 |
| [User-selected global paths](#user-selected-global-paths) | 2 |
| [Inherited file refusals](#inherited-file-refusals) | 2 |
| [Scripts outside the project](#scripts-outside-the-project) | 2 |
| [Global helper inheritance](#global-helper-inheritance) | 2 |

### Which requests get the credential

The library tries the longest URL key first. If the search reaches `/team/` and the helper is eligible, npm checks the route before using even a cached helper result. A project `cafile` blocks this HTTPS request. A project proxy alone would block only an HTTP request. A refusal stops the request before the helper runs.

| Authorization callback | Submission |
|---|---|
| [Key order and mTLS](#key-order-and-mtls) | 1 |
| [Request bodies and errors](#request-bodies-and-errors) | 1 |
| [Redirect and tarball parity](#redirect-and-tarball-parity) | 1 |
| [Missing callback support](#missing-callback-support) | 1, 2 |
| [Offline requests](#offline-requests) | 1 |
| [Aborted requests](#aborted-requests) | 1 |

| Request routes | Submission |
|---|---|
| [Loopback HTTP](#loopback-http) | 2 |
| [Project TLS and proxy settings](#project-tls-and-proxy-settings) | 2 |
| [Inherited route keys](#inherited-route-keys) | 2 |
| [Untrusted route files](#untrusted-route-files) | 2 |
| [Manifest routes](#manifest-routes) | 2 |
| [Workspace reset](#workspace-reset) | 2 |
| [Preflight order](#preflight-order) | 2 |

### Running the helper

On the first eligible request, npm runs `/opt/bin/team-token` with no arguments and closed stdin. If it prints `sample-token`, npm sends `Authorization: Bearer sample-token`. The process caches success or failure for this key and path. A helper failure stops the request with `ETOKENHELPER`.

| Paths and working directory | Submission |
|---|---|
| [Absolute paths and arguments](#absolute-paths-and-arguments) | 2, 3 |
| [Percent signs in batch paths](#percent-signs-in-batch-paths) | 2 |
| [Windows command quoting](#windows-command-quoting) | 2 |
| [Windows file names](#windows-file-names) | 2 |
| [UNC working directory](#unc-working-directory) | 2 |
| [Working directory and stdin](#working-directory-and-stdin) | 2 |

| Process controls | Submission |
|---|---|
| [Helper environment](#helper-environment) | 2 |
| [Script PATH entries](#script-path-entries) | 2, 3 |
| [Recursion guard](#recursion-guard) | 2 |
| [Lazy execution](#lazy-execution) | 2 |
| [Stream counters and cache key](#stream-counters-and-cache-key) | 2 |
| [Deadline and cleanup](#deadline-and-cleanup) | 2 |
| [Output overflow](#output-overflow) | 2 |
| [Open pipes after exit](#open-pipes-after-exit) | 2 |

| Output and diagnostics | Submission |
|---|---|
| [Runner and model agreement](#runner-and-model-agreement) | 2 |
| [Hidden helper values](#hidden-helper-values) | 2 |
| [Header conversion](#header-conversion) | 2 |
| [Invalid headers](#invalid-headers) | 2 |
| [Missing interpreters and tools](#missing-interpreters-and-tools) | 3 |
| [Stderr masking](#stderr-masking) | 2 |
| [Failure status and fallback](#failure-status-and-fallback) | 2 |

### Precedence and commands

At `/team/` the helper wins over a stored token. A credential supplied for this run at that key disables the helper and leaves ordinary credential selection in place. A stored token at a longer matching key ends the search earlier. With the helper active, `npm whoami` can use it, `npm login` refuses to save a token it would shadow and `npm logout` explains how the credential is managed.

| Credential selection | Submission |
|---|---|
| [Stored credentials](#stored-credentials) | 1, 2 |
| [Explicit credentials](#explicit-credentials) | 2 |
| [Trusted publishing](#trusted-publishing) | 2 |
| [Weekly update check](#weekly-update-check) | 2 |

| Commands and account requests | Submission |
|---|---|
| [Ancestor keys](#ancestor-keys) | 2, 3 |
| [Publish and identity](#publish-and-identity) | 2 |
| [Logout](#logout) | 2 |
| [Login](#login) | 2 |
| [Unauthorized responses](#unauthorized-responses) | 3 |
| [Enabling two-factor authentication](#enabling-two-factor-authentication) | 3 |
| [Account endpoints](#account-endpoints) | 2, 3 |

### The rest of npm

| CLI regression checks | Submission |
|---|---|
| [Root and workspace suites](#root-and-workspace-suites) | 1, 2, 3 |

### Phase 1a rules in the Python model

[The fuzzer](tests/fuzz_helper.py) compares output, path acceptance and request decisions with the runner, and checks stderr for the exact token. On Windows the path comparison excludes whitespace. Config is a stub. The model takes directory markers as data, so npm's [config tests](#where-tokenhelper-may-come-from) cover the filesystem walk.

| Python checks | Submission |
|---|---|
| [Model output handling](#model-output-handling) | 2 |
| [Model path validation](#model-path-validation) | 2 |
| [Model route decisions](#model-route-decisions) | 2 |
| [Model credential precedence](#model-credential-precedence) | 2 |
| [Model location rules](#model-location-rules) | 2 |

## Limits

Phase 1a checks a helper request **before** sending it. A same-host redirect can still downgrade to HTTP, and a registry that varies on `Authorization` can leave the credential in the cache index. A program running as the user can invoke the helper directly. Stderr masking covers the exact token and the part after its scheme. Encoded copies can remain visible.

The [verification guide](docs/checks/phase-1a.md#limits) explains each boundary and what would justify changing it. See [config files](docs/checks/phase-1a.md#config-files-and-paths), [child processes](docs/checks/phase-1a.md#child-processes-and-inheritance), [execution](docs/checks/phase-1a.md#helper-execution), [request routing](docs/checks/phase-1a.md#request-routing), [redirects and storage](docs/checks/phase-1a.md#redirects-and-storage) or [diagnostics](docs/checks/phase-1a.md#diagnostics).

### Retired mechanisms

The [eight retired mechanisms](poc/retired/README.md#the-eight) each have a restoration patch and tests. See [why patches changed](docs/audits/phase-1a.md#retired-mechanisms) and [how to restore one](poc/retired/README.md#restoring-one).

## Audit history

<a name="the-third-round"></a>
<a name="the-fourth-round"></a>
<a name="pass-1"></a>
<a name="pass-2"></a>
<a name="pass-3"></a>
<a name="pass-4"></a>
<a name="pass-5"></a>
<a name="pass-6"></a>
<a name="pass-7"></a>
<a name="pass-8"></a>
<a name="pass-9"></a>
<a name="corrections-after-pass-9"></a>
<a name="pass-10"></a>
<a name="pass-11"></a>
<a name="pass-12"></a>
<a name="pass-13"></a>
<a name="pass-14"></a>
<a name="fuzz-notes"></a>

[Phase 1a review history](docs/audits/phase-1a.md#audit-history) records the rounds, their inputs and limits. [Pass 14](docs/audits/phase-1a.md#pass-14) reported two LOW documentation findings and no HIGH or MED in its sample. Phase 1a remains open.

The earlier prototype applied transport checks to every credential and identified files by device and inode. The `token-helper-hardened` branches of npm-registry-fetch and npm/cli and `phase-1-hardened` in this repository preserve that work for [Phase 1b](phase-1b-credential-hardening.md) and its [implementation plan](phase-1b-implementation.md).

### Regression checks cited in the review record

These are names of tests and checks cited as evidence. Read the prefix to find the test suite, then search for the text after it. For example, `cli` points to an npm unit test and `e2e` to a scenario or check against a local test registry. [Find the test locations and run an example](docs/checks/phase-1a.md#finding-and-running-a-cited-test).

- `config: a nested npm in another project trusts what its parent distrusted only with no marker`
- `cli: the check does not ask a token helper`
- `config: the default global prefix a parent npm passed on is not a choice`
- `e2e: rel-globalconfig-in-repo` and `e2e: rel-prefix-in-repo`

## Evidence

[The claims check](poc/claims/check.js) looks up each `kind: text` reference in the corresponding source. It can catch a renamed or missing test. A text match alone cannot tell you whether a test passes or asserts the stated rule.

[Find and run a cited test](docs/checks/phase-1a.md#finding-and-running-a-cited-test). `fetch` names a test in npm-registry-fetch's `test/auth.js`. `config` and `cli` refer to `workspaces/config/test/` and `test/lib/` in npm/cli. `e2e` refers to a [local registry scenario](poc/npm-e2e/run.js) and `probe` to a [platform check](poc/platform-probes/run.js), excluding `info` lines. `py` names a [Python module or test](tests) (`module.test_name` or `module.Class.test_name`). `spec` names a [policy key](spec/policy-v1.json).

[Config sources](#config-sources) · [File selection](#file-selection) · [Child processes](#child-processes) · [Authorization callback](#authorization-callback) · [Request routes](#request-routes) · [Paths and working directory](#paths-and-working-directory) · [Process controls](#process-controls) · [Output and diagnostics](#output-and-diagnostics) · [Credential selection](#credential-selection) · [Commands and account requests](#commands-and-account-requests) · [CLI regression checks](#cli-regression-checks) · [Python checks](#python-checks)

### Config sources

#### Trusted files

**PR 2.** Honoured from user and global config only; ignored with a warning in project config, env and cli.

- `config: tokenHelper is honored only from user and global config`
- `e2e: project-config`

#### publishConfig entries

**PR 2.** `publishConfig` cannot supply a helper.

- `cli: publishConfig cannot supply a tokenHelper`
- `e2e: publishConfig-helper`

#### pnpm key forms

**PR 2.** pnpm's unscoped, slash-less and per-package-scope forms are warned about and not fatal, each with the line to write.

- `config: pnpm-only tokenHelper forms get a pointer to the registry form and are not fatal`
- `config: the unscoped form names the key for the registry the same file sets`
- `config: the slashless key, as pnpm documents it, names the key to write`

#### Callback creation

**PR 2.** What `getAuthorization` is made from is the trusted map only; a `//<registry>/:tokenHelper` key among the options is not a helper.

- `config: as tokenHelpers, never as a config key`
- `cli: flatOptions.getAuthorization runs the token helper of user config`
- `cli: flatOptions has no getAuthorization without a token helper`

#### Home variables

**PR 2.** A trusted `tokenHelper` value expands only `${HOME}` and `${USERPROFILE}` (case-insensitive on Windows); active `${INIT_CWD}`, `${PWD}`, `npm_config_*` and custom references are refused, while an escaped reference stays literal under npm's config syntax.

- `config: a tokenHelper value may reference only user home variables`
- `e2e: a trusted tokenHelper value using INIT_CWD cannot select a helper from the parent repository, and sends no credential`

#### Invalid sibling entries

**PR 2.** A rejected helper entry cannot leave another registry's helper without its project route protection, regardless of entry order; invalid entries do not disable valid sibling helpers or their precedence over stored credentials.

- `config: an unsafe helper entry preserves other registries and their route protection`

#### Fixed registry keys

**PR 2.** Helper registry keys contain no active environment references, including in their host, path or suffix; escaped references remain literal.

- `config: tokenHelper registry keys cannot expand environment variables`

### File selection

#### Selector expansion

**PR 2.** Selector trust comparisons follow the last raw key after exactly one expansion. An escaped project key that activates later in an environment layer remains subject to location validation; a user selector key or path consuming a defined environment value, or resolved relative to the current directory, applies the helper location rule unless the exact inherited helper file was already accepted. `${HOME}`, `${USERPROFILE}` and home-relative `~/` paths retain user ownership.

- `config: expanded environment selector aliases are checked at their effective last value`
- `config: environment-materialized user selectors apply the helper location rule`
- `config: environment-materialized user selector values apply the helper location rule`
- `config: last expanded user selector aliases preserve an inherited global helper`
- `config: a relative globalconfig= or prefix= in a trusted user file applies the helper location rule`

#### Project selectors

**PR 2.** The user file is not trusted when project config sets `userconfig`, and the global file when it sets `globalconfig` or `prefix`, however the key is spelled after `${VAR}` expansion; each key distrusts only the file whose path it chooses, so a project `prefix=` leaves the user file and the settings in it, its `cafile` among them, the user's own; the same settings from the command line or the environment are the user's own, subject to the [location rule](#cli-and-environment-paths).

- `config: a user or global file that project config chose cannot configure a tokenHelper`
- `config: userconfig spelled through an expansion`
- `config: a project prefix does not make the user`
- `config: the same settings from the command line are the user`
- `e2e: project-redirects-userconfig`
- `e2e: child-project-globalconfig`
- `e2e: project-prefix-leaves-the-user-file`

#### CLI and environment paths

**PR 2.** A user or global file whose path the command line or the environment chose is not trusted when a directory from the real path of the file up holds a `package.json` or a `.git`: `--userconfig` or `NPM_CONFIG_USERCONFIG` into the checkout, `npm ci --prefix sub`, `npm --prefix client ci` from the root with a userconfig there, `NPM_CONFIG_PREFIX` or `PREFIX` into it, a link from outside. The warning names the directory and the mark.

- `config: a user or global file that the command line or the environment put inside the project is not trusted`
- `config: --userconfig into the checkout`
- `config: NPM_CONFIG_USERCONFIG into the checkout, as a CI job writes it`
- `config: npm ci --prefix sub: the global file is sub/etc/npmrc`
- `config: NPM_CONFIG_PREFIX into the checkout`
- `config: PREFIX into the checkout`
- `config: --globalconfig into the checkout`
- `config: npm --prefix client ci from the repository root, with a userconfig at the root`
- `config: a workspace of a monorepo: the root of the repository counts`
- `config: a link from outside the project to a file inside it`
- `e2e: prefix-sub-global-file`
- `e2e: env-userconfig-into-the-checkout`
- `e2e: env-prefix-into-the-checkout`
- `e2e: prefix-client-env-userconfig-at-root`
- `e2e: userconfig-flag-into-the-checkout`

#### Repository markers

**PR 2.** The mark is a `package.json` or a `.git` (a directory, or the file of a worktree or a submodule), found from the file and not from the current directory, `--prefix`, `--global` or `location`: a repository root with a `.git` and no `package.json`, a nested package no `workspaces` field names, `npm -g --prefix` into a repository from anywhere, and `location=global` in the project are all refused. `node_modules` is not a mark. Each refusal in the end-to-end run is set beside the same layout without its mark, whose helper runs.

- `config: a repository root with .git and no package.json`
- `config: a .git that is a file: a worktree or a submodule`
- `config: a nested package that no workspaces field names`
- `config: a global --prefix into the repository, from anywhere`
- `config: location=global in the project changes nothing`
- `config: npm -g --prefix with node_modules only`
- `e2e: located-git-root`
- `e2e: located-git-file`
- `e2e: located-location-global`
- `py: test_token_helper.ContainingProjectTests.test_a_git_root_with_no_package_json_counts_from_below`
- `py: test_token_helper.ContainingProjectTests.test_node_modules_is_no_mark`

#### Default config paths

**PR 2.** A prefix, a `globalconfig` or a `userconfig` that is the default path is not a choice, whether it came from a parent npm, which exports all three to every npm it starts, or was typed on the command line: nvm and Homebrew keep node inside a git checkout, and a link at `~/.npmrc` into a dotfiles repository is the remedy the refusal names. The default is what npm's own files leave, the builtin npmrc included, where Homebrew writes the prefix; the strings are compared, not the real paths. Another path in a project is still refused.

- `config: the default global prefix a parent npm passed on is not a choice`
- `config: a prefix that the builtin npmrc sets is the default too`
- `config: the default user file a parent npm passed on is not a choice, even as a link`

#### Alternate user file paths

**PR 2.** The user file under another spelling (a `HOME` that is a link, the case of a drive letter) is the same file. It is still loaded as the project file, as npm always did, so that saving the project config writes it, and there it is the user's own: its helper is honoured, its `cafile` or `strict-ssl=false` is not the project's route, nothing is warned about, and a `prefix` in it does not distrust the global file. Under the same spelling it is loaded once.

- `config: the user file under another spelling is the project file too, as the user\'s own`
- `config: a prefix in the user file does not distrust the global file because the file is the project\'s too`
- `config: the user file under the same spelling is not loaded again as the project file`
- `config: saving the project config where it is the user file under another spelling writes that file`

#### Unresolved files and pipes

**PR 2.** A chosen file that is there and is no regular file, or has no real path (a pipe: `NPM_CONFIG_USERCONFIG=<(cat .npmrc)`, `--userconfig /dev/stdin`, which macOS resolves to itself; a device; a path npm cannot resolve), is refused, not trusted, because npm cannot tell where it comes from; a file that is not there has no key to refuse, and a copy of the repository's file at a path outside any project stays the boundary R5.

- `config: a chosen file that is there and has no real path is refused`
- `config: a path that is not a file is no file to place, and holds nothing to refuse`

#### Indirect global config

**PR 2.** A user file that was refused (the project chose it, or it lies in the checkout) names no global file: a `globalconfig=` or `prefix=` in it makes the global file untrusted too, and a child npm refuses that file as well.

- `config: a global file that a refused user file names cannot configure a tokenHelper`
- `config: a user file that the environment put inside the checkout`
- `config: a user file that is the user\'s own names its global file`
- `config: a child npm refuses it too`
- `e2e: user-file-names-global`
- `e2e: user-file-names-global-control`
- `e2e: user-file-names-global-env`

#### Unix DESTDIR

**PR 2.** `DESTDIR`, which moves the default global prefix on Unix, is a choice of the global file like `PREFIX`: the file is refused when it lies in a project.

- `config: DESTDIR into the checkout moves the global file there`
- `e2e: destdir-into-the-checkout`
- `e2e: destdir-into-the-checkout-control`

#### Home directory boundary

**PR 2.** The walk ends unchecked at the real home directory, and goes to the filesystem root for a file that is not below home: `~/.npmrc.work` and `~/.config/npm/npmrc` are the user's even when home holds a `package.json` or a `.git`, a file outside home with no mark above it is the user's, a home that is a filesystem root or not there stops nothing, and a default path with `HOME` set to the checkout is the user's.

- `config: a file that no project holds is the user`
- `config: home is never looked at`
- `config: a home that is a root or is not there`
- `config: a default path and a home that is the checkout`
- `e2e: located-below-home`
- `e2e: located-outside-home`
- `e2e: located-home-with-package-json`
- `py: test_token_helper.ContainingProjectTests.test_home_is_never_looked_at`
- `py: test_token_helper.ContainingProjectTests.test_a_file_outside_home_is_walked_to_the_root`
- `py: test_token_helper.ContainingProjectTests.test_a_home_that_is_a_root_or_is_not_there_stops_nothing`

#### Dotfiles repositories

**PR 2.** A file chosen inside a git-managed dotfiles directory below home is refused (a false refusal the limits name), with the directory and the remedy.

- `config: a git-managed dotfiles directory below home`
- `e2e: located-dotfiles-git`
- `py: test_token_helper.ContainingProjectTests.test_a_git_directory_below_home_is_refused`

### Child processes

#### Export precedence

**PR 2.** Exact project export origins survive normalization, escaping and delayed type conversion without falsely refusing the parent's inactive route; actual export winners control child provenance and no-helper exports are unchanged.

- `config: inactive project aliases retain route provenance through child environments`
- `config: actual trusted export winner supersedes the legacy current-route marker`
- `config: pending raw environment names survive intermediate loads without a helper`
- `config: no-helper exports are unchanged and project metadata cannot forge inheritance`

#### User-selected global paths

**PR 2.** What the user's own, trusted file sets for `globalconfig` or `prefix` at an absolute or home-relative path, or a relative path outside any repository, is not a choice either, though a parent npm exports it and a child reads it back from the environment; a relative path resolving inside a repository, or the same value from a user file chosen inside a project or another prefix on the command line, still is one.

- `config: a prefix or global file of the user\'s own file is not a choice`
- `config: a relative globalconfig= or prefix= in a trusted user file applies the helper location rule`

#### Inherited file refusals

**PR 2.** A child npm applies the location rule itself, and its parent names the user and global files it did not trust and that hold a `tokenHelper` key in `npm_config_token_helper_untrusted`; the child distrusts them whatever path its environment gives. This covers a nested npm in another project (the install that prepares a git dependency), which has no project `.npmrc` that names the file and no mark above it: `userconfig=${HOME}/.npmrc` with a proxy, and a tree with no marks whose `.npmrc` chooses a file with a helper. Nothing is exported without a helper key. The [route list](#which-requests-get-the-credential) is separate; a child honours both.

- `config: a user or global file that project config chose cannot configure a tokenHelper`
- `config: a child npm keeps distrusting files its parent did not trust`
- `config: a nested npm in another project trusts what its parent distrusted only with no marker`
- `config: a child npm with both markers of its parent honours each`
- `config: a child npm is told which config files the parent did not trust for a token helper`
- `e2e: parent-runs-child`
- `e2e: child-project-globalconfig`
- `e2e: child-outside-the-project-file-in-the-repository`
- `e2e: the helper of a file the project chose is not run in a child that stays in the project, though the file is outside the repository`
- `e2e: git-dependency-user-file`
- `e2e: git-dependency-userconfig`
- `e2e: git-dependency-globalconfig`
- `e2e: git-dependency-prefix`

#### Scripts outside the project

**PR 2.** npm started by a repository's scripts (`npm run` in the repository or a workspace, `npm exec -c`) gets no helper from a file in the repository, and none from a file the project chose, whether it stays in the project or leaves it for another (the case that was a limit while the marker was retired).

- `e2e: the child npm reaches the registry`
- `e2e: the repository file supplies no credential to it`
- `e2e: a child that starts npm outside the project reaches the registry`
- `e2e: and gets no credential from the repository file: it lies in the repository, which the location rule sees from the file`
- `e2e: the child that starts npm outside the project reaches the registry`
- `e2e: and does not run the helper of a file outside the repository that the project chose: the parent refused it and said so in the environment`

#### Global helper inheritance

**PR 2.** A trusted global helper's actual file and trust survive relative user-file choices outside any repository through child and grandchild npm, including a version-managed prefix; relative user-file choices resolving inside a repository, absent or mismatched markers, explicit CLI choices and inherited refusals grant no trust. Without a global helper ordinary relative config selection is unchanged.

- `config: a relative globalconfig= in a trusted user file: a child npm uses the exported file`
- `config: a relative trusted-user prefix retains version-managed global helper trust`
- `config: a relative globalconfig without a global helper retains upstream file selection`
- `config: only a trusted global helper exports its selected config file`
- `e2e: rel-globalconfig-in-repo`
- `e2e: rel-prefix-in-repo`

[Back to the rule map](#rule-by-rule)

### Authorization callback

#### Key order and mTLS

**PR 1.** The seam is called with `{ regKey, uri }`, asks for the registry keys a stored credential would be looked up under, longest first, then the registry's for a URL on its host, and for no other host; it stops at a stored credential that sets `Authorization`, not at a certificate and key alone (mTLS).

- `fetch: is given an object with the key and the URL of the request`
- `fetch: an mTLS pair at a longer key does not shadow the function at a shorter one`
- `fetch: is asked for the keys a stored credential would match, longest first`
- `fetch: a tarball on the registry host is matched through the registry keys`
- `fetch: a tarball on another host is not matched through the registry`

#### Request bodies and errors

**PR 1.** The value is the header as returned; an error from the function rejects the request as it is; a body that fails while it runs rejects the request, and a stream is sent after it.

- `fetch: the value is the header, as is`
- `fetch: an error from the function rejects the request as it is`
- `fetch: a body that fails while the function runs rejects the request`
- `fetch: a body that is a stream is sent after the function is done`

#### Redirect and tarball parity

**PR 1.** After it is sent the credential travels as a stored `_authToken` does: a redirect to another host name and a tarball on another host or port treat the helper's token as they treat a stored one.

- `e2e: the request reached the other host`
- `e2e: it carries what a stored token would`

#### Missing callback support

**PR 1, 2.** With a helper configured, missing callback support causes `ETOKENHELPER`. The guard in `lib/npm.js` exempts `config`, `get`, `set`, `help`, `help-search` and `completion`. The CLI test exercises `whoami`, `config`, `c` and `get`. The dependency floor is `^20.1.0`.

- `cli: a token helper with an npm-registry-fetch that cannot ask for it fails loudly`
- `fetch: getAuth says it serves opts.getAuthorization`

#### Offline requests

**PR 1.** Not for `--offline`.

- `fetch: is not asked offline or with forceAuth`

#### Aborted requests

**PR 1.** Abort covers the authorization wait: pre-abort starts no callback, mid-wait abort rejects promptly, no late result sends a request or queries further keys, and signal and body-error listeners are removed on settlement. Already-running callback work is not canceled.

- `fetch: abort signals also cover the authorization wait`
- `fetch: the body error listener is removed after settling`

### Request routes

#### Loopback HTTP

**PR 2.** A request over plain `http:` to a host that is not this machine (`localhost`, `127.0.0.0/8`, `[::1]`) is refused with `ETOKENHELPER` naming the host, and the helper is not run; over loopback the helper runs. A stored token goes over the same `http:` registry, which is the control.

- `cli: the helper\'s credential is not sent over plain http, except to this machine`
- `e2e: http-invalid-host-helper`
- `e2e: http-localhost-helper`
- `e2e: http-registry-helper`
- `e2e: control: a stored token goes over the same http: registry, which answers`
- `py: test_token_helper.TokenHelperRouteTests.test_plain_http_to_a_host_that_is_not_this_machine_is_refused`
- `py: test_token_helper.TokenHelperRouteTests.test_loopback_is_allowed_over_http`
- `py: test_helper_differential.HarnessTests.test_a_runner_that_sends_over_any_http_is_found`

#### Project TLS and proxy settings

**PR 2.** `ca` and `cafile` from a project `.npmrc`, or `strict-ssl=false` there, refuse the helper, which is not run, with the keys and the file named; `proxy` and `https-proxy` do so for an `http:` request only, since over `https:` a proxy sees a CONNECT tunnel and the credential travels inside it (a `ca` beside the proxy still refuses). Each alone does, and the same keys from the command line, the user's files or the defaults do not. A stored token goes through the project's proxy, which is the control.

- `cli: the helper\'s credential is not sent over a route that a project chose`
- `cli: a project proxy refuses an http request, not an https one`
- `cli: the helper, the route a project chose and a credential for this run`
- `config: a project\'s proxy, CA and strict-ssl are reported with their file, an override is not`
- `e2e: project-proxy-helper`
- `e2e: project-https-proxy-helper`
- `e2e: project-cafile-helper`
- `e2e: project-strict-ssl-helper`
- `e2e: control: a project\'s proxy does not refuse the helper for an https: request: the helper runs, and the proxy is asked for a CONNECT tunnel`
- `e2e: and the credential is not in anything the proxy saw: it would travel inside the tunnel`
- `e2e: a project\'s ca refuses the helper for an https: request, which is not run`
- `e2e: env-https-proxy-helper`
- `e2e: flag-https-proxy-helper`
- `e2e: control: a stored token goes through the repository`
- `py: test_token_helper.TokenHelperRouteTests.test_a_route_a_project_chose_is_refused_and_the_same_from_the_user_is_not`
- `py: test_token_helper.TokenHelperRouteTests.test_a_project_proxy_refuses_an_http_request_not_an_https_one`
- `py: test_helper_differential.HarnessTests.test_a_runner_that_ignores_the_route_a_project_chose_is_found`
- `py: test_helper_differential.HarnessTests.test_a_runner_that_refuses_a_project_proxy_over_https_is_found`

#### Inherited route keys

**PR 2.** A route key whose value comes from the environment counts as the project's when a parent npm listed it in `npm_config_token_helper_project_transport` as taken from its project, whatever directory the child runs in: a child npm in the repository, and one in another project (the install that prepares a git dependency), refuse it and pass the list on. A value not listed is the user's, even where a `.npmrc` holds it. The list is exported only when a helper is configured; a token in a project file is not exported.

- `config: a child npm treats what its parent took from a project as the project\'s`
- `config: a project\'s proxy is passed to a child npm, which keeps refusing it`
- `config: a child npm\'s environment holding its parent\'s project values`
- `config: a nested npm in another project keeps refusing its parent\'s project route`
- `config: a child npm is told which project settings choose the route of a request, when a token helper is configured`
- `config: a child npm with both markers of its parent honours each`
- `config: a nerf-darted credential in config is not exported, so it cannot reach a child as an environment value`
- `e2e: child-route-from-the-project`
- `e2e: child-route-from-the-user`
- `e2e: child-route-from-the-user-proxy`
- `e2e: child-route-control`
- `e2e: git-dependency-control`
- `e2e: git-dependency-proxy`
- `e2e: git-dependency-ca`

#### Untrusted route files

**PR 2.** A user or global file that the command line or the environment chose inside a project (GitLab's `NPM_CONFIG_USERCONFIG=$CI_PROJECT_DIR/.npmrc`), or that a project's setting selected, is the project layer for the route keys: its `ca` or `strict-ssl=false` refuses the helper, with the file named. The same file outside the repository is the user's.

- `config: a file chosen inside a project is the project layer for the route`
- `e2e: env-userconfig-in-the-checkout-route`
- `e2e: env-userconfig-outside-route`

#### Manifest routes

**PR 2.** `publish` and `unpublish` register the `publishConfig` route values (`proxy`, `https-proxy`, `ca`, `cafile`, `strict-ssl`) when they read the manifest, and the same per-request check sees them: a request for a registry a helper serves is refused with the helper not run, naming the `publishConfig`; each manifest sets them anew; with an OIDC token in use the helper is never asked, so nothing is refused.

- `config: publishConfig route settings count as the project\'s`
- `cli: publishConfig route settings reach the tokenHelper check`
- `cli: a CA in publishConfig`
- `cli: a proxy in publishConfig`
- `cli: publishConfig and an OIDC token`
- `e2e: publishConfig-ca-helper`
- `e2e: publishConfig-proxy-helper`
- `e2e: control: the same publish without a route key in publishConfig runs the helper, and the PUT carries its token`

#### Workspace reset

**PR 2.** `unpublish` sets the route of its manifest's `publishConfig` for each manifest, with an empty one when it has none, as `publish` does, so the route of one workspace does not stay for the next.

- `cli: the publishConfig route of one manifest does not stay for the next`

#### Preflight order

**PR 2.** The checks are made for every request, before the cache and before the program starts: `run-credential`, then `plain-http`, then `project-route`, else the helper starts once.

- `py: test_token_helper.TokenHelperRouteTests.test_the_http_refusal_comes_before_the_route_refusal`
- `py: test_token_helper.TokenHelperRouteTests.test_a_credential_given_for_the_run_is_used_whatever_the_route`
- `py: fuzz_helper`
- `py: test_helper_differential.RunnerTests.test_the_runner_and_the_model_agree_and_nothing_leaks`

[Back to the rule map](#rule-by-rule)

### Paths and working directory

#### Absolute paths and arguments

**PR 2, 3.** An absolute path with no arguments; anything else refused with `ETOKENHELPER` and a message that says what to do: a two-line script for arguments, an absolute path for a bare name, a `.cmd` wrapper for a `.ps1` or `.js` file on Windows.

- `cli: values that are not an absolute path with no arguments say what to do`
- `probe: a .ps1 helper is refused and a .cmd wrapper suggested`
- `probe: a .js helper is refused and a .cmd wrapper suggested`

#### Percent signs in batch paths

**PR 2.** On Windows, a `.cmd` or `.bat` path containing `%` is refused before `cmd.exe` can expand it.

- `cli: a Windows .cmd path with percent signs is refused before cmd.exe expands it`
- `e2e: a .cmd helper path that cmd.exe could expand is refused before the helper runs`

#### Windows command quoting

**PR 2.** `.cmd`/`.bat` through `cmd.exe` on Windows only; a directory longer than 258 characters refused there; `& ^ ; ( ) ' , =`, spaces and non-ASCII in the directory reach the helper unchanged and inject nothing.

- `cli: a Windows .cmd or .bat helper runs through cmd.exe with a quoted path`
- `cli: a long path is fine where Windows is not involved`
- `probe: a helper in a directory longer than 258 characters is refused with a reason`
- `probe: is refused with a reason`
- `probe: runs as itself, in its own directory`
- [`poc/helper-fuzz/names.js`](poc/helper-fuzz/names.js) (helpers named with `& ^ ( ) , ; = '` and spaces, in directories named so, run as themselves and nothing else; on Linux and macOS names with ``$ ` ; & | ' " * ? [``, a newline or a leading dash are only names)

#### Windows file names

**PR 2.** On Windows a helper path through a directory with a space, in another letter case, with forward slashes or through an 8.3 short name runs the file it names; one with a trailing space or dot or a slash after the file name is refused; none runs another file beside it, on NTFS and on an SMB share.

- `probe: a .cmd helper in a directory with a space in its name is refused or runs that file`
- `probe: a helper path with a trailing space, where a file with that name exists beside the decoy, is refused or runs the file it names`
- `probe: a helper path with a trailing dot, where a file with that name exists beside the decoy, is refused or runs the file it names`
- `probe: a helper path with a slash after the file name is refused or runs nothing`
- `probe: a helper path in another letter case is refused or runs that file`
- `probe: a helper path through an 8.3 short directory name is refused or runs that file`

#### UNC working directory

**PR 2.** A `.cmd` or `.bat` helper on an SMB share (`\\host\share`) starts in the Windows directory, not its own: cmd.exe takes no UNC working directory. It is still not the repository.

- the SMB run of the platform probes (`info a .cmd helper in … started in`)

#### Working directory and stdin

**PR 2.** Starts in its own directory with stdin closed.

- `cli: the helper has no input, its own directory and its own environment`
- `probe: runs as itself, in its own directory`

### Process controls

#### Helper environment

**PR 2.** No `npm_config_*` variables; `NODE_OPTIONS` as the user's environment had it when npm started, or absent; a `NODE_OPTIONS` an npm started by npm inherited from its parent's config is npm's too, recognised by being equal to `npm_config_node_options`. `EDITOR`, `NODE_ENV` and `COLOR` are not removed: none carries code or a credential into a helper.

- `cli: the environment`
- `e2e: project-node-options`
- `e2e: the repository code never ran in the helper`
- `e2e: nested-node-options`
- `e2e: the child npm sends the helper token`
- `e2e: nested-node-env-and-color`
- `e2e: and got the NODE_ENV and the COLOR its environment holds, which npm does not remove`
- `e2e: control: the user\'s own NODE_OPTIONS reaches the helper` (the same repository code fires where the value is the user's, so the file it leaves, and its path, are seen to work)

#### Script PATH entries

**PR 2, 3.** `PATH` without what npm put in front of it for a script (run-script's block of `node_modules/.bin` directories and its `node-gyp-bin`, a nested run's repeat, the `node_modules/.bin` of the working directory and its parents); a `node_modules/.bin` the user put on `PATH` elsewhere stays; exit 127 or 9009 names the reason.

- `cli: PATH loses what npm added for a script`
- `cli: a signal, a missing tool and a spawn error each say what happened` (unit tests of the environment built, not a run of a script calling a shadowed tool)

#### Recursion guard

**PR 2.** A helper that runs npm gets an npm that fails with `ETOKENHELPER` where it would have run a helper (the guard is `NPM_INTERNAL_TOKEN_HELPER_RUNNING`, a name nobody sets by accident); an npm that needs no helper is unaffected.

- `cli: nothing runs for a registry without a helper`
- `cli: a helper\'s own npm fails instead of running a helper`
- `e2e: recursion-guard`
- `e2e: and failed with ETOKENHELPER, saying a token helper`

#### Lazy execution

**PR 2.** Lazily, once per registry per process, failures cached; a refusal of the value is cached with them, so the file system is looked at once.

- `cli: one run per registry, and a failure counts`
- `cli: a refusal is looked up once per registry`

#### Stream counters and cache key

**PR 2.** The limit of 1 MiB counts each of stdout and stderr, and a run is cached by the registry key and the helper path.

- `cli: the size limit is for each stream, not for the two together`
- `cli: the helper path is part of what is cached: two helpers run, each once`

#### Deadline and cleanup

**PR 2.** 60 s deadline; SIGTERM then SIGKILL 2 s later; whole tree on Windows (the last by `taskkill /pid N /T /F`: the unit test injects `taskkill`, so it pins the command line and the fallback to ending the process, not that a real process tree dies); a helper that already exited is not signalled.

- `cli: the time limit: SIGTERM, then SIGKILL, and the request fails at once`
- `cli: on Windows the whole process tree is ended`
- `cli: a helper that already exited is not signalled`

#### Output overflow

**PR 2.** More than 1 MiB on either stream ends the helper at once, and what it writes later is ignored.

- `cli: an overflow of either stream ends the helper at once`
- `cli: a late result after the helper was stopped is ignored`

#### Open pipes after exit

**PR 2.** Read 250 ms more after exit while a background process holds stdout, and not wait for the process.

- `cli: a helper that left a process holding its pipes does not keep npm waiting`

### Output and diagnostics

#### Runner and model agreement

**PR 2.** A helper's output becomes the same Authorization value in the runner and in the Python model, or is refused by both, and a refusal quotes none of it; a `tokenHelper` value is accepted or refused (not absolute, arguments, not found) the same way by both, on a tree of real files.

- [`tests/fuzz_helper.py`](tests/fuzz_helper.py), run in the `prototype` workflow on each OS and Node version

#### Hidden helper values

**PR 2.** A value that is not an existing file is never printed, in the refusals, the failures, `login`, `logout` and the config warnings: the message names the key and says the value is not shown (a pasted base64 token with `/` included).

- `cli: a value that is not an existing file is never shown`
- `cli: tokenHelper that is not a file is not shown`
- `cli: tokenHelper logout does not show a value that is not a file`
- `config: pnpm-only tokenHelper forms get a pointer to the registry form and are not fatal`
- `e2e: pasted-token-is-not-shown`
- `e2e: pasted-token-login`

#### Header conversion

**PR 2.** Raw token → `Bearer`; output starting with a scheme used as is; trimmed, BOM removed (pnpm's install path trims the end only; npm trims the start too, for the BOM); the mapping follows pnpm's rule as read in [its source](https://github.com/pnpm/pnpm/blob/fe4a0c232384289de82be3d502896ca7e070050c/pnpm11/network/auth-header/src/getAuthHeadersFromConfig.ts#L103-L112).

- `cli: a raw token is sent as a Bearer token, a scheme as it is`

#### Invalid headers

**PR 2.** Output that is not a valid header value refused without quoting it.

- `cli: output that is not a header value is refused without quoting it`

#### Missing interpreters and tools

**PR 3.** A missing `#!` interpreter is named; status 127 or 9009 says a tool was not found.

- `cli: a missing #! interpreter is named`
- `probe: a missing #! interpreter is named`

#### Stderr masking

**PR 2.** stderr shown as warnings when the helper fails and at `verbose` when it works; the helper's exact token, and what follows its scheme, replaced by `***`.

- `cli: stderr: the exact token is hidden, warn on failure, verbose on success`
- `e2e: the helper token echoed on stderr is hidden`
- [`tests/fuzz_helper.py`](tests/fuzz_helper.py) (the runner's logged lines against the helper's token, whole and without its scheme, in random shapes of output and stderr; measured once, recorded 2026-10-18 for the pre-split masking, not re-run by CI, which runs the fuzzer for 20 s with a seed of its own)

#### Failure status and fallback

**PR 2.** A failure is `ETOKENHELPER`, its message names the helper's status and it carries the `signal`, never the output; npm exits as for any of its errors, not with the helper's status; no other credential is tried.

- `cli: a failure names the helper, carries signal and never the output`
- `cli: a failing helper does not set npm`
- `e2e: view fails with ETOKENHELPER`
- `e2e: npm exits with its own status`
- `e2e: no request is sent, with the stored token or without`

[Back to the rule map](#rule-by-rule)

### Credential selection

#### Stored credentials

**PR 1, 2.** A helper wins over a stored token for the same key, with one warning per registry naming what is ignored; a token stored under a longer key wins.

- `fetch: wins over a stored token for the same key`
- `fetch: a stored token under a longer key wins`
- `config: getCredentialsByURI reports a tokenHelper ahead of a stored token`
- `cli: the helper wins over a stored credential, with one warning per registry`
- `e2e: helper-beats-stale-token`
- `e2e: npm warns once, naming the _authToken it ignores`

#### Explicit credentials

**PR 2.** A credential for the same key on the command line or in the environment (`_authToken`, `_auth`, `username` with `_password`) disables the helper for that key, with one warning per registry naming the key. A pair counts when both halves are present. A credential in a file alone leaves the helper enabled. When the helper is skipped, `npm-registry-fetch` keeps its ordinary credential selection.

- `cli: a credential from the command line or the environment is used instead of the helper, with one warning per registry`
- `config: getCredentialsByURI leaves out the tokenHelper for a credential given for this run`
- `config: a credential on the command line or in the environment is reported, one in a file is not`
- `e2e: token-on-the-command-line`
- `e2e: token-in-the-environment`
- `e2e: no-token-for-the-run`
- `py: test_token_helper.CredentialPrecedenceTests.test_a_credential_from_the_command_line_or_the_environment_beats_the_helper`
- `py: test_token_helper.CredentialPrecedenceTests.test_the_helper_beats_a_credential_in_a_file`
- `py: test_helper_differential.HarnessTests.test_a_runner_that_runs_the_helper_beside_a_credential_for_the_run_is_found`

#### Trusted publishing

**PR 2.** OIDC trusted publishing wins over a helper by the same rule (its token is set in the command-line layer, and the separate mask is gone), and the exchange request does not use the helper.

- `cli: an OIDC token is used instead of a configured tokenHelper, and the helper is back without it`
- `e2e: oidc-beats-helper`
- `e2e: the PUT carries the OIDC token`
- `e2e: no request carries the helper token`

#### Weekly update check

**PR 2.** The weekly check for a newer npm, which `npm run` and any other command may start, asks no helper: its request for the public `npm` package passes `getAuthorization: undefined`, as the OIDC exchange does, so the helper is neither run nor given a Bearer to send to a package that needs none (a token for the run or in a file still goes, as before).

- `cli: the check does not ask a token helper`
- `e2e: the weekly check for a newer npm sends no credential from a helper`

### Commands and account requests

#### Ancestor keys

**PR 2, 3.** Command identity and helper guards match ancestor helper keys with library precedence, ignore unsupported slashless keys, and report the actual helper key/source; stored-only lookup behavior is preserved.

- `config: getCredentialsByURI finds the effective helper under ancestor keys`

#### Publish and identity

**PR 2.** `publish` and `whoami` count a helper as a login.

- `cli: a tokenHelper in user config satisfies the login check`
- `cli: a tokenHelper counts as being logged in`
- `e2e: publish-with-helper-only`

#### Logout

**PR 2.** `logout` explains, names a stored token, revokes nothing.

- `cli: tokenHelper logout explains instead of claiming no login`
- `cli: tokenHelper logout names a token stored beside the helper`
- `e2e: logout-with-helper`

#### Login

**PR 2.** `login` refuses, also for a scoped registry.

- `cli: tokenHelper refuses instead of saving a token it would shadow`
- `cli: tokenHelper on a scoped registry refuses a scoped login`
- `e2e: login-with-helper`

#### Unauthorized responses

**PR 3.** For a 401 with a matching helper, the hint names the key and recommends refreshing the tool if npm used the helper. It stops at a longer stored credential. The same-host tarball fallback uses the main registry and can miss a scoped registry ([pass 12](docs/audits/phase-1a.md#pass-12)).

- `cli: 401 with a token helper for the registry`
- `cli: 401 token helper hint matches registry-fetch precedence and tarball fallback`

#### Enabling two-factor authentication

**PR 3.** `profile enable-2fa` refuses with `ETOKENHELPER` before the helper starts; a helper for the registry is refused at the initial preflight.

- `cli: credentials from a tokenHelper`
- `cli: ancestor tokenHelper refuses 2fa before a request and names its source`

#### Account endpoints

**PR 2, 3.** Account requests refuse endpoint-specific helpers before the runner and leave credentials unchanged; identity checks the actual whoami path. Unrelated helpers and explicit credentials retain their behavior.

- `cli: account guard checks reached helper keys before the runner`
- `cli: the endpoint-specific request reaches the wrapper`
- `cli: no credential file edit`
- `cli: a helper for the actual whoami endpoint overrides stored basic identity`
- `config: request helper lookup keeps the actual endpoint trailing slash`
- `e2e: account requests refuse the endpoint helper before it runs`
- `e2e: no account request or credential-file edit takes place`
- `e2e: the endpoint helper supplies the whoami credential`

[Back to the rule map](#rule-by-rule)

### CLI regression checks

#### Root and workspace suites

**PR 1, 2, 3.** The `full-suites` comparison covers the npm/cli root and 16 workspaces, including smoke tests, with the prototype npm-registry-fetch. [Pass 13](docs/audits/phase-1a.md#pass-13) recorded no regressions against the base under the [rerun criteria](docs/checks/phase-1a.md#reproducing-the-checks). Intermittent failures can pass the gate.

- [`poc/full-suites/compare.js`](poc/full-suites/compare.js), the `full-suites` job on Ubuntu and Windows; a file that fails once is rerun three times in both trees before it counts

[Back to the rule map](#rule-by-rule)

### Python checks

#### Model output handling

**PR 2.** The helper's output is trimmed with JavaScript semantics, a leading byte order mark included; a raw token is sent as `Bearer`; output that starts with a scheme is the header; empty output and a non-zero exit fail; output with a character outside tab and printable ASCII is refused without quoting it.

- `spec: tokenHelper`
- `py: test_token_helper.test_raw_token_is_sent_as_bearer`
- `py: test_token_helper.test_output_with_a_scheme_is_used_as_the_header_value`
- `py: test_token_helper.test_whitespace_around_the_output_is_trimmed`
- `py: test_token_helper.test_leading_bom_is_trimmed_as_javascript_does`
- `py: test_token_helper.test_empty_output_fails`
- `py: test_token_helper.test_non_zero_exit_fails_even_with_output`
- `py: test_token_helper.test_output_that_is_not_a_header_value_is_refused_without_quoting_it`

#### Model path validation

**PR 2.** Only user and global config set a helper; the path is absolute, POSIX or Windows, with no arguments; a spaced path is accepted when it exists as given and otherwise refused as arguments or as not found.

- `py: test_token_helper.test_user_and_global_config_may_set_an_absolute_helper`
- `py: test_token_helper.test_project_and_workspace_config_may_not`
- `py: test_token_helper.test_relative_paths_and_arguments_are_rejected_as_arguments`
- `py: test_token_helper.test_windows_absolute_paths_are_accepted`
- `py: test_token_helper.test_spaced_path_that_exists_as_given_is_accepted`
- `py: test_token_helper.test_path_with_arguments_is_refused_as_arguments`
- `py: test_token_helper.test_missing_spaced_path_is_refused_as_not_found`

#### Model route decisions

**PR 2.** Before a helper starts, for every request and in this order: if a credential for this key is present on the command line or in the environment, npm skips the helper and keeps ordinary credential selection; plain `http:` to a host that is not this machine (`localhost`, `127.0.0.0/8`, `[::1]`) is refused; a route setting that a project chose is refused; otherwise it starts once. The runner and the model are compared on generated requests, with hosts spelled the ways a URL parser folds them.

- `py: test_token_helper.TokenHelperRouteTests.test_plain_http_to_a_host_that_is_not_this_machine_is_refused`
- `py: test_token_helper.TokenHelperRouteTests.test_loopback_is_allowed_over_http`
- `py: test_token_helper.TokenHelperRouteTests.test_the_http_refusal_comes_before_the_route_refusal`
- `py: test_token_helper.TokenHelperRouteTests.test_a_credential_given_for_the_run_is_used_whatever_the_route`
- `py: fuzz_helper`
- `py: test_helper_differential.HarnessTests.test_a_runner_that_calls_a_longer_host_loopback_is_found`

#### Model credential precedence

**PR 2.** A credential for the run beats the helper, and the helper beats one stored in a file.

- `py: test_token_helper.CredentialPrecedenceTests.test_a_credential_from_the_command_line_or_the_environment_beats_the_helper`
- `py: test_token_helper.CredentialPrecedenceTests.test_the_helper_beats_a_credential_in_a_file`

#### Model location rules

**PR 2.** A user or global file whose path the command line or the environment chose is refused when a directory from its real path up holds a `package.json` or a `.git`; the walk stops at home unlooked-at and goes to the root for a file outside it; `node_modules` is no mark.

- `py: test_token_helper.ContainingProjectTests.test_a_package_json_in_the_directory_of_the_file`
- `py: test_token_helper.ContainingProjectTests.test_a_directory_above_the_file_counts`
- `py: test_token_helper.ContainingProjectTests.test_home_is_never_looked_at`
- `py: test_token_helper.ContainingProjectTests.test_a_file_outside_home_is_walked_to_the_root`
- `py: test_token_helper.ContainingProjectTests.test_node_modules_is_no_mark`
