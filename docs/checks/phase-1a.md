# Phase 1a verification

[Implementation](../../phase-1a-implementation.md) · [Test setup](../testing.md) · [Commands](#reproducing-the-checks) · [Limits by topic](#limits)

## How it is checked

### Coverage

tap's check fails `npm test` below 100%, and CI runs it wherever `npm test` runs.

- npm-registry-fetch and `@npmcli/config`: on every run.
- The rest of npm/cli: only inside the `full-suites` job, which runs each suite's `npm test` with and without the prototype and counts a suite that fails with no failing test file as a regression, but only where the base passes. A coverage shortfall in a suite that already fails on the base is not caught.
- The workflow's targeted step for the npm/cli files the prototype changes runs with `--no-coverage` and checks no coverage; the runner's own file has 100% in a local run of its test.

### The checks

| Check | What it shows | Where |
|---|---|---|
| Unit tests | every rule in the RFC; coverage is enforced by tap, as described above. The runner's tests replace `@npmcli/promise-spawn` with a fake process, so they cover the Windows and POSIX branches on every OS, and run one real helper | the patches |
| End to end | a real npm against a local registry, with the checks listed below. The script lists each check and fails on any that does not pass. Every refusal, and every "the helper was not run", is set beside a control: the same layout with the mark taken away, or the same helper where it is allowed, which leaves a file when it starts, so that a wrong path cannot pass as an absence | [`poc/npm-e2e/run.js`](../../poc/npm-e2e/run.js) |
| Helper output and route fuzz | what a helper printed becomes the same header in the runner and in the Python model, or both refuse it, and a refusal quotes none of it; the helper's exact token is never in what is logged of stderr; a `tokenHelper` value is accepted or refused as the model says; a request is run, refused as plain `http:` or for a project's route, or left to ordinary credential selection, as the model says. The runner is driven through the factory npm uses, with a stub config, and only the process replaced | [`tests/fuzz_helper.py`](../../tests/fuzz_helper.py) with [`poc/helper-fuzz/bridge.js`](../../poc/helper-fuzz/bridge.js), and its own tests in [`tests/test_helper_differential.py`](../../tests/test_helper_differential.py) |
| Awkward names | helpers named as awkwardly as the file system allows, in directories named so, run for real: each runs as itself and nothing else | [`poc/helper-fuzz/names.js`](../../poc/helper-fuzz/names.js) |
| Platform probes | helper path spellings on Windows (trailing space or dot, slashes, `\\?\`, letter case, 8.3 names), `cmd.exe` special characters, the refusals for a `.ps1` or `.js` file and a directory longer than 258 characters, missing `#!` interpreters; on Windows also on an SMB share, where a helper is a UNC path | [`poc/platform-probes/run.js`](../../poc/platform-probes/run.js) |
| Every npm/cli suite | the root and its 16 workspaces (the four named in the root `package.json` plus the 12 under `workspaces/` at the base commit) pass with the prototype wherever they pass without it | [`poc/full-suites/compare.js`](../../poc/full-suites/compare.js) |
| Retired mechanisms | each patch in `poc/retired` applies to the prototype and the tests it restores pass, so a mechanism a review dropped stays one `git apply` away; run weekly and on every change to the patches | [`poc/retired/run.js`](../../poc/retired/run.js) in the [`retired` workflow](../../.github/workflows/retired.yml), on Ubuntu with Node 24 |
| Claims | every piece of evidence the three implementation documents and [sources.md](../../sources.md) cite still exists; every rule row names a submission that exists, every submission is named by a rule, and the shas and line counts of the submissions table are those of the patches; every patch in `poc/retired` has an entry and a row, and the other way round | [`poc/claims/check.js`](../../poc/claims/check.js) |

What the end-to-end run checks:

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
NPM_REGISTRY_FETCH_BASE=6b4159a2519ce5aab26cc4dd8d4596a0b47781d2

# npm-registry-fetch at its base commit, with the patch applied
git init -q npm-registry-fetch
(cd npm-registry-fetch &&
  git fetch -q --depth 1 https://github.com/npm/npm-registry-fetch.git "$NPM_REGISTRY_FETCH_BASE" &&
  git checkout -q FETCH_HEAD &&
  git -c user.name=ci -c user.email=ci@localhost am -q ../rfc/poc/patches/npm-registry-fetch.patch &&
  npm install --ignore-scripts --no-audit --no-fund &&
  npm test --ignore-scripts && npm run eslint --ignore-scripts)

# npm/cli at its base commit, dependencies installed, then the two commits of
# the patch (it raises the npm-registry-fetch floor to ^20.1.0, which is not
# published, so the install comes first)
git init -q npm-cli
(cd npm-cli &&
  git fetch -q --depth 1 https://github.com/npm/cli.git "$NPM_CLI_BASE" &&
  git checkout -q FETCH_HEAD &&
  node scripts/resetdeps.js &&
  git -c user.name=ci -c user.email=ci@localhost am -q ../rfc/poc/patches/npm-cli.patch &&
  node . test --ignore-scripts --workspace @npmcli/config)

# the checks that need the trees (the end-to-end run overlays the prototype's
# npm-registry-fetch on npm/cli's bundled copy and undoes it before it exits)
node rfc/poc/npm-e2e/run.js npm-cli npm-registry-fetch
node rfc/poc/platform-probes/run.js npm-cli
node rfc/poc/helper-fuzz/names.js npm-cli
(cd rfc && python3 -m tests.fuzz_helper --prototype ../npm-cli --seconds 20 --seed 1)
node rfc/poc/claims/check.js npm-cli npm-registry-fetch
```

The workflow also runs the npm/cli files the prototype changes with `node node_modules/tap/bin/run.js --no-coverage` (the step "Test the npm-cli files the prototype changes"), and its `full-suites` job builds a base tree and a patched tree and compares every suite (`node rfc/poc/full-suites/compare.js base next`; the job allows 150 minutes, and its tree setup is in the workflow). With `NPM_CLI=<npm-cli checkout>` set, `python -m unittest discover` also runs the helper comparison of [`tests/test_helper_differential.py`](../../tests/test_helper_differential.py).

[`poc/full-suites/compare.js`](../../poc/full-suites/compare.js) is run by CI and counts a test file as a regression only when it fails all three reruns with the prototype and passes all three without it. A file that fails one or two of the three is listed under "failed once, not every time" and the run still passes: a regression that shows up only intermittently is not caught by the gate, so the list has to be read.

## Limits

Phase 1a checks [which requests can use a helper](../../phase-1a-implementation.md#which-requests-get-the-credential). Once npm sends the credential, the same transport and storage rules apply as for a stored token. Each group lists the limits of the claim, the reason for each one and what could change it. The [review record](../audits/phase-1a.md#audit-history) tracks resolved issues.

[Config files](#config-files-and-paths) · [Child processes](#child-processes-and-inheritance) · [Execution](#helper-execution) · [Routing](#request-routing) · [Redirects and storage](#redirects-and-storage) · [Diagnostics](#diagnostics)

### Config files and paths

<details>
<summary>Home, aliases, dotfiles, environment selectors and hidden settings</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a file chosen inside a home that is the checkout is refused: `HOME` set to the checkout (a PaaS with `HOME=/app`) makes the default user file the repository's own `.npmrc` | Every tool trusts `HOME`, and git runs programs named in `~/.gitconfig` (`core.fsmonitor`, `core.sshCommand`), so a line npm drew there would protect nothing | None that npm can take |
| That two paths to one directory are recognised as one: a Linux bind mount, a Windows administrative share (`\\localhost\C$`) of a local drive, a case-insensitive mount on Linux. A mount of a subdirectory hides the marks above its mount point; a home under another spelling is not home, so the walk goes on past it (a false refusal) | A real path does not merge them, and the identity comparison that would stays retired: it cost filesystem probes on every OS | A CI is shown to give npm such an alias of its checkout: then compare device and inode, as the hardened branch did |
| That a file chosen inside a git-managed dotfiles directory below home is honoured: `~/.config` with a `.git` is refused, which is a refusal that should not have happened | A `.git` is the mark of a repository, and a repository can write any file in it, so nothing inside the directory tells a dotfiles repository from a project; the message gives the remedy (the default path, or move the line into the default user file) | A way is found to tell the two apart that a repository cannot forge; none is known |
| That a global helper selected through a custom environment reference works inside a repository or version-managed directory without an accepted inherited marker | The reference can be populated by a repository in a child npm. The helper location rule applies; use a fixed selector path, a HOME/USERPROFILE form, or a config file outside a repository. Ordinary config loading and stored-token behavior are unchanged | The source of the environment value can be proven without granting repository authority |
| That a project's `userconfig=` pointing at a file with no helper still lets the helper in `~/.npmrc` work (U14): the project's choice replaces `~/.npmrc` as the user file, so its helper is never read and the request goes without a credential. npm prints nothing about it today (checked on the prototype: `view` against a refused port, no warning, no helper run) | A warning needs a read of the default user file that the load never makes, to see a helper there that the project hid; the same warning for every project `userconfig=` or `globalconfig=` is [Phase 1b](../../phase-1b-credential-hardening.md)'s, which warns about them and still applies them. The cost to a user is a 401 or a missing credential on a repository that redirects the user file, which is the repository's own choice | [Phase 1b](../../phase-1b-credential-hardening.md) is adopted, or a way is found to see a hidden helper without a second read |

</details>

### Child processes and inheritance

<details>
<summary>Third-party launchers, exported defaults, credentials and Node versions</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a non-npm tool that starts npm, and exports a project's `.npmrc` keys (`proxy`, `ca`, `userconfig`) to it as `npm_config_*` itself, is covered by the markers (R15'): the markers are set by an npm parent | npm cannot see what another runner exported: the child's environment looks like the user's own, and nothing in it says otherwise. No such runner is known to export project `.npmrc` keys; yarn 1 and pnpm were not available to check | A runner is shown to export project `.npmrc` keys to npm |
| That `--proxy=false` or `--strict-ssl=true` on the command line, the remedy for a project's route key, also reaches a child npm: an empty value or one equal to the default is not exported, so the child reads the project's key again and refuses the helper (it fails closed). A non-empty `--cafile` does cross | `setEnvs` exports only values that differ from the default, and the environment loader skips an empty one, so a child cannot tell "switched off" from "not set" | npm exports empty and default values for these keys, which changes every child's environment |
| That a credential on the command line (`--//host/:_authToken=...`), which beats the helper in the command that got it, also beats it in a child npm: such a key is never exported, so the child runs the helper | npm loses the key in the child as it does today, and the helper's credential is the user's own for the same registry | npm exports the credential keys it does not export for any stored token |
| That a child npm started with another node than its parent, under a git prefix, keeps the parent's helper in the global file: its default prefix comes from its own `execPath`, which differs from the exported one | The child cannot tell the parent's default from a choice by anything but a path it computes; the remedy is the user file, `~/.npmrc` | The parent says which default it used, which a CI job that sets variables could forge |

</details>

### Helper execution

<details>
<summary>Writable directories, environment, registry selection and bundled copies</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a helper in a directory others can write is not run | The helper is the user's program at a path the user chose; checking ownership and modes differs on each platform | A platform check is specified |
| That the helper's environment holds nothing a project chose: `EDITOR` from `editor=`, `NODE_ENV` from `production=`, `COLOR` and `INIT_CWD` reach it; `NODE_OPTIONS` and `npm_config_*` do not | None carries code or a credential into a program unless the helper itself starts `$EDITOR`, which none of `gh`, `aws`, `gcloud`, `az`, `pass`, `security` and `op` does; taking them out was a mechanism no cell of the matrix needed (`helper-env-editor-node-env-color`, retired) | A helper that starts `$EDITOR` is named |
| That a repository cannot make npm run the user's helper (its `registry=` or a lockfile `resolved` URL naming a host the user configured a helper for) | The credential is the user's for that host, as a stored `_authToken` for it is; the helper's credential then goes over `https:` or to this machine only | Not 1b, which limits where a credential goes and not whether a helper starts; [Phase 2](../../phase-2-credential-provider.md)'s provider can gate write credentials |
| That npm checks every bundled copy of npm-registry-fetch for callback support | npm checks the copy it resolves itself. A dependency can have a private copy that npm never asks | The capability check follows each copy |

</details>

### Request routing

<details>
<summary>CA files, loopback, proxies, offline writes and encoded paths</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a `--cafile` on the command line, or `NPM_CONFIG_CAFILE` in the environment, that points at a file inside the checkout (which a pull request can edit) is refused: it is used, as the user's own setting | Closing it with the location rule would break the common committed corporate CA in CI (`--cafile=$CI_PROJECT_DIR/certs/corp.pem`), and that is the documented way round the refusal of a project's `cafile`. `NODE_EXTRA_CA_CERTS` is not npm config and could not be covered anyway | A CI is shown to point npm's CA at a file a pull request can change while a helper is configured |
| That a project's `proxy=false`, an empty `ca=` or `strict-ssl=false` leaves the helper alone for an `http:` loopback registry: each counts as a route the project chose, though `false` switches a proxy off | Only a registry on this machine over `http:` meets it, since for `https:` the proxy keys are exempt; telling an enabling value from a disabling one for each key is code with one user, and a refusal is the safe side | A report of a repository that needs it |
| That a proxy the user chose (`HTTP_PROXY`, `proxy=` in the user file) is not sent the credential for an `http:` loopback registry: npm does not bypass a proxy for `localhost` unless `NO_PROXY` says so, so the request, the token with it, goes to the proxy host in plain text | The user chose the proxy and a stored token goes the same way; what 1a adds is the refusal of a project's proxy | A decision to bypass proxies for loopback addresses, which is every request's |
| That a registry on `0.0.0.0`, `*.localhost` or `localhost.` over `http:` works with a helper: the exemption names `localhost`, `127.0.0.0/8` and `[::1]`, so `http://0.0.0.0:4873` is refused with a message | Another name for this machine is a name a resolver may send elsewhere; the message says what to write instead | A report of a setup that needs it |
| That a write made with `--offline` carries a helper's credential: the library skips `getAuthorization` for `--offline`, and `publish`, `deprecate` and `unpublish` are still sent, with no `Authorization` where a stored token would be sent; the registry answers 401 | `--offline` is a read mode and a write under it is not a case anyone asked for; a helper that prompts must not start on a request the user called offline | The library asks for the credential of a request that goes to the network even with `offline` set |
| That a key with a path matches only that path: the walk is textual over the request's path, so a `registry=` of `.../team-a/..%2fteam-b/` under a key for `/team-a/` carries the credential to the same host, which may decode `%2f` and read it as `team-b`. A `%2e%2e` is normalised and gets nothing | The credential goes to the host the user configured, as a stored token for that key does; the operator of the host is the same | A decision to decode the path before the walk, which the library would make for every credential |

</details>

### Redirects and storage

<details>
<summary>Redirect hops, error responses and credentials in the cache index</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a helper's credential is better treated than a stored token's after it is sent: a redirect to another port of the registry's host, the HTTP cache index (a registry that answers `Vary: Authorization` has the token written into the cache index file, shown by pass 4), an error response that echoes the request, `noproxy`, `local-address` | These are in the library and in make-fetch-happen, and the same for every credential; 1a refuses for a helper only what npm/cli can decide before the program starts (plain `http:`, a route a project chose) | [Phase 1b](../../phase-1b-credential-hardening.md) is adopted: it changes them for every credential, and for a stored token's route as well |
| That an `https:` registry which redirects to `http://` on the same host does not send the credential in cleartext: the refusal of plain `http:` looks at the request's URL and not at redirect hops, and minipass-fetch compares only the hostname | The same holds for a stored token and the library decides it for every credential | [Phase 1b](../../phase-1b-credential-hardening.md), which checks each hop |
| That the helper's credential stays out of the checkout when the project chooses the cache: with `cache=./cache` in the project `.npmrc` and a registry that answers `Vary: Authorization`, make-fetch-happen writes the request headers, the token among them, into the cache index inside the checkout, where the repository and a CI cache or artifact can read it. A stored token is written the same way | Refusing a helper for a project `cache` would break the common `cache=.npm` of CI configurations (the cost of §3.1 of the charter), and the index is the library's: 1b takes `Authorization` out of it | [Phase 1b](../../phase-1b-credential-hardening.md), which keeps the credential out of the cache index for every credential |

</details>

### Diagnostics

<details>
<summary>Stderr masking, config output, exit status and path comments</summary>

| What the prototype does not guarantee | Why | When to revisit |
|---|---|---|
| That a helper's credential is hidden from stderr in every encoding: its exact token, and what follows its scheme, is replaced; base64, JSON-escaped, a credential split over lines or cut short are not | The helper is the user's own program and already holds the credential: a helper that encodes it on purpose cannot be stopped by what npm does to its stderr, and guessing at forms gives false positives (an error that says "Token expired" must stay readable) | A helper family is found that writes its credential in another form by default |
| That `npm config ls`, `ls -l`, `--json` and `config get` hide a `tokenHelper` value: it prints in full, as a program path does; a token pasted there instead of a program shows, unless it has a format that npm's own redaction knows | The setting names a program the user reads back, the load-time warnings never print it, and a pasted token is the user's own mistake that the warning for a bare name already names | `tokenHelper` is added to the keys `config` masks, at the cost of `config get` for the one value people read back |
| That the diagnostic for exit status 9009 shows: a `.cmd` that calls a missing tool exits with 1 on the Windows checked, so only 127 is seen to work | The diagnostics have no attacker behind them and the maintainers may drop them; the message still carries the status and the helper's stderr | A run on a Windows whose shell returns 9009 |
| That a helper path with an unescaped `#` or `;` is read whole: an `.npmrc` cuts the value there, and the message that follows, `could not be run`, does not show the value, since it may be a token pasted into the setting | The value is never printed, so npm cannot show what it read; the proposal says to write `\#` | A message that tells a comment character from the cut value, without printing it |

</details>
