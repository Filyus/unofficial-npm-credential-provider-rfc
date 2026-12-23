# Phase 1a pull request drafts

[Review order and patches](../phase-1a-implementation.md#submissions) · [Rule-to-test map](../phase-1a-implementation.md#rule-by-rule)

[1. Fetch callback](#1-fetch-callback) · [2. CLI integration](#2-cli-integration) · [3. Profile and diagnostics](#3-profile-and-diagnostics)

When copying a draft into an upstream PR, replace `../` in both **Context** links with `https://github.com/Filyus/unofficial-npm-credential-provider-rfc/blob/main/`.

## 1. Fetch callback

feat: add opts.getAuthorization, a callback that supplies the Authorization header

### What

Callers can pass an async `opts.getAuthorization({ regKey, uri })`. It returns an `Authorization` header value or nothing. The library looks up the same keys it would for a stored credential. It starts with the request URL, longest key first, then tries the registry's keys for a URL on the registry host, such as a tarball. The first value returned wins.

### Why

A caller that obtains a credential from a program currently has to put it into the options ahead of time. pnpm has a `tokenHelper` setting for this and npm users have asked for one. The callback lets the caller supply the credential when needed. The library runs no program and reads no new config key, so passing a project's `.npmrc` keys to the library cannot start a helper.

### How it behaves

- The callback gets first choice at each key. A stored token, `_auth` or username and password at that key ends the search, ahead of any callback for a shorter key. A client certificate and key alone do not set `Authorization`, so the search continues.
- The library sends the value as it would a stored credential, with the same transport options, `http:` behaviour and redirects. A one-time-password retry asks again.
- The library skips the callback for `offline` and `forceAuth`.
- A callback error rejects the request unchanged. A request body supplied as a promise or stream can also fail the request while the callback runs. Piping a stream into gzip waits until the callback finishes.
- An already aborted `opts.signal` skips the callback. Aborting before or during the wait rejects with `AbortError`. Settlement removes signal and stream error listeners. A late result cannot send the request or trigger callbacks for shorter keys. Work the callback already started can continue.
- `getAuth.supportsGetAuthorization` is `true` so callers can detect support.

Callers that omit the option keep their existing behaviour.

### Tests and size

`test/auth.js` adds 258 lines covering the callback arguments, key order, mTLS at a longer key, same-host and other-host tarballs, header value, errors, failing bodies, listener cleanup, `AbortSignal` before and during authorization, `offline` and `forceAuth`. The patch adds 125 lines in `lib/`, removes 13 and adds 36 in the README.

### Context

This is the library half of a proposal for a token helper in npm, written up in [Phase 1a](../phase-1a-token-helper.md#implementation). The rule table and the tests behind it are in the [implementation notes](../phase-1a-implementation.md#1-npm-registry-fetch-optsgetauthorization). I wrote it and will follow up on issues about it.

## 2. CLI integration

feat: add tokenHelper, a program that prints a registry token

**Draft.** This requires npm-registry-fetch 20.1.0 with `opts.getAuthorization`. The dependency bump to `^20.1.0` is the only release-dependent change.

### What

`//<registry>/:tokenHelper=<absolute path>` in the user or global npmrc names a program. npm runs it when it first needs a credential for that registry. A raw token becomes `Bearer <token>`. Output beginning with an auth scheme and a space supplies the header as is. npm and pnpm can share a `~/.npmrc` entry for a Bearer token on an HTTPS registry with a helper path free of spaces, dollar signs, percent signs and quotes.

### Why

A short-lived token in `.npmrc` goes stale and install scripts can read it. A helper keeps the token out of that file and can fetch a fresh one on demand. Code already running as the user can still run the helper itself.

### Which settings npm trusts

- Only user and global files can name the program. npm ignores the key with a warning in a project or workspace `.npmrc`, `publishConfig`, the environment and the command line. Registry keys must be fixed. Helper values may expand only `${HOME}` or `${USERPROFILE}`.
- A project setting `userconfig` disqualifies the user file. A project setting `globalconfig` or `prefix` disqualifies the global file. An untrusted user file cannot choose a trusted global file either.
- For a non-default file chosen on the command line or through the environment, npm looks for a `package.json` or `.git` from the file's real directory up. Either disqualifies the file. The walk stops before checking home, or continues to the root outside home. The location rule also applies to environment-derived and current-directory-relative selectors in a trusted user file.

### What a child npm inherits

- A child repeats the location check. `npm_config_token_helper_untrusted` identifies untrusted user and global files that contain a helper key. The refusal follows the file even if the child inherits a different path or runs in another checkout, such as a git dependency's clone.
- Independently, `npm_config_token_helper_project_transport` records route keys from the parent project and `npm_config_token_helper_project_env` records exact export names. When present, the exact names take precedence over the route list, even for an empty list. File and route checks both apply in the child.
- `npm_config_token_helper_globalconfig` records the actual source of a trusted global helper. A matching marker preserves a trusted user's relative choice in children and grandchildren. Explicit `--globalconfig` or `--prefix` in a child disables the marker. Ordinary npm selection can still pick the exported file. Inherited refusals still apply. Without a global helper, npm removes this marker and leaves relative file selection unchanged.

### Request checks

- A helper takes precedence over a stored token at the same key, with one warning. A credential supplied on the command line or in the environment, including an OIDC token, disables the helper for that key and leaves ordinary credential selection in place.
- A fresh helper token may have broader access than a stored token. Before consulting the cache or running the program, npm refuses plain `http:` outside loopback. It also refuses `ca`, `cafile` or `strict-ssl=false` from the project layer. Project `proxy` and `https-proxy` block an `http:` request only. For `https:` the proxy sees a CONNECT tunnel.
- The project layer includes the project `.npmrc`, untrusted user and global files, `publishConfig` routes registered by `publish` and `unpublish`, and route values an npm parent exported from its project. The error identifies the offending setting and source. Once selected, the credential travels like a stored one.

### Running the helper

- The runner takes one absolute path with no arguments. Its diagnostics never show a value that is not an existing file. On Windows `cmd.exe` runs `.cmd` and `.bat` files. npm refuses a percent sign in those paths before the shell can expand it.
- The helper starts in its own directory with stdin closed, subject to the Windows UNC exception. It has 60 seconds and 1 MiB per stream. npm removes `npm_config_*` and strips directories it prepended to `PATH` for scripts. It passes on the original `NODE_OPTIONS` only if it was set and differed from `npm_config_node_options` when npm started.
- npm caches success and failure per registry key and helper path for the process. The weekly update check skips helpers. `ETOKENHELPER` reports a failed helper's status without quoting its output. npm tries no other credential.
- `publish`, `whoami` and `get-identity` recognise a helper as a login, including matching ancestor and endpoint keys. `login` refuses and `logout` explains. `guardAccountRequests` refuses endpoint-specific helpers before they run.

### Tests and size

Unit tests cover `workspaces/config` and `test/lib`. tap enforces 100% coverage on `@npmcli/config`. Other checks include a real npm against a local registry with controls for refusals, output and route fuzzing against a model, platform probes on Linux, macOS and Windows, and comparisons of every npm/cli suite with and without the patch.

The patch adds 1177 lines and removes 15 across `lib/` and `workspaces/config/lib/`. The additions include 460 lines for the runner, 598 for config and child exports, and 2 for the update check. It also adds 96 documentation lines and 3216 lines of tests and fixtures.

### Context

The proposal is [Phase 1a](../phase-1a-token-helper.md), and the rule table with the test behind each rule is in the [implementation notes](../phase-1a-implementation.md#2-npmcli-the-token-helper). I wrote it and will follow up on issues about it.

## 3. Profile and diagnostics

feat: explain a tokenHelper in profile, on a 401 and when a helper fails to start

This follows the `tokenHelper` change. A user who gets a 401 needs to know which tool to refresh. `npm login` cannot change what a helper prints, and a bare `ENOENT` gives little help when a script fails to start.

### What

- `npm profile enable-2fa` refuses with `ETOKENHELPER` before making a request. It names the effective helper key and config source without printing the helper value. Account requests also guard against endpoint-scoped helpers.
- For a 401 where the hint finds a helper, npm names the key whose credential the registry refused. If npm sent the helper output, the user should refresh the login or cache of the tool behind it. An explicit credential may have been sent instead. The lookup stops at a longer stored credential and falls back to the main registry for same-host tarballs.
- A script with a missing `#!` interpreter names it and flags a trailing carriage return as a likely cause. Status 127 or 9009 points to a missing tool and suggests an absolute path. A `~` path points to `${HOME}`. On Windows a bare `.ps1` or `.js` file is refused with a pointer to a `.cmd` wrapper.

### Tests and size

Tests for the messages and guards add 136 lines in `test/lib/commands/profile.js`, `test/lib/utils/error-message.js`, `test/lib/utils/helper-account-context.js` and `test/lib/utils/token-helper.js`. The patch adds 118 lines in `lib/`, removes 5 and adds 4 in the docs. Behaviour without a configured helper is unchanged.

### Context

See [the proposal](../phase-1a-token-helper.md#output-and-failures) and [the follow-up notes](../phase-1a-implementation.md#3-npmcli-the-profile-guard-the-401-hint-and-the-runners-diagnostics).
