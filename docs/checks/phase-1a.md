# Phase 1a verification

[Implementation](../../phase-1a-implementation.md) · [Test setup](../testing.md)

Commands run from the repository root unless specified otherwise.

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
- A real helper of every kind runs — `.cmd`, `.bat`, a compiled `.exe` and a `.ps1` through a `cmd` wrapper on Windows, a shebang script through `env` on POSIX — and bare `.ps1` and `.js` on Windows, a non-executable file on POSIX are refused.
- A hung helper ends the run by the deadline, and what npm spawned for it (the `.cmd` wrapper on Windows, the exec'd helper on POSIX) is gone with the helper's whole tree: the kill waits for taskkill, so it does not race the exit of npm, and the run pins the deadline and the absence of leftovers.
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
