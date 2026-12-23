# Unofficial npm credential provider RFC draft

An independent proposal for letting npm get registry credentials from a user-configured program at the moment it needs them, instead of reading a long-lived secret from `.npmrc` or the environment. It builds on the [npm/rfcs#850](https://github.com/npm/rfcs/pull/850) discussion and answers [npm/cli#8141](https://github.com/npm/cli/issues/8141). It is not an accepted npm RFC.

<a name="phase-1a-tokenhelper"></a>
<a name="phase-1b-credential-hardening"></a>
<a name="phase-2-credential-provider-protocol"></a>

## Roadmap

| Phase | Proposal | Implementation status |
|---|---|---|
| 1a · token helper | [Per-registry `tokenHelper`](phase-1a-token-helper.md) | [Local prototype and three submissions](phase-1a-implementation.md). |
| 1b · credential hardening | [Transport, redirects and storage](phase-1b-credential-hardening.md) | [Design and earlier prototype evidence](phase-1b-implementation.md). |
| 2 · credential providers | [Provider RFC and protocol](phase-2-credential-provider.md) | [Submission plan and conformance prototypes](phase-2-implementation.md). |

## Review Phase 1a

Start with the [trust boundary](phase-1a-token-helper.md#trust) and [request rules](phase-1a-token-helper.md#which-requests-get-the-credential). The prototype limits where it will send a helper's credential and leaves ordinary credential handling in place. An npm and pnpm setup can share a helper that prints a Bearer token for an HTTPS registry if the path has no spaces, dollar signs, percent signs or quotes.

Review the [fetch callback](phase-1a-implementation.md#1-npm-registry-fetch-optsgetauthorization) first. The [CLI integration](phase-1a-implementation.md#2-npmcli-the-token-helper) needs its release. The [CLI follow-up](phase-1a-implementation.md#3-npmcli-the-profile-guard-the-401-hint-and-the-runners-diagnostics) covers profile handling and diagnostics. See the [prototype patches](poc/patches), [rule-to-test map](phase-1a-implementation.md#rule-by-rule) and [verification guide](docs/checks/phase-1a.md#reproducing-the-checks).

Phase 1a can ship independently of 1b. Phase 2 uses the Phase 1a fetch callback. Phase 1b proposes warnings when `strict-credentials` would change a request. The setting would be opt-in until the next major, when it would become the default. Phase 2 applies only where a user has configured a provider.

## Running the checks

See [setup, commands and skip conditions](docs/testing.md#running-the-checks). The [review index](docs/audits/README.md) links to each phase's audit history and check results.

<a name="shared-material"></a>

## Examples and sources

- [Provider examples and transcripts](examples/README.md)
- [Source claims and verification dates](sources.md)
- [Retired mechanisms and their patches](poc/retired/README.md)
- [Index for the original combined draft](rfc-credential-provider.md)

## Prior art

- [pnpm `tokenHelper`](https://pnpm.io/settings#urltokenhelper): the Phase 1a model.
- [Cargo credential provider protocol](https://doc.rust-lang.org/cargo/reference/credential-provider-protocol.html): version negotiation, JSON over stdin/stdout, cache policy, operation context, chaining.
- [Git credential helpers](https://git-scm.com/docs/gitcredentials) and [Docker credential helpers](https://docs.docker.com/reference/cli/docker/login/#credential-stores): a decade of external credential programs.
- [NuGet cross-platform plugins](https://learn.microsoft.com/en-us/nuget/reference/extensibility/nuget-cross-platform-plugins) and [authentication plugins](https://learn.microsoft.com/en-us/nuget/reference/extensibility/nuget-cross-platform-authentication-plugin): the closest prior art to Phase 2.
- [pip keyring support](https://pip.pypa.io/en/stable/topics/authentication/), [AWS SDK credential providers](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/migrate-credential-providers.html), [Azure Identity `DefaultAzureCredential`](https://learn.microsoft.com/en-us/javascript/api/%40azure/identity/defaultazurecredential): credential chains in other ecosystems.
