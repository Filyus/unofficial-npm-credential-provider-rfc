# Phase 2 review record

[Implementation](../../phase-2-implementation.md) · [All phases](README.md)

## Audit history

The review rounds that changed Phase 2, from the commits that closed them, and the fuzzing history. Dates are the commits'. Revisions are the proposal's own numbers.

| Round | Method | Found, and changed |
|---|---|---|
| 2026-10-15, revision 21 | a council on the end of the chain | `not-found` moves on to the next provider, as in Cargo. A global chain whose every provider declines the registry leaves it without a provider and npm acts as today, warning when that uses a stored credential; a per-registry list that declines fails. The stored credential became the entry `npm:token`; `url-not-supported` is remembered per provider and registry |
| 2026-10-15, revision 22 | a second council | no unscoped `tokenHelper`, no bare names, no early publish credential; hello `registries`, so a provider that declares them hears nothing about other registries; new operations `stage-reject` and `account` |
| 2026-10-15, revision 23 | a third council and two rounds of skeptics | account commands send `account`, reads included; `stage approve` and `reject` look the stage up under `stage-read`; `login` and `logout` travel the chain and end the way `get` ends; an OIDC exchange asks no provider; no administrator pin; global bin directories derive only from a trusted prefix |
| 2026-10-17, revision 28 | an audit council over the text | erase drops only what the provider handed out; every answer but `read` is cached bound to its operation and package; the scheme is part of the cache key; a stale 401 erases nothing new; queued requests look the cache up again; `interactive` is the TTY-and-not-CI test; `loginUrl` removed; npm/cli owns the provider process |
| 2026-10-17 | a council over the nine provider examples, 29 findings kept | a hello entry is never what is sent; the retry names the context and not the refused credential; `erase` evicts by value; error answers to `erase` have an outcome of their own, so the retry still goes out; `operationIndependent` and Basic documented |
| 2026-10-18 | fuzzing | random and hostile sessions against the reference providers; the schema, the Python model, the Rust crate and the JavaScript providers against each other; the Rust parser by coverage; a nightly run in CI. What it found is under [Differential fuzzing](#differential-fuzzing) |
| 2026-10-20 | an audit by six reading passes | a retry never hands out the credential just refused; the model refuses a request outside the hello; every provider's `erase`, `login` and `logout` answer a foreign registry |
| 2026-10-21 | a second audit by six reading passes | four decisions of the maintainer: `PATH` loses every `node_modules/.bin`; a stored credential never goes to a URL form a provider declined on a host it lists; `not-found` is remembered per provider, registry and scope; an unknown response value is read as the most cautious known one |
| 2026-10-21 | three critics, then three readers | one function for the terminal text of every provider; Verdaccio and Azure remove local credentials before revoking; the implicit `npm:token` is qualified everywhere; the GitLab and corporate-sso recipes follow the chain rules; `--offline` keeps the write's packument fetch |
| 2026-10-21 | a council of three readers: an npm maintainer, a provider author, a security reviewer | no request ids and no progress message; a line with no request outstanding is a protocol violation; the legacy fallback is dropped, so a stored credential stands behind a `not-found` only where the chain lists `npm:token`; hello `registries` stays optional; npm kills a provider when it exits with a request outstanding |
| 2026-10-21 | a review of the listed hosts | a listed `npm:token` behind a provider that declined a URL form on a host its hello lists fails, as the implicit one does; capabilities that promised nothing went |
| 2026-10-22 | the first live runs, GitLab | the first runs found a fake with no registry and wrong headers |
| 2026-10-23 | a review of sessions | what ends a session is a table in the policy; a stray line is detected and not argued away; one identity (resolved path and arguments) is one process per command; `erase` is no capability; the `get` after a stale 401 or 403 on a cache miss carries `retry` and `httpStatus` |
| 2026-10-23, round 4 | two security councils | a provider's credential gets Phase 1a's route refusals from the first release; a global-chain provider must list `registries`; `npm:token` serves only what the user stored, never a project's credential; a read never starts a login, and a lapsed one may be answered anonymously, said at `warn`; the Security model says what it protects against and what it does not, with a CI section; examples release a write in CI only where the credential is ambient; the reader rules and session-end table are framed as interoperability; two threat rows with no attacker went |

### Differential fuzzing

- The nightly of 2026-10-19 (run 39191203253, 4 503 000 messages) found one case in dispute: the request kind `"logi\n"`, which the Python model and the JavaScript providers refused and the schema accepted, because Python's `jsonschema` lets `$` match before a trailing newline. The readers were right, and the schema's pattern was tightened after it.
- Before that run, a run of 100 s covered 756 000 messages with none in dispute (measured once, not re-run by CI).
