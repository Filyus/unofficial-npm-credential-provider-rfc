# Phase 1a verification

[Implementation](../../phase-1a-implementation.md) · [Test setup](../testing.md) · [Commands](#reproducing-the-checks) · [Limits by topic](#limits)

## How it is checked

### Coverage

tap's check fails `npm test` below 100%, and CI runs it wherever `npm test` runs.

- npm-registry-fetch and `@npmcli/config`: on every run.
- The rest of npm/cli: only inside the `full-suites` job, which runs each suite's `npm test` with and without the prototype and counts a suite that fails with no failing test file as a regression, but only where the base passes. A coverage shortfall in a suite that already fails on the base is not caught.
- The workflow's targeted step for the npm/cli files the prototype changes runs with `--no-coverage` and checks no coverage; the runner's own file has 100% in a local run of its test.

### The checks

**Unit tests.** Every rule in the RFC; coverage is enforced by tap, as described above. The runner's tests replace `@npmcli/promise-spawn` with a fake process, so they cover the Windows and POSIX branches on every OS, and run one real helper.

[the prototype patches](../../poc/patches)

**End to end.** A real npm against a local registry, with the checks listed below. The script lists each check and fails on any that does not pass. Every refusal, and every "the helper was not run", is set beside a control: the same layout with the mark taken away, or the same helper where it is allowed, which leaves a file when it starts, so that a wrong path cannot pass as an absence.

[`poc/npm-e2e/run.js`](../../poc/npm-e2e/run.js)

**Helper output and route fuzz.** What a helper printed becomes the same header in the runner and in the Python model, or both refuse it, and a refusal quotes none of it; the helper's exact token is never in what is logged of stderr; a `tokenHelper` value is accepted or refused as the model says; a request is run, refused as plain `http:` or for a project's route, or left to ordinary credential selection, as the model says. The runner is driven through the factory npm uses, with a stub config, and only the process replaced.

[`tests/fuzz_helper.py`](../../tests/fuzz_helper.py) with [`poc/helper-fuzz/bridge.js`](../../poc/helper-fuzz/bridge.js), and its own tests in [`tests/test_helper_differential.py`](../../tests/test_helper_differential.py)

**Awkward names.** Helpers named as awkwardly as the file system allows, in directories named so, run for real: each runs as itself and nothing else.

[`poc/helper-fuzz/names.js`](../../poc/helper-fuzz/names.js)

**Platform probes.** Helper path spellings on Windows (trailing space or dot, slashes, `\\?\`, letter case, 8.3 names), `cmd.exe` special characters, the refusals for a `.ps1` or `.js` file and a directory longer than 258 characters, missing `#!` interpreters; on Windows also on an SMB share, where a helper is a UNC path.

[`poc/platform-probes/run.js`](../../poc/platform-probes/run.js)

**Every npm/cli suite.** The root and its 16 workspaces (the four named in the root `package.json` plus the 12 under `workspaces/` at the base commit) pass with the prototype wherever they pass without it.

[`poc/full-suites/compare.js`](../../poc/full-suites/compare.js)

**Retired mechanisms.** Each patch in `poc/retired` applies to the prototype and the tests it restores pass, so a mechanism a review dropped stays one `git apply` away; the workflow runs weekly and on every change to the patches.

[`poc/retired/run.js`](../../poc/retired/run.js) in the [`retired` workflow](../../.github/workflows/retired.yml), on Ubuntu with Node 24

**Claims.** Every piece of evidence the three implementation documents and [sources.md](../../sources.md) cite still exists; every rule row names a submission that exists, every submission is named by a rule, and the shas and line counts of the submissions table are those of the patches; every patch in `poc/retired` has an entry and a row, and the other way round.

[`poc/claims/check.js`](../../poc/claims/check.js)

#### Local registry scenarios

- Helpers in user config work. Project, `publishConfig` and child-process routes are refused. A helper beats a stored `_authToken` with one warning; a credential on the command line, in the environment or an OIDC token beats a helper.
- A file chosen on the command line or in the environment is refused inside a repository (a `.git` alone, a worktree's `.git` file, `location=global`, a directory below home, a dotfiles repository) and honoured outside one.
- Plain `http:` to another host, a project's CA or `strict-ssl=false`, a project's proxy for an `http:` request, a CA in a user file the environment chose inside the checkout, and a `publishConfig` CA or proxy are refused with the helper not run. Loopback, a project's proxy for an `https:` request, and the same settings from the command line, the environment or a user file outside the checkout, are not. A child npm, in the repository or in another project, refuses what its parent took from the project and not a value the user set.
- A failing helper is npm's error with npm's own exit status, and a helper that runs npm starts no helper in it.
- `NODE_OPTIONS` from a project reaches no helper, also one npm further down, and does reach it where it is the user's own. `NODE_ENV` and `COLOR` reach it as npm has them. Redirects and a foreign tarball treat the credential as a stored token's.
- The credential route rides a real TLS listener with a trusted certificate: a helper and a stored `_authToken` send identical headers through it, and a publish carries the helper token on its `PUT`.
- [Task 542](../audits/phase-1a.md#pass-9) extended the original `.cmd` and `sh` fixtures. [The registry tests](../../poc/npm-e2e/run.js) run `.cmd`, `.bat` and a `.ps1` through a `.cmd` wrapper on Windows. The compiled `.exe` case runs only if the expected `csc.exe` is present. Bare `.ps1` and `.js` files are refused. POSIX runs an `env node` shebang script and refuses a non-executable file.
- The deadline test starts a hung helper with a child. On Windows the runner waits for `taskkill` and the test checks that the wrapper, helper and child are gone after npm exits. On POSIX the test checks only that the helper started with `exec` is gone. Cleanup of descendants is best effort.
- Only `${HOME}` and `${USERPROFILE}` references in a trusted `tokenHelper` value are accepted. Other references, including `${INIT_CWD}`, `${PWD}`, `${npm_config_*}` and custom variables, are refused; an e2e git dependency checks that nested npm cannot run a helper planted in the parent project through inherited `${INIT_CWD}`. `${HOME}` still expands and runs as a control.
- On Windows, a `.cmd` or `.bat` helper path containing `%` is refused before `cmd.exe` starts, because `cmd.exe` expands percent expressions even inside quotes; the Windows e2e plants the target helper in the repository and checks that it does not run.
- With a trusted global helper, a relative `globalconfig=` in the user's own file resolves to the same trusted file in a child npm of another project, and in its children. The marker is not exported without a global helper, so stored-token users retain upstream config selection.

#### Platform coverage and skips

The [CI workflow](../../.github/workflows/prototype.yml) runs all of it on macOS, Linux and Windows, with Node 22.22.2, 24.15.0 and 26.x, except the comparison of every npm/cli suite with and without the prototype, which runs on Ubuntu and Windows with Node 24; on 26.x the prototype's own code runs with deprecations as errors.

For a separate local check, run `node poc/config-fuzz/run.js <patched-cli> --base <base-cli> --seeds 500` with both CLI trees prepared. The [Config fuzzer](../../poc/config-fuzz/run.js) reports how many layouts reached all three generations and where the others stopped on a double load. Without helpers it compares the load status for every layout and compares flattened config and environment only when both trees loaded. The [counter test](../../poc/config-fuzz/run.test.js) runs with `node --test poc/config-fuzz/run.test.js`.

Retired with the split, and kept on `phase-1-hardened`: the 2048-combination config matrix, the trust fuzzer and the spelling fuzzer, the probes for containment by device and inode (letter case, Unicode forms, linked temp directories, FAT32 volumes), and the end-to-end checks for redirect hops, error responses and the cache. Phase 1a's location rule looks for a mark in each directory from the file's real path up and compares no identities, so the spellings those probes tried (case, Unicode forms, `\..\`) have no effect on it: a mark is looked up by path, which every spelling serves. The 1b checks return with 1b.

A test that cannot make a link (a file outside the project that links to one inside it) skips itself, and tap counts a skip as a pass. The workflow therefore fails on Linux and macOS, where links can be made, if tap reports any skip in the config tests.

What the macOS runs showed about the platform: a helper script without a `#!` line fails with ENOEXEC there, while Linux runs it through `/bin/sh`. The probes assert it (macOS, and Linux for the second half). The earlier probes' findings about case, Unicode forms and `/var` links were evidence for identity; what the lexical rule relies on is [recorded in sources.md](../../sources.md#external-facts) and is on the hardened branch.

### Reproducing the checks

The `token-helper` branches are not published; the prototype is the two patches in [poc/patches](../../poc/patches), made against fixed upstream commits. These are the steps of the [CI workflow](../../.github/workflows/prototype.yml) (`NPM_CLI_BASE`, `NPM_REGISTRY_FETCH_BASE` and the `prototype` job), in a POSIX shell, starting in an empty working directory that holds a checkout of this repository as `rfc`. The Windows runs also set `core.longpaths` (npm/cli has fixtures deeper than its path limit) and `core.autocrlf false` (the patches have LF endings). Use Node 22.22.2, 24.15.0 or 26.x, and Python 3.12 with `jsonschema` for the Python step.

```sh
git config --global core.autocrlf false
git config --global core.longpaths true      # Windows only
NPM_CLI_BASE=ae98c62586b6fea44114f72e249e246a2981de70
NPM_REGISTRY_FETCH_BASE=\
6b4159a2519ce5aab26cc4dd8d4596a0b47781d2

# Apply the fetch patch to the base commit.
git init -q npm-registry-fetch
(cd npm-registry-fetch &&
  git fetch -q --depth 1 \
    https://github.com/npm/npm-registry-fetch.git \
    "$NPM_REGISTRY_FETCH_BASE" &&
  git checkout -q FETCH_HEAD &&
  git -c user.name=ci -c user.email=ci@localhost am -q \
    ../rfc/poc/patches/npm-registry-fetch.patch &&
  npm install --ignore-scripts --no-audit --no-fund &&
  npm test --ignore-scripts &&
  npm run eslint --ignore-scripts)

# Install CLI dependencies before both patch commits.
# The new ^20.1.0 floor is not published yet.
git init -q npm-cli
(cd npm-cli &&
  git fetch -q --depth 1 \
    https://github.com/npm/cli.git "$NPM_CLI_BASE" &&
  git checkout -q FETCH_HEAD &&
  node scripts/resetdeps.js &&
  git -c user.name=ci -c user.email=ci@localhost am -q \
    ../rfc/poc/patches/npm-cli.patch &&
  node . test --ignore-scripts --workspace @npmcli/config)

# The end-to-end run replaces the bundled fetch copy
# with the prototype and restores it on exit.
node rfc/poc/npm-e2e/run.js npm-cli npm-registry-fetch
node rfc/poc/platform-probes/run.js npm-cli
node rfc/poc/helper-fuzz/names.js npm-cli
(cd rfc && python3 -m tests.fuzz_helper \
  --prototype ../npm-cli --seconds 20 --seed 1)
node rfc/poc/claims/check.js npm-cli npm-registry-fetch
```

The workflow also runs the npm/cli files the prototype changes with `node node_modules/tap/bin/run.js --no-coverage` (the step "Test the npm-cli files the prototype changes"), and its `full-suites` job builds a base tree and a patched tree and compares every suite (`node rfc/poc/full-suites/compare.js base next`; the job allows 150 minutes, and its tree setup is in the workflow). With `NPM_CLI=<npm-cli checkout>` set, `python -m unittest discover` also runs the helper comparison of [`tests/test_helper_differential.py`](../../tests/test_helper_differential.py).

[`poc/full-suites/compare.js`](../../poc/full-suites/compare.js) is run by CI and counts a test file as a regression only when it fails all three reruns with the prototype and passes all three without it. A file that fails one or two of the three is listed under "failed once, not every time" and the run still passes: a regression that shows up only intermittently is not caught by the gate, so the list has to be read.

### Finding and running a cited test

In the [implementation notes](../../phase-1a-implementation.md#evidence), the prefix tells you where to look. Copy the name after the prefix.

- `cli` and `config` are test titles in npm/cli under `test/lib/` and `workspaces/config/test/`. `fetch` titles are in `test/auth.js` in npm-registry-fetch.
- `e2e` names a scenario or check in the [local registry suite](../../poc/npm-e2e/run.js). `probe` names a check in the [platform probes](../../poc/platform-probes/run.js).
- `py` names a [Python test module or test](../../tests). `spec` names a [policy key](../../spec/policy-v1.json) you can look up directly.

From the RFC checkout, find the `project-proxy-helper` scenario:

```sh
rg -n -F 'project-proxy-helper' poc/npm-e2e/run.js
```

Use the [checkout setup and local registry command](#reproducing-the-checks) to run the whole suite. It takes the two patched checkouts as arguments. Search its `ok` or `FAIL` lines for `project-proxy-helper`.

For a CLI example, use the patched npm/cli checkout with its dependencies installed as above. From that checkout, run the one test in `test/lib/npm.js` whose title contains the quoted words:

```sh
node node_modules/tap/bin/run.js --no-coverage \
  --grep 'runs the token helper of user config' \
  test/lib/npm.js
```

### Patch sizes

Count added lines in `lib/` and `workspaces/config/lib/`. [The claims check](../../poc/claims/check.js) compares the commit IDs and additions in the [submissions table](../../phase-1a-implementation.md#submissions) with the mbox patches. The original counts used these commands in the prototype branches (the patches can acquire new commit IDs when applied).

```sh
# npm-registry-fetch, 2026-11-20
git diff --numstat 6b4159a 2dc6788 -- lib
# npm/cli, 2026-12-06
git diff --numstat ae98c62 3fa93c4 -- \
  lib workspaces/config/lib
git diff --numstat 3fa93c4 9c9563c -- lib
```

## Limits

Phase 1a checks [which requests can use a helper](../../phase-1a-implementation.md#which-requests-get-the-credential). Once npm sends the credential, the same transport and storage rules apply as for a stored token. Each group lists the limits of the claim, the reason for each one and what could change it. The [review record](../audits/phase-1a.md#audit-history) tracks resolved issues.

[Config files](#config-files-and-paths) · [Child processes](#child-processes-and-inheritance) · [Execution](#helper-execution) · [Routing](#request-routing) · [Redirects and storage](#redirects-and-storage) · [Diagnostics](#diagnostics)

### Config files and paths

#### When HOME is the checkout

If a PaaS sets `HOME=/app` to the checkout, the default user file is the repository’s own `.npmrc`. npm trusts that path. Every tool trusts `HOME`, and git runs programs named in `~/.gitconfig` (`core.fsmonitor`, `core.sshCommand`), so a line npm drew there would protect nothing.

npm has no independent way to verify `HOME`.

#### Directory aliases

A Linux bind mount, a Windows administrative share (`\\localhost\C$`) and a case-insensitive mount on Linux can give one directory two paths. A subdirectory mount hides markers above it. A different spelling of home can extend the walk past home and trigger a false refusal. A real path does not merge them, and the identity comparison that would stays retired: it cost filesystem probes on every OS.

If a CI job uses such an alias for its checkout, revisit the device and inode comparison from the hardened branch.

#### Dotfiles in Git

npm can wrongly refuse a selected file below home when `~/.config` has its own `.git`. A `.git` is the mark of a repository, and a repository can write any file in it, so nothing inside the directory tells a dotfiles repository from a project; the message gives the remedy (the default path, or move the line into the default user file).

Revisit if there is a way to distinguish a dotfiles repository that a project cannot forge. None is known.

#### Custom environment selectors

A custom environment reference can prevent a global helper from working in a repository or version-managed directory without an accepted inherited marker. The reference can be populated by a repository in a child npm. The helper location rule applies; use a fixed selector path, a HOME/USERPROFILE form, or a config file outside a repository. Ordinary config loading and stored-token behavior are unchanged.

Revisit if the value’s origin can be proven without granting authority to the repository.

#### Hidden user helper

A project’s `userconfig=` replaces `~/.npmrc`. If the selected file has no helper, npm never reads the default helper and can send the request without a credential (U14). A prototype `view` against a refused port produced no warning and no helper run. A warning needs a read of the default user file that the load never makes, to see a helper there that the project hid; the same warning for every project `userconfig=` or `globalconfig=` is [Phase 1b](../../phase-1b-credential-hardening.md)'s, which warns about them and still applies them. The cost to a user is a 401 or a missing credential on a repository that redirects the user file, which is the repository's own choice.

Revisit with [Phase 1b](../../phase-1b-credential-hardening.md) or a way to detect a hidden helper without a second read.

### Child processes and inheritance

#### Other launchers

Only an npm parent sets the markers. They do not cover a non-npm tool that exports a project’s `proxy`, `ca` or `userconfig` as `npm_config_*` before starting npm (R15'). npm cannot see what another runner exported: the child's environment looks like the user's own, and nothing in it says otherwise. No such runner is known to export project `.npmrc` keys; yarn 1 and pnpm were not available to check.

Revisit when a runner is shown to export project `.npmrc` keys to npm.

#### Empty and default route overrides

The CLI remedies `--proxy=false` and `--strict-ssl=true` can be lost in a child. It reads the project setting again and refuses the helper. A non-empty `--cafile` does cross. `setEnvs` exports only values that differ from the default, and the environment loader skips an empty one, so a child cannot tell "switched off" from "not set".

Exporting empty and default values for these keys would change every child’s environment.

#### CLI credentials

A CLI credential such as `--//host/:_authToken=...` disables the helper at that key in the current command. npm never exports that key, so the child can run the helper. npm loses the key in the child as it does today, and the helper's credential is the user's own for the same registry.

Changing this would require exporting credential keys that npm omits for all stored tokens.

#### A different Node executable

Under a Git prefix, a child running another Node executable can lose the global helper. Its default prefix comes from its own `execPath` and differs from the exported value. The child cannot tell the parent's default from a choice by anything but a path it computes; the remedy is the user file, `~/.npmrc`.

A parent could report its default, but a CI job that sets variables could forge it.

### Helper execution

#### Writable directories

npm runs a user-selected helper even in a directory other people can write. The helper is the user's program at a path the user chose; checking ownership and modes differs on each platform.

Revisit when a platform check is specified.

#### Inherited environment

Project choices can reach the helper via `EDITOR` from `editor=`, `NODE_ENV` from `production=`, `COLOR` and `INIT_CWD`. Project `NODE_OPTIONS` and `npm_config_*` do not. None carries code or a credential into a program unless the helper itself starts `$EDITOR`, which none of `gh`, `aws`, `gcloud`, `az`, `pass`, `security` and `op` does; taking them out was a mechanism no cell of the matrix needed (`helper-env-editor-node-env-color`, retired).

Revisit if a helper that starts `$EDITOR` is identified.

#### Requests initiated by a repository

A project’s `registry=` or a lockfile `resolved` URL can trigger a user’s helper by naming a host configured for it. The credential is the user's for that host, as a stored `_authToken` for it is; the helper's credential then goes over `https:` or to this machine only.

[Phase 2](../../phase-2-credential-provider.md) can gate write credentials. Phase 1b limits where credentials go and leaves the decision to start a helper unchanged.

#### Bundled fetch dependencies

The callback capability check does not cover every bundled copy of npm-registry-fetch. npm checks the copy it resolves itself. A dependency can have a private copy that npm never asks.

Extending coverage would require checking each copy.

### Request routing

#### A CA file in the checkout

A CLI `--cafile` or environment `NPM_CONFIG_CAFILE` is treated as the user’s own even if it points into the checkout where a pull request could change it. Closing it with the location rule would break the common committed corporate CA in CI (`--cafile=$CI_PROJECT_DIR/certs/corp.pem`), and that is the documented way round the refusal of a project's `cafile`. `NODE_EXTRA_CA_CERTS` is not npm config and could not be covered anyway.

Revisit if a CI job points npm’s CA at a file that a pull request can change while a helper is configured.

#### Disabling a project route

A project’s `proxy=false` blocks the helper for an `http:` loopback request even though it disables the proxy. On `https:` requests, npm exempts only `proxy` and `https-proxy`. On both protocols, npm still blocks the helper if the project supplies the effective `ca` (even an empty `ca=`), `cafile` or `strict-ssl=false`. Refusing the request is safer than trying to distinguish enabling and disabling values for each key.

Revisit if a repository needs this setup.

#### User proxies on loopback

For an `http:` loopback registry, a user proxy (`HTTP_PROXY` or `proxy=` in the user file) can receive the credential in plain text. npm sends `localhost` requests through it unless `NO_PROXY` excludes them. The user chose the proxy and a stored token goes the same way; what 1a adds is the refusal of a project's proxy.

Bypassing proxies for loopback would affect every request.

#### Other names for this machine

Only `localhost`, `127.0.0.0/8` and `[::1]` qualify for loopback HTTP. npm refuses `0.0.0.0`, `*.localhost` and `localhost.`, including `http://0.0.0.0:4873`. Another name for this machine is a name a resolver may send elsewhere; the message says what to write instead.

Revisit if a setup needs another name.

#### Writes with offline mode

With `--offline` the library skips `getAuthorization`. Writes for `publish`, `deprecate` and `unpublish` still go out without the helper’s `Authorization`, even where npm would send a stored token. The registry answers 401. `--offline` is a read mode and a write under it is not a case anyone asked for; a helper that prompts must not start on a request the user called offline.

A change would require the library to ask for credentials on network requests even with `offline` set.

#### Encoded paths

The key walk compares the path as text. With `registry=.../team-a/..%2fteam-b/`, a `/team-a/` key can send a credential to the same host, which may decode `%2f` and read `team-b`. A `%2e%2e` segment is normalised and gets nothing. The credential goes to the host the user configured, as a stored token for that key does; the operator of the host is the same.

Decoding before the walk would affect every credential in the library.

### Redirects and storage

#### After sending a credential

The same rules as for a stored token govern redirects to another port on the registry host, echoed requests in error responses, `noproxy`, `local-address` and the HTTP cache index. Pass 4 showed that `Vary: Authorization` puts the token in the cache index. These are in the library and in make-fetch-happen, and the same for every credential; 1a refuses for a helper only what npm/cli can decide before the program starts (plain `http:`, a route a project chose).

[Phase 1b](../../phase-1b-credential-hardening.md) proposes changes for every credential, including the route of a stored token.

#### Same-host downgrade

An `https:` registry can redirect to `http://` on the same host and send the credential in cleartext. The HTTP refusal checks the original URL, and minipass-fetch compares only the hostname on redirect. The same holds for a stored token and the library decides it for every credential.

[Phase 1b](../../phase-1b-credential-hardening.md) proposes a check at each hop.

#### Project cache location

With `cache=./cache` in the project `.npmrc` and `Vary: Authorization` from the registry, make-fetch-happen writes request headers including the token into the checkout’s cache index. The repository and CI caches or artifacts can read it. Stored tokens behave the same way. Refusing project `cache` values would break the common CI setup `cache=.npm` (charter §3.1). The index belongs to the library.

[Phase 1b](../../phase-1b-credential-hardening.md) proposes to keep credentials out of the index for all requests.

### Diagnostics

#### Stderr masking

npm masks the exact token and what follows its scheme. Base64, JSON escaping, splitting across lines or truncation can leave a credential visible. The helper is the user's own program and already holds the credential: a helper that encodes it on purpose cannot be stopped by what npm does to its stderr, and guessing at forms gives false positives (an error that says "Token expired" must stay readable).

Revisit if a helper family writes its credential in another form by default.

#### Reading back a path

`npm config ls`, `ls -l`, `--json` and `config get` display `tokenHelper` in full. A token pasted there in place of a path can show unless npm’s own redaction recognises its format. The setting names a program the user reads back, the load-time warnings never print it, and a pasted token is the user's own mistake that the warning for a bare name already names.

Masking `tokenHelper` would also hide the value people use `config get` to read.

#### Exit status 9009

On the Windows system tested, a `.cmd` calling a missing tool exited with 1. Only the status 127 diagnostic was observed. The diagnostics have no attacker behind them and the maintainers may drop them; the message still carries the status and the helper's stderr.

The 9009 diagnostic needs a Windows shell that returns 9009.

#### Comment characters in a path

An unescaped `#` or `;` cuts the value in an `.npmrc`. The `could not be run` error hides it because someone might have pasted a token. The value is never printed, so npm cannot show what it read; the proposal says to write `\#`.

Revisit if a diagnostic can identify a comment character from the truncated value without printing the value.
