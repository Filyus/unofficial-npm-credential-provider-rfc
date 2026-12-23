# Phase 2 implementation

**Status.** Unlike [Phase 1a](phase-1a-implementation.md), this phase has no prototype in npm: the protocol is checked against a model of the client and against example providers.

The rules are data in [`spec/policy-v1.json`](spec/policy-v1.json). The schema, a Python model of the client, a Rust client and provider pair and the reference providers in [examples](examples/README.md) are held against them.

[Proposal](phase-2-credential-provider.md) · [Submissions](#submissions) · [Rule by rule](#rule-by-rule) · [Limits](#limits) · [Verification](#how-it-is-checked) · [Audit history](#audit-history)

## Submissions

Phase 2 is submitted in three pieces. The RFC comes first; the code waits for its acceptance, since the protocol may change in review.

| # | Repository |
|---|---|
| 1 | [npm/rfcs](#1-npmrfcs-the-credential-provider-rfc) |
| 2 | [npm-registry-fetch](#2-npm-registry-fetch-a-second-getauthorization-call-after-a-rejection) |
| 3 | [npm/cli](#3-npmcli-provider-sessions-the-chain-and-the-cache) |

### 1. npm/rfcs: the credential provider RFC

**Status.** Draft

The RFC: [phase-2-credential-provider.md](phase-2-credential-provider.md), as one file

**Dependencies and release.** Depends on [Phase 1a](phase-1a-implementation.md) being understood: it cites its trust rule and its seam. Moves on when the RFC is accepted

The text is the proposal document itself, and nothing else is submitted with it.

- **What it contains.** The protocol (configuration, messages, the four request kinds, operations, caching, the security model, the provider's lifecycle), the rationale, the prior art, the migration plan, and the open decisions for the npm maintainers. [Appendix A](phase-2-credential-provider.md#appendix-a-operations-in-detail) is normative.
- **Size.** 1012 lines of Markdown (`phase-2-credential-provider.md`, counted on 2026-10-23).
- **Proposal rules it carries.** All of them: the document is the proposal. The rules are held by the schema, the policy, the generated vectors, the Python model and the Rust pair, which the RFC links as its [conformance material](phase-2-credential-provider.md#implementation).
- **Tests that pin it.** The rows of [Rule by rule](#rule-by-rule) with Submission 1: the schema, the policy and its generated files, the vectors, and the reference providers. The rows with Submission 3 are what the Python model and the Rust client pin of the client's side.
- **How to try it.** `node examples/providers/run.js` runs every reference provider against the transcripts of its example; the commands in the [test setup](docs/testing.md#running-the-checks) run the rest.
- **Before it is opened.** The document links this repository's files (the schema, the vectors, the examples, Phase 1a) relatively; they are made absolute when it is copied to npm/rfcs, which takes one file.

#### Pull request text

```markdown
RFC: a credential provider protocol for npm

## Summary

`credentialProvider` configures a program that npm keeps running for one command and talks to over a small versioned JSON protocol on stdin and stdout, modelled on Cargo's credential providers. npm says which registry, package and npm action it needs a credential for. The provider answers with the credential and how long to cache it, and is told when the registry rejects it. Providers chain, and `npm login` and `npm logout` are delegated along the chain.

## Why

A registry credential in `.npmrc` or in the environment is a standing secret that every install script can read, while registries already issue short-lived, action-scoped credentials. A per-registry token helper, as pnpm has, is the first step and is proposed separately; it cannot say which package or action a token is for, how long it lives, or be told that the registry refused it. This protocol can, so that a provider can hand out a token that reads, one that stages a version and one that publishes.

## What the RFC covers

- Configuration, which only the user's and the global npm config may set.
- The messages: `get`, `erase`, `login`, `logout`, the cache policy and the errors, with a JSON Schema for each.
- Twelve npm actions as operations, so a registry can scope a token to the action.
- The chain, the end of the chain, and what a stored credential does behind it.
- The security model and the threat model.

## Open decisions

Two decisions the maintainers may want to take differently, each of which would make the protocol smaller: shipping the global chain in version 1, and the size of the operation catalogue. The document says what the smaller alternative is for each.

## Conformance material

The schema, the rules as data, generated test vectors, an executable Python model of the client, a Rust client and provider pair, and nine reference providers with transcripts live in the [RFC repository](https://github.com/Filyus/unofficial-npm-credential-provider-rfc/blob/main/phase-2-implementation.md#how-it-is-checked), so npm and third-party providers can be tested against the same cases. The rule-by-rule table, with the test behind each rule, is in the [implementation notes](https://github.com/Filyus/unofficial-npm-credential-provider-rfc/blob/main/phase-2-implementation.md#rule-by-rule).
```

### 2. npm-registry-fetch: a second `getAuthorization` call after a rejection

**Status.** Design only

A second `opts.getAuthorization` call after a 401 or 403, carrying `{ regKey, uri, rejected: { status, challenges } }`

**Dependencies and release.** Depends on 1 accepted and on [Phase 1a submission 1](phase-1a-implementation.md#1-npm-registry-fetch-optsgetauthorization) released. Moves on when it is released

The library half of the retry; nothing of it is written.

- **What it will contain.** After a 401 or 403, the library calls `opts.getAuthorization` again with `{ regKey, uri, rejected: { status, challenges } }`, and sends the request once more with the value it returns, if any. The [Phase 1a Implementation section](phase-1a-token-helper.md#implementation) describes how Phase 2 uses the seam. The Phase 1a runner returns `undefined` for such a call, so a helper's rejected token is not sent again.
- **Size.** Not yet written.
- **Proposal rules it carries.** The one retry after a rejection and what the retry carries: [`erase`](phase-2-credential-provider.md#erase-a-credential-was-rejected) and the stale-answer rules.
- **Tests that pin it.** None in the library yet. The Python model and the Rust client pin the retry as rows of [Rule by rule](#rule-by-rule) with Submission 2.
- **How to try it.** Not yet possible.

#### Pull request text

Design only: text written when submission 1 is accepted, because the shape of the second call follows what the RFC settles.

### 3. npm/cli: provider sessions, the chain and the cache

**Status.** Design only

Provider sessions, the chain, the cache, `login` and `logout` delegation

**Dependencies and release.** Depends on 1 accepted and on 2 released

The client half; nothing of it is written.

- **What it will contain.** `@npmcli/config` gains the `credentialProvider` keys, filtered as the trust rule requires. A session object per provider, owned by npm/cli, which spawns the process on first use and ends it with the command. The chain, the cache, the operation each command sends, and `login` and `logout` delegated along the chain. The [Implementation section](phase-2-credential-provider.md#implementation) of the RFC describes one way to do it.
- **Size.** Not yet written.
- **Proposal rules it carries.** Sessions, chaining, caching and operations: [Detailed Explanation](phase-2-credential-provider.md#detailed-explanation), sections 1 to 7.
- **Tests that pin it.** None in npm yet. The rows of [Rule by rule](#rule-by-rule) with Submission 3 are pinned in the Python model and the Rust client, which show the rule and not that npm follows it ([Limits](#limits)).
- **How to try it.** Not yet possible; the reference providers can be run against the Python model and the Rust client.

#### Pull request text

Design only: text written when submission 1 is accepted and 2 is released.

## Rule by rule

Each index links to a rule of Phase 2 and what backs it. The Submission column holds the number of the submission in the [table above](#submissions) that carries it: 1 where the rule is the protocol text itself and is held by the schema, the policy and the reference providers, 2 for the call after a rejection, 3 for what an npm client does; two numbers where a rule is split between them.

The evidence is written as `kind: text`: `spec` is a key of the policy; `py` a test module in [`tests/`](tests), or `module.test_name` or `module.Class.test_name` for a test in it; `js` a test title in [`examples/providers/*.test.js`](examples/providers); `rs` a Rust test function under [`poc/rust/crates`](poc/rust/crates). [`poc/claims/check.js`](poc/claims/check.js) confirms in CI that each one still exists. A bare `py` module name proves only that the file exists, and finding a test does not show that it asserts what the rule says. Read the cited test to check that. Evidence given as a link to a file is not looked up.

### Handshake and sessions

| Rule | Submission |
|---|---|
| [Hello and readiness](#hello-and-readiness) | 3 |
| [Protocol version mismatch](#protocol-version-mismatch) | 3 |
| [Line size and launch](#line-size-and-launch) | 1 |
| [One command per session](#one-command-per-session) | 1 |
| [Sequential requests](#sequential-requests) | 1 |
| [Stray lines](#stray-lines) | 3 |
| [Process identity](#process-identity) | 3 |
| [Session failures](#session-failures) | 3 |
| [Repeated failures](#repeated-failures) | 3 |
| [Timeouts](#timeouts) | 3 |
| [Session reuse](#session-reuse) | 3 |

#### Hello and readiness

**Submission 3.** A valid hello moves the client to ready and its capabilities are recorded; a malformed hello or malformed capabilities fail the client; a close before ready is a violation

**Evidence**

- `py: test_handshake_and_transcripts.test_valid_hello_moves_client_to_ready`
- `py: test_handshake_and_transcripts.test_hello_capabilities_are_recorded`
- `py: test_handshake_and_transcripts.test_malformed_hello_is_rejected`
- `py: test_handshake_and_transcripts.test_malformed_hello_capabilities_are_rejected`
- `py: test_handshake_and_transcripts.test_close_before_ready_is_rejected`
- `py: test_handshake_and_transcripts.test_a_hello_follows_the_schema_in_what_fuzzing_found_unclear`
- `py: test_model_schema_agreement.test_failed_hello_leaves_client_failed`
- `py: test_generated_vectors.test_generated_hello_vectors_match_python_model`

#### Protocol version mismatch

**Submission 3.** A provider that shares no protocol version with npm is terminated and the request fails, naming it, in either kind of chain; a listed `npm:token` behind it is not reached

**Evidence**

- `spec: noCommonVersion`
- `py: test_handshake_and_transcripts.test_version_mismatch_fails_closed_when_provider_configured`
- `py: test_chain_policy.test_no_common_version`
- `py: test_subprocess_provider.test_mock_provider_version_mismatch_fails_closed`
- `rs: client_fails_closed_on_version_mismatch`

#### Line size and launch

**Submission 1.** Every peer accepts lines up to 1 MiB; `interactive` is the TTY-and-no-CI test; a provider is started with `--npm-credential-provider` before its arguments

**Evidence.** `spec: lineSizeMinimum`, `spec: interactiveRule`, `spec: sentinelArgument`, [`poc/rust/crates/mock-client/tests/exchange.rs`](poc/rust/crates/mock-client/tests/exchange.rs)

#### One command per session

**Submission 1.** A provider process serves one npm command: the requests of a transcript name the same `command`, and the pages show only messages their transcripts hold, in order, from a transcript linked in the section

**Evidence**

- `py: test_handshake_and_transcripts.TranscriptTests.test_a_session_serves_one_npm_command`
- `py: test_examples.ExampleTranscriptTests.test_every_example_transcript_is_valid`
- `py: test_examples.PagesAndTranscriptsTests.test_every_json_block_a_page_shows_is_part_of_a_transcript_linked_in_its_section`

#### Sequential requests

**Submission 1.** Requests in a session are strictly sequential, with no request id, and a provider writes exactly one line per request and nothing else on stdout: the protocol's rule, which the schema carries by defining no id member (unknown members are allowed and ignored). The client can detect one breach, a line that arrives while no request is outstanding, which [Stray lines](#stray-lines) pins; a line written after the next request was sent cannot be told from its answer

**Evidence.** [`poc/rust/crates/mock-client/tests/exchange.rs`](poc/rust/crates/mock-client/tests/exchange.rs) (`one_session_serves_sequential_requests_from_one_process`): the Rust client sends two requests, one after the other, to one provider process, which answers `token-1` and then `token-2` and ends when stdin closes. It does not show that a second request is never outstanding, nor that an id is absent

#### Stray lines

**Submission 3.** A line that arrives while no request is outstanding is a stray line: the session ends and the provider is killed, and npm warns naming it; a line written after the next request was sent is taken for its answer, which a test shows as the limit. A blank line, a byte order mark before the first line and a carriage return before the newline are no stray lines, and no diagnostic quotes a stray, malformed or oversized line, only its length

**Evidence.** `py: test_handshake_and_transcripts.TranscriptTests.test_a_line_with_no_request_outstanding_is_a_protocol_violation`, `py: test_session_ends.ProviderLineTests.test_a_line_while_no_request_is_outstanding_is_a_stray_line`, `py: test_session_ends.ProviderLineTests.test_a_blank_line_is_ignored_and_is_no_stray_line`, `py: test_session_ends.ProviderLineTests.test_a_byte_order_mark_before_the_first_line_is_skipped`, `py: test_session_ends.ProviderLineTests.test_a_byte_order_mark_anywhere_else_is_not_json`, `py: test_session_ends.ProviderLineTests.test_a_carriage_return_before_the_newline_is_trailing_whitespace`, `py: test_session_ends.ProviderLineTests.test_no_diagnostic_quotes_the_line`, [`poc/rust/crates/mock-client/tests/exchange.rs`](poc/rust/crates/mock-client/tests/exchange.rs) (`rs: a_line_that_arrives_while_no_request_is_outstanding_ends_the_session`: the line is seen by `watch_idle`, which waits for it as npm's always-listening reader would, not after a fixed sleep; `rs: a_stray_line_that_has_arrived_by_the_next_request_fails_it`; `rs: a_line_written_after_the_next_request_was_sent_is_taken_for_its_answer`: the limit; `rs: a_byte_order_mark_carriage_returns_and_blank_lines_are_no_stray_lines`; `rs: a_line_that_is_not_a_message_is_reported_by_its_length_and_never_quoted`), `rs: a_byte_order_mark_before_the_first_line_of_a_provider_is_skipped`, `rs: a_carriage_return_ends_a_line_as_trailing_whitespace`, `rs: a_malformed_line_is_reported_by_its_length_and_never_quoted`

#### Process identity

**Submission 3.** A provider is identified by its resolved executable path and arguments; one identity is one process per command, whether the global chain or several per-registry lists name it, and each identity has its own limit

**Evidence**

- `py: test_session_ends.ProviderIdentityTests.test_one_identity_is_one_process_whichever_lists_name_it`
- `py: test_session_ends.ProviderIdentityTests.test_a_different_path_or_argument_is_another_provider`
- `py: test_session_ends.ProviderIdentityTests.test_each_identity_has_its_own_limit`

#### Session failures

**Submission 3.** What ends a session: a timeout, an exit with a request outstanding, an oversized line and a malformed message fail the request and end the session, the next request starts a new process and each counts toward the limit of two; a stray line ends the session, is warned about and counts; an exit while idle does not count; a failed hello skips the provider for the command; an `Err` answer leaves the session alone; the spec's table is the policy's

**Evidence.** `spec: sessionEnds`, `spec: failedSessionsBeforeNoRestart`, `py: test_session_ends.SessionEndTableTests.test_the_policys_table_is_the_decided_one`, `py: test_session_ends.SessionEndTableTests.test_the_specs_table_is_the_policys`, `py: test_session_ends.ProviderSessionStateTests.test_a_cause_that_counts_fails_the_request_ends_the_session_and_the_next_request_starts_a_new_one`, `py: test_session_ends.ProviderSessionStateTests.test_twice_is_enough_whatever_the_causes`, `py: test_session_ends.ProviderSessionStateTests.test_a_stray_line_is_warned_about_by_name_counted_and_replaced`, `py: test_session_ends.ProviderSessionStateTests.test_a_provider_that_exits_while_idle_is_no_failure_however_often`, `py: test_session_ends.ProviderSessionStateTests.test_a_failed_hello_skips_the_provider_for_the_rest_of_the_command`, `py: test_session_ends.ProviderSessionStateTests.test_an_error_answer_fails_its_request_and_leaves_the_session_alone`, [`poc/rust/crates/mock-client/tests/session_ends.rs`](poc/rust/crates/mock-client/tests/session_ends.rs) (`rs: every_cause_does_what_the_policy_table_says`: one case per cause of the generated table, against `ProviderSupervisor`; `rs: a_stray_line_is_warned_about_by_name_and_fails_no_request`; `rs: a_provider_that_exits_while_idle_is_no_failure_however_often`; `rs: the_limit_counts_every_failing_cause_together`; `rs: an_idle_exit_does_not_use_up_a_count_a_failure_needs`; `rs: a_wrong_kind_in_an_answer_ends_the_session_and_counts`; `rs: a_skipped_provider_is_never_started_again`; `rs: a_provider_that_cannot_be_started_is_skipped_too`; `rs: an_error_answer_leaves_the_session_for_the_next_request`)

#### Repeated failures

**Submission 3.** A provider killed twice for a timeout, at hello or during a request, is not started again; queued requests fail, the cache stays (the other causes that count are in [Session failures](#session-failures))

**Evidence.** `spec: failedSessionsBeforeNoRestart`, `py: test_phase2_rules.SessionTests.test_killed_twice_for_a_timeout_is_not_started_again`, [`poc/rust/crates/mock-client/tests/timeouts.rs`](poc/rust/crates/mock-client/tests/timeouts.rs) (the restart rule; the Rust client keeps no cache)

#### Timeouts

**Submission 3.** Timeouts: get 30 s, interactive get 5 min, erase 10 s, login 5 min, logout 30 s, hello 10 s

**Evidence.** `spec: getInteractive`, `py: test_forward_compat_and_timeouts`, [`poc/rust/crates/mock-client/tests/timeouts.rs`](poc/rust/crates/mock-client/tests/timeouts.rs) (the Rust client kills a provider past the limit)

#### Session reuse

**Submission 3.** Session reuse: 118 µs per lookup against 10.3 ms per fresh process (instant mock)

**Evidence.** [`poc/rust/crates/mock-client/examples/round_trip.rs`](poc/rust/crates/mock-client/examples/round_trip.rs), measured once, recorded 2026-10-15, in a run of 7 rotated rounds, not re-run by CI

### Request and response schema

| Rule | Submission |
|---|---|
| [Protocol enums](#protocol-enums) | 1 |
| [Unknown kinds and operations](#unknown-kinds-and-operations) | 1 |
| [Unknown response values](#unknown-response-values) | 3 |
| [Request fields](#request-fields) | 1 |
| [Operation mapping](#operation-mapping) | 1 |
| [Response shape](#response-shape) | 3 |
| [Schema and generated vectors](#schema-and-generated-vectors) | 1 |
| [Policy and schema agreement](#policy-and-schema-agreement) | 1 |
| [Message validation](#message-validation) | 1 |
| [Cross-implementation agreement](#cross-implementation-agreement) | 1 |
| [Malformed requests](#malformed-requests) | 1 |

#### Protocol enums

**Submission 1.** Request kinds, operations, cache policies, granularities, error kinds

**Evidence**

- `spec: requestKinds`
- `spec: operations`
- `spec: cachePolicies`
- `spec: granularities`
- `spec: errorKinds`
- `py: test_spec_consistency`

#### Unknown kinds and operations

**Submission 1.** Unknown kinds and operations answered with `operation-not-supported`

**Evidence**

- `spec: unknownRequestKind`
- `py: test_forward_compat_and_timeouts`

#### Unknown response values

**Submission 3.** An unknown value of a known response field is read as the most cautious known one (`Err.kind` as `other`, `cache` as `never`, `granularity` as `package`), an unknown `auth.type` fails the request as an `other` answer, and the schema accepts any lowercase identifier there; a value that is no identifier is malformed

**Evidence.** `spec: unknownErrorKind`, `spec: unknownCache`, `spec: unknownGranularity`, `spec: unknownAuthType`, `py: test_forward_compat_and_timeouts`, `py: test_model_schema_agreement`, [`poc/rust/crates/protocol/src/lib.rs`](poc/rust/crates/protocol/src/lib.rs) (`rs: an_unknown_error_kind_is_read_as_other`), [`poc/rust/crates/mock-client/tests/exchange.rs`](poc/rust/crates/mock-client/tests/exchange.rs) (`rs: an_unknown_auth_type_fails_the_request_as_other`)

#### Request fields

**Submission 1.** A `get` carries `registry`, `operation` and a boolean `interactive`; every request carries `registry`; `publish`, `stage` and `stage-reject` carry `version`; a request with `retry` carries a valid `httpStatus`; `authChallenges` are strings; a member that is present has its type, `null` included

**Evidence**

- `spec: operationsRequiringVersion`
- `py: test_request_validation.test_registry_is_required`
- `py: test_request_validation.test_get_requires_operation`
- `py: test_request_validation.test_get_requires_interactive_boolean`
- `py: test_request_validation.test_publish_and_stage_require_version`
- `py: test_spec_consistency.test_operations_requiring_version_match_schema`
- `py: test_request_validation.test_retry_requires_http_status`
- `py: test_request_validation.test_http_status_must_be_valid_http_status`
- `py: test_request_validation.test_auth_challenges_must_be_strings`
- `py: test_request_validation.test_a_field_that_is_present_has_its_type_even_when_it_is_null`

#### Operation mapping

**Submission 1.** Every npm action is a known operation, `access`, `trust` and `account` (which cover reads) included; an operation or a request kind that npm does not know, a removed kind among them, is well-formed and left to the provider, which answers `operation-not-supported`; `command` is informational, so an unlisted one is accepted; unknown members are ignored

**Evidence**

- `py: test_request_validation.test_every_npm_action_is_a_known_operation`
- `py: test_request_validation.test_unknown_operation_is_well_formed_and_left_to_the_provider`
- `py: test_request_validation.test_unknown_kind_is_well_formed_and_left_to_the_provider`
- `py: test_request_validation.test_unlisted_command_is_accepted_because_command_is_informational`
- `py: test_request_validation.test_unknown_request_fields_are_ignored`

#### Response shape

**Submission 3.** An answer holds exactly one of `Ok` and `Err`; `Ok` is an object with the `kind` of its request; a `bearer` answer has a token and a `basic` one a username and password; a missing `expiresAt`, a `cache`, `granularity` or `operationIndependent` of the wrong type are refused; an `Err` is an object; unknown members are ignored

**Evidence**

- `py: test_response_validation.test_response_must_contain_exactly_one_ok_or_err`
- `py: test_response_validation.test_ok_must_be_object`
- `py: test_response_validation.test_ok_kind_is_required`
- `py: test_response_validation.test_ok_kind_must_match_the_request`
- `py: test_response_validation.test_bearer_auth_requires_token`
- `py: test_response_validation.test_basic_auth_requires_username_and_password`
- `py: test_cache_policy.test_cache_expires_requires_expires_at`
- `py: test_cache_policy.test_a_cache_policy_that_is_not_a_name_is_rejected`
- `py: test_cache_policy.test_a_granularity_that_is_not_a_name_is_rejected`
- `py: test_cache_policy.test_operation_independent_must_be_boolean`
- `py: test_error_policy.test_err_must_be_object`
- `py: test_response_validation.test_unknown_ok_fields_are_ignored`

#### Schema and generated vectors

**Submission 1.** The schema file is valid draft 2020-12 JSON Schema; the generated positive and negative vectors validate against it when `jsonschema` is installed and are judged alike by the Python model

**Evidence**

- `py: test_json_schema.test_schema_file_is_valid_json_and_names_protocol_version`
- `py: test_json_schema.test_jsonschema_validates_positive_and_negative_examples_when_available`
- `py: test_generated_vectors.test_generated_valid_request_vectors_match_python_model`
- `py: test_generated_vectors.test_generated_invalid_request_vectors_match_python_model`

#### Policy and schema agreement

**Submission 1.** The schema's enums, the operations that require `version`, the hello capabilities, the policy values and the Python model's constants stay in sync; the generated Python and Rust constants, the policy summary and the vectors are fresh relative to the policy

**Evidence**

- `py: test_spec_consistency`
- `py: test_codegen.test_generated_files_are_fresh`

#### Message validation

**Submission 1.** Messages agree with the JSON schema

**Evidence**

- `py: test_model_schema_agreement.test_schema_and_model_agree_on_rejected_cases`
- `py: test_model_schema_agreement.test_schema_and_model_agree_on_accepted_cases`
- `py: test_model_schema_agreement.test_every_valid_vector_is_accepted`
- `py: test_model_schema_agreement.test_every_invalid_vector_is_rejected`
- `py: test_json_schema.test_jsonschema_validates_positive_and_negative_examples_when_available`

#### Cross-implementation agreement

**Submission 1.** The schema, the Python model and the Rust crate agree on which hellos, requests and responses are acceptable, and the JavaScript providers on which requests are (the only messages they read): types of present members, `null`, integers however written and up to 2^53 - 1, numbers beyond a double, lone surrogates, trailing whitespace, unknown members, an envelope with both or neither of Ok and Err

**Evidence.** [`tests/test_differential.py`](tests/test_differential.py) (fixed seeds), [`tests/fuzz_messages.py`](tests/fuzz_messages.py) for as long as asked, which is what the nightly `fuzz` workflow does for 600 s. The nightly of 2026-10-19 found one case in dispute. The schema's pattern was tightened after it ([note](docs/audits/phase-2.md#differential-fuzzing)). The Rust side is pinned in `poc/rust/crates/protocol/src/lib.rs`, each test seen to fail when its fix was taken out

#### Malformed requests

**Submission 1.** A line that is not a request (not UTF-8, not JSON, not an object, against the schema, over the size limit) is answered with one `Err`, never `Ok`; a valid request near the limit is served; the session goes on and ends cleanly

**Evidence.** [`tests/test_provider_hostile.py`](tests/test_provider_hostile.py), run for longer by [`tests/fuzz_providers.py`](tests/fuzz_providers.py); each hardening in `examples/providers/lib/protocol.js` was seen to fail the fuzz when removed

### Errors and the chain

| Rule | Submission |
|---|---|
| [Errors during erase](#errors-during-erase) | 3 |
| [Declining an operation](#declining-an-operation) | 3 |
| [Chain and fallback](#chain-and-fallback) | 3 |
| [Remembering not-found](#remembering-not-found) | 3 |
| [Fallback cases](#fallback-cases) | 3 |
| [Login logout and OIDC](#login-logout-and-oidc) | 3 |
| [Provider sources](#provider-sources) | 3 |

#### Errors during erase

**Submission 3.** An error answer to `erase` lets the retry go out (`other` warns, the rest are ignored); an error answer to any other request fails that request and the session goes on; `url-not-supported` and `not-found` first let the chain move to the next provider

**Evidence.** `spec: errors`, `py: test_spec_consistency`, `py: test_handshake_and_transcripts`, [`poc/rust/crates/mock-client/src/lib.rs`](poc/rust/crates/mock-client/src/lib.rs) (`rs: an_error_answer_to_erase_still_lets_the_retry_go_out`)

#### Declining an operation

**Submission 3.** `url-not-supported` and `not-found` move on to the next provider whatever the config; `operation-not-supported` and `other` fail the request

**Evidence**

- `py: test_error_policy.test_url_not_supported_tries_next_provider`
- `py: test_error_policy.test_not_found_moves_on_to_the_next_provider_whatever_the_config`
- `py: test_error_policy.test_operation_not_supported_fails_for_every_kind`
- `py: test_error_policy.test_other_error_fails`

#### Chain and fallback

**Submission 3.** Chain: `not-found` moves on; a global chain that declines falls back to the stored credential `npm:token` may serve, with no warning, a per-registry list fails; after a `not-found` only a listed `npm:token` serves a stored credential, and a version mismatch fails; `npm:token`; `url-not-supported` remembered per provider and registry, `not-found` per provider, registry and scope

**Evidence**

- `spec: globalChainAllUrlNotSupported`
- `spec: storedCredentialEntry`
- `spec: urlNotSupportedRemembered`
- `spec: notFoundRemembered`
- `py: test_chain_policy`
- `py: test_phase2_rules`

#### Remembering not-found

**Submission 3.** A `not-found` is remembered per provider, registry and scope and not by operation, which holds because one command carries one operation; the one exception is a `not-found` answered to the `stage-read` lookup of `stage approve` and `reject`, which is not remembered, so the write's `get` reaches the provider; a provider that issues credentials per package therefore never answers `not-found`

**Evidence**

- `py: test_phase2_rules.NotFoundMemoTests.test_a_provider_that_holds_one_scope_is_asked_once_per_other_scope`
- `py: test_phase2_rules.NotFoundMemoTests.test_a_not_found_for_the_stage_read_lookup_is_not_remembered_so_the_write_is_asked`

#### Fallback cases

**Submission 3.** Every `fallback` key of the policy has a case: no provider configured; a global chain that declines (the stored credential `npm:token` may serve, else anonymous); a per-registry list that declines (fails, and warns about a stored credential it ignores); `not-found` at the end (fails unless `npm:token` is listed); a listed `npm:token` behind a provider that declined a form on a host its hello lists (fails); a version mismatch; any other failure

**Evidence**

- `spec: fallback`
- `py: test_chain_policy.test_no_provider_configured`
- `py: test_chain_policy.test_global_chain_that_declines_the_registry`
- `py: test_chain_policy.test_per_registry_list_that_declines_the_registry`
- `py: test_chain_policy.test_per_registry_list_warns_about_a_stored_credential_it_ignores`
- `py: test_chain_policy.test_not_found_at_the_end`
- `py: test_chain_policy.test_no_common_version`
- `py: test_chain_policy.test_any_other_failure_stops_the_chain`
- `py: test_chain_policy.test_listed_npm_token_is_used_where_it_stands_without_a_warning`
- `py: test_chain_policy.test_listed_stored_credential_on_listed_host`
- `py: test_chain_policy.test_a_declined_registry_is_asked_once_per_provider`

#### Login logout and OIDC

**Submission 3.** Login and logout end the way `get` ends; an OIDC token asks no provider; the one-time-password classification; a `stage-read` answer never serves the write

**Evidence**

- `spec: loginAndLogout`
- `spec: oidcExchangedToken`
- `spec: operationBoundExcept`
- `py: test_chain_rules`
- `py: test_chain_rules.test_login_ends_the_way_get_ends`
- `py: test_chain_rules.test_login_never_stores_a_token_get_would_not_send`
- `py: test_chain_rules.test_an_exchanged_token_asks_no_provider_and_warns_about_nothing`
- `py: test_chain_rules.OtpClassificationTests.test_cases`
- `py: test_chain_rules.test_a_stage_read_answer_never_serves_the_write`

#### Provider sources

**Submission 3.** A provider is found only in the user and global config, as a built-in, an absolute path or a global bin directory: project config, workspace config, a project `node_modules`, the current directory and `PATH`-like locations give none, and a name in two npm-managed global bin directories, like a missing provider, fails closed

**Evidence**

- `spec: resolution`
- `py: test_resolution_policy.test_project_config_cannot_enable_provider`
- `py: test_resolution_policy.test_workspace_config_cannot_enable_provider`
- `py: test_resolution_policy.test_user_config_can_resolve_global_provider_name`
- `py: test_resolution_policy.test_global_config_can_resolve_builtin_provider_name`
- `py: test_resolution_policy.test_absolute_path_can_be_resolved_from_user_config`
- `py: test_resolution_policy.test_project_node_modules_cannot_shadow_global_provider`
- `py: test_resolution_policy.test_current_directory_provider_is_ignored`
- `py: test_resolution_policy.test_path_like_location_is_ignored`
- `py: test_resolution_policy.test_ambiguous_trusted_provider_fails_closed`
- `py: test_resolution_policy.test_missing_provider_fails_closed`

### Cache and rejection

| Rule | Submission |
|---|---|
| [Cache isolation](#cache-isolation) | 3 |
| [Operation independence](#operation-independence) | 3 |
| [Cache granularity](#cache-granularity) | 3 |
| [Rejection and eviction](#rejection-and-eviction) | 3 |
| [Already replaced credentials](#already-replaced-credentials) | 2, 3 |
| [Erase requests](#erase-requests) | 1 |
| [Stale rejection and retry](#stale-rejection-and-retry) | 2, 3 |

#### Cache isolation

**Submission 3.** Any answer but `read` is cached bound to its operation and package, so a workspace publish asks once per package; the scheme is part of the cache key; queued requests look the cache up again; a field the request did not carry is part of the key as absent

**Evidence**

- `spec: operationBoundExcept`
- `spec: schemeInKey`
- `py: test_phase2_rules`

#### Operation independence

**Submission 3.** An answer that leaves `operationIndependent` out serves only the operation it was issued for (the default is `false`), so a `read` answer never serves a later write's lookup; `true` serves every operation

**Evidence**

- `spec: operationIndependentDefault`
- `py: test_cache_policy.CacheLookupTests.test_a_read_answer_without_operation_independent_serves_no_other_operation`
- `py: test_cache_policy.CacheLookupTests.test_a_read_answer_with_operation_independent_true_serves_another_operation`
- `rs: an_answer_without_operation_independent_serves_only_its_own_operation`

#### Cache granularity

**Submission 3.** A credential is cached by the granularity the answer names (`registry`, `scope` or `package`) and the policy `cache` (`never` stores nothing, `session` and `expires` store; `expires` stores the expiry); a lookup takes the most specific entry first and an operation-bound entry before an operation-independent one at the same level; a scope's token does not serve another scope; a `stage` or `stage-read` answer never serves `publish` or `stage-reject`; an entry stops matching inside the expiry margin and an expired one falls back to a live broader one; a package named like an operation does not collide with it

**Evidence**

- `py: test_cache_policy.test_registry_granularity_uses_registry_key`
- `py: test_cache_policy.test_scope_granularity_uses_registry_and_scope_key`
- `py: test_cache_policy.test_package_granularity_uses_registry_scope_and_package_key`
- `py: test_cache_policy.test_cache_never_does_not_store_token`
- `py: test_cache_policy.test_cache_expires_stores_expiration`
- `py: test_cache_policy.test_default_cache_is_session_and_default_granularity_is_registry`
- `py: test_cache_policy.test_most_specific_entry_wins`
- `py: test_cache_policy.test_scope_token_does_not_serve_another_scope`
- `py: test_cache_policy.test_operation_bound_token_wins_over_independent_one_at_the_same_level`
- `py: test_cache_policy.test_stage_token_does_not_serve_publish`
- `py: test_cache_policy.test_expiring_token_stops_matching_inside_the_margin`
- `py: test_cache_policy.test_expired_specific_token_falls_back_to_a_live_broader_one`
- `py: test_cache_policy.test_package_named_like_an_operation_does_not_collide`

#### Rejection and eviction

**Submission 3.** A rejected credential is evicted by value, at every granularity, before the retry

**Evidence**

- `py: test_cache_policy.RejectedCredentialTests.test_every_entry_that_served_the_credential_is_evicted_at_every_level`
- `py: test_cache_policy.RejectedCredentialTests.test_retry_returning_a_coarser_token_is_what_later_lookups_find`
- `py: test_handshake_and_transcripts.TranscriptTests.test_erase_then_retry_transcript_replaces_the_rejected_token`
- `py: test_handshake_and_transcripts.TranscriptTests.test_retry_returning_a_coarser_granularity_leaves_no_trace_of_the_rejected_token`

#### Already replaced credentials

**Submission 2, 3.** A 401 or 403 on an answer already erased or replaced sends no erase, and the request goes again with what the cache holds; on a cache miss the `get` that follows is the one retry and carries `retry: true`, the `httpStatus` of the stale rejection and its challenges, like the retry after an erase, so a provider never re-issues the token it was told was refused

**Evidence**

- `py: test_phase2_rules.RejectionTests.test_a_stale_rejection_on_a_cache_miss_sends_the_retry_get_not_a_plain_one`
- `py: test_phase2_rules.RejectionTests.test_a_stale_rejection_on_a_cache_hit_sends_no_request_to_the_provider`
- `py: test_phase2_rules.RejectionTests.test_a_rejection_that_is_not_stale_has_no_stale_path`
- `py: test_phase2_rules.RejectionTests.test_the_retry_names_the_context_the_status_and_the_challenges`
- `py: test_phase2_rules.RejectionTests.test_a_stale_401_erases_nothing_new`

#### Erase requests

**Submission 1.** npm always sends `erase`: there is no `erase` capability, a hello that lists the name lists an unknown capability, and a provider with nothing to erase answers `Ok`; the capabilities of version 1 are `login` and `logout`

**Evidence**

- `spec: capabilities`
- `py: test_cache_policy.RejectedCredentialTests.test_erase_is_sent_whatever_the_hello_says`
- `py: test_handshake_and_transcripts.HandshakeTests.test_hello_capabilities_are_recorded`
- `py: test_spec_consistency.SpecConsistencyTests.test_capabilities_match_policy_and_python_model`

#### Stale rejection and retry

**Submission 2, 3.** A request is tied to the answer it carried, so a stale 401 erases nothing new; erase carries `version` and `granularity`, cached or not; a 401 on the retried credential erases without retrying; a 403 retry answer replaces the refused credential; a 403 retry follows no erase, and a request gets one retry

**Evidence**

- `spec: rejection`
- `py: test_phase2_rules`
- `py: test_cache_policy`

### Hello `registries` and registry matching

| Rule | Submission |
|---|---|
| [Declining an unlisted registry](#declining-an-unlisted-registry) | 3 |
| [Registry matching](#registry-matching) | 3 |

#### Declining an unlisted registry

**Submission 3.** Hello `registries`: a registry outside the list is declined without a message, `http:` is not covered by an `https:` entry, an empty list serves none; a global chain that declined a registry on a host some hello lists, in any form, sends no stored credential and fails, naming the provider and the forms it lists, and so does a listed `npm:token` behind a provider that declined such a form (and only there: not before the provider, not behind a `not-found`); there is no fallback warning, since every provider of the global chain lists its registries and none stands behind a host none lists

**Evidence.** `spec: globalChainAllUrlNotSupportedOnListedHost`, `spec: listedStoredCredentialOnListedHost`, `py: test_phase2_rules.HelloRegistriesTests.test_the_fallback_after_a_global_chain_is_never_warned_about`, [`poc/rust/crates/mock-client/tests/exchange.rs`](poc/rust/crates/mock-client/tests/exchange.rs) (`rs: provider_outside_its_hello_registries_is_not_asked`, `rs: a_global_chain_that_declined_a_listed_host_sends_no_stored_credential`)

#### Registry matching

**Submission 3.** Hello `registries` and the registry comparison (segment boundary, host case, default port, path case, scheme only for hello entries, IDN, an empty segment kept as part of the path)

**Evidence**

- `py: test_registry_matching.RegistryMatchingTests.test_cases`
- `py: test_model_schema_agreement.test_schema_and_model_agree_on_accepted_cases`
- `py: test_model_schema_agreement.test_schema_and_model_agree_on_rejected_cases`

### The credential a provider hands out, and where it goes

| Rule | Submission |
|---|---|
| [Global provider registration](#global-provider-registration) | 3 |
| [Stored credential sources](#stored-credential-sources) | 3 |
| [Anonymous responses](#anonymous-responses) | 3 |
| [Anonymous response conformance](#anonymous-response-conformance) | 1 |
| [Credential routes](#credential-routes) | 3 |
| [Login during reads](#login-during-reads) | 1 |

#### Global provider registration

**Submission 3.** A provider in the global chain must list `registries`: one whose hello has none serves no registry, is asked nothing and is warned about by name, once per command; in a per-registry list a provider needs no list

**Evidence**

- `spec: globalChainProviderWithoutRegistries`
- `py: test_phase2_rules.HelloRegistriesTests.test_an_empty_list_declines_everything_and_no_list_asks_only_in_a_per_registry_list`
- `py: test_phase2_rules.HelloRegistriesTests.test_the_policy_says_a_global_provider_without_a_list_serves_none`
- `py: test_client_behaviour.LoggingTests.test_a_global_provider_without_registries_is_warned_about_by_name_and_the_fallback_says_nothing`
- `rs: a_global_chain_provider_that_sent_no_registries_serves_none`

#### Stored credential sources

**Submission 3.** `npm:token`, listed or implicit, serves only a credential from the user and global files, the environment and the command line; a credential in project config is never served through a chain, and is warned about once per registry per command; where no chain applies config is read as today; the user's own credential is served beside a project's

**Evidence**

- `spec: storedCredentialSources`
- `spec: projectCredentialThroughChain`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_npm_token_serves_only_what_the_user_stored`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_a_committed_job_token_for_a_host_the_project_chose_sends_nothing`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_a_listed_npm_token_does_not_serve_it_either`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_the_users_own_credential_is_served_beside_a_project_one`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_where_no_chain_applies_config_is_read_as_today`
- `py: test_provider_credential_rules.StoredCredentialSourceTests.test_the_warning_is_said_once_per_registry_per_command`
- `py: test_client_behaviour.WarningCountTests.test_a_project_credential_a_chain_does_not_serve_is_said_once_per_registry_per_command`

#### Anonymous responses

**Submission 3.** An anonymous answer (`auth.type` `none`) is valid only for a first `get` for `read`: another operation, another kind, a retry, or `operationIndependent: true` is malformed; it is cached as any answer and serves no later write; it gets no erase and no retry; it is said at `warn` once per registry per command, naming the provider

**Evidence**

- `spec: anonymousAnswer`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_a_get_for_read_may_be_answered_anonymously`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_nothing_but_a_get_for_read_may`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_a_retry_may_not_go_anonymous`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_other_kinds_may_not_carry_it`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_it_is_never_operation_independent`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_a_cached_anonymous_answer_never_serves_a_write`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_it_is_said_at_warn_once_per_registry_per_command_naming_the_provider`
- `py: test_provider_credential_rules.AnonymousAnswerTests.test_the_policy_says_so`
- `rs: an_anonymous_answer_is_valid_for_a_first_get_for_read_only`
- `rs: an_anonymous_answer_is_never_operation_independent`
- `rs: an_anonymous_answer_to_a_read_is_taken_and_to_a_write_is_malformed`

#### Anonymous response conformance

**Submission 1.** The schema, the policy and the vectors carry the anonymous answer: `none` is an auth type, and with `operationIndependent: true` it is invalid

**Evidence**

- `spec: authTypes`
- `py: test_spec_consistency.SpecConsistencyTests.test_auth_type_enum_matches_policy_and_python_model`
- `py: test_generated_vectors.test_generated_valid_request_vectors_match_python_model`
- `py: test_model_schema_agreement.test_every_invalid_vector_is_rejected`
- `py: test_model_schema_agreement.test_every_valid_vector_is_accepted`
- `rs: generated_auth_type_values_match_serde`

#### Credential routes

**Submission 3.** A provider's credential is refused over plain `http:` to a host that is not this machine, and while `ca`, `cafile` or `strict-ssl=false` comes from project config, and over `http:` to this machine while a project proxy is set, from the first release

**Evidence**

- `spec: providerRoute`
- `py: test_provider_credential_rules.ProviderRouteTests.test_plain_http_goes_only_to_this_machine`
- `py: test_provider_credential_rules.ProviderRouteTests.test_a_certificate_setting_a_project_chose_refuses_every_scheme`
- `py: test_provider_credential_rules.ProviderRouteTests.test_a_project_proxy_refuses_only_what_it_could_read`
- `py: test_provider_credential_rules.ProviderRouteTests.test_the_policy_applies_from_the_first_release`

#### Login during reads

**Submission 1.** A provider starts no login on a `get` for `read`, whatever `interactive` says, nor on any request that is not interactive; a write at a terminal may ask. The harness fails a provider that asks the person or shows a sign-in on a read, and every reference provider passes it in random sessions

**Evidence**

- `spec: readMayStartLogin`
- `py: test_provider_harness.HarnessStartTests.test_a_read_that_asks_the_person_or_shows_a_sign_in_is_a_violation_whatever_interactive_says`
- `py: test_provider_harness.HarnessStartTests.test_a_write_may_ask_the_person_at_a_terminal`
- `py: test_provider_sessions`

### Provider processes and transcripts

| Rule | Submission |
|---|---|
| [Windows console](#windows-console) | 1 |
| [Verdaccio](#verdaccio) | 1 |
| [GitLab](#gitlab) | 1 |
| [Subprocess tests](#subprocess-tests) | 3 |
| [Transcripts](#transcripts) | 1 |

#### Windows console

**Submission 1.** A Node provider that opens `CONOUT$` by that name writes a file in its working directory; `\\.\CONOUT$` reaches the terminal or fails

**Evidence.** Pinned: that the npmjs.com reference provider, started with pipes and no console in a directory of its own, answers `login` by showing the sign-in step on a terminal or stopping at once ("no terminal"), and leaves no file named `CONOUT$`, `CONIN$` or `tty` there: [`examples/providers/real-time.test.js`](examples/providers/real-time.test.js) (`js: with no run person, the sign-in step goes to the terminal or the login stops at once, and no terminal name becomes a file`), run on Windows in CI.

Not pinned by a test: that the bare name writes a file. That was seen by hand with a 4-line script on Windows 11 on 2026-10-21 (`fs.openSync('CONOUT$', 'w')` created a file `CONOUT$` in the directory, and `\\.\CONOUT$` opened); the test would pass the same on a provider that never touched either name

#### Verdaccio

**Submission 1.** The Verdaccio reference provider agrees with a real Verdaccio, not only with the fake it was written beside

**Evidence.** Pinned: [`examples/providers/live/verdaccio.js`](examples/providers/live/verdaccio.js), the `verdaccio-live` job of CI, runs the provider and its fake against Verdaccio 6.10.6 and 7.0.0-next-7.31; a difference in status, headers or body keys fails unless [listed](examples/providers/live/verdaccio-divergences.json) with a reason (`py: test_examples.LiveVerdaccioRunTests.test_every_skip_names_a_scenario_and_says_why`, `py: test_examples.LiveVerdaccioRunTests.test_the_page_lists_exactly_the_skipped_scenarios` keeps the lists, page and workflow in step). Seen red on 2026-10-22 with the provider's one-`PUT` login and with the fake's login answer altered. Not run live, each with a reason in [`verdaccio-skips.json`](examples/providers/live/verdaccio-skips.json): 2FA (four scenarios), a failed mint, a stalled revocation, staging on 6.10.6. The other eight providers have no live run

#### GitLab

**Submission 1.** The GitLab reference provider agrees with a real GitLab, not only with its fake

**Evidence.** Pinned: [`examples/providers/live/gitlab.js`](examples/providers/live/gitlab.js), the `gitlab-live` workflow (dispatch on `gitlab/gitlab-ce:19.6.1-ce.0`, nightly on `latest`), runs 22 of 25 scenarios and 62 probes against a real GitLab CE; a difference fails unless [listed](examples/providers/live/gitlab-divergences.json) (`py: test_examples.LiveGitlabRunTests.test_every_skip_names_a_scenario_and_says_why`, `py: test_examples.LiveGitlabRunTests.test_the_page_lists_exactly_the_skipped_scenarios`, `py: test_examples.LiveGitlabRunTests.test_the_workflow_pins_the_version_the_page_and_readme_name`). Seen red on 2026-10-22: the first runs found a fake with no registry and wrong headers. Not run live: a refresh answered 503, a deletion answered 500, an unapproved login

#### Subprocess tests

**Submission 3.** A mock provider run as a real subprocess: a `get` is cached under its scope, an expiring token is re-acquired with a plain `get`, `login`, `logout` and `erase` succeed, `not-found` moves on, an answer with both `Ok` and `Err`, a malformed `auth` and a missing expiry are refused

**Evidence**

- `py: test_subprocess_provider.test_mock_provider_get_success`
- `py: test_subprocess_provider.test_mock_provider_expiring_token_is_reacquired_with_a_plain_get`
- `py: test_subprocess_provider.test_mock_provider_login_logout_erase_success`
- `py: test_subprocess_provider.test_mock_provider_not_found_moves_on_to_the_next_provider`
- `py: test_subprocess_provider.test_mock_provider_both_ok_and_err_is_rejected`
- `py: test_subprocess_provider.test_mock_provider_malformed_auth_is_rejected`
- `py: test_subprocess_provider.test_mock_provider_missing_expiration_is_rejected`

#### Transcripts

**Submission 1.** Transcripts: a `get` that succeeds, a provider chain that moves on, an erase followed by one retry carrying `httpStatus`, a not-found that leaves the session usable

**Evidence**

- `py: test_handshake_and_transcripts.test_get_success_transcript_caches_scope_token`
- `py: test_handshake_and_transcripts.test_provider_chain_transcript_allows_try_next`
- `py: test_handshake_and_transcripts.test_erase_then_retry_transcript_replaces_the_rejected_token`
- `py: test_handshake_and_transcripts.test_not_found_leaves_the_session_usable_for_the_chain`

### The Rust client and provider

| Rule | Submission |
|---|---|
| [Rust exchanges](#rust-exchanges) | 3 |
| [Malformed provider responses](#malformed-provider-responses) | 3 |

#### Rust exchanges

**Submission 3.** A real client and provider exchange a `get` and a `publish` that carries its `version`; provider chaining behaves as the policy says (a global chain that declines, a per-registry list that declines, `not-found` passing on, a chain with nobody holding a credential); several sequential requests share one provider process; an unknown kind or operation is refused without ending the session; an oversized line is rejected whole; secrets are redacted from `Debug`

**Evidence**

- `rs: client_and_provider_exchange_get_success`
- `rs: publish_request_carries_the_version`
- `rs: global_chain_that_declines_the_registry_leaves_it_without_a_provider`
- `rs: per_registry_list_that_declines_the_registry_fails`
- `rs: provider_chain_moves_on_after_not_found`
- `rs: provider_chain_fails_when_nobody_has_a_credential`
- `rs: a_global_chain_provider_that_sent_no_registries_serves_none`
- `rs: an_anonymous_answer_to_a_read_is_taken_and_to_a_write_is_malformed`
- `rs: one_session_serves_sequential_requests_from_one_process`
- `rs: provider_refuses_unknown_kind_and_keeps_serving`
- `rs: provider_refuses_unknown_operation_instead_of_serving_it_as_read`
- `rs: a_line_over_the_limit_is_refused_whole_and_the_next_line_is_read`
- `rs: debug_output_redacts_secrets`

#### Malformed provider responses

**Submission 3.** Malformed answers from a provider are refused: invalid JSON, no hello, both `Ok` and `Err`, a malformed `auth`, a missing expiry

**Evidence**

- `rs: client_rejects_invalid_json_response`
- `rs: client_rejects_missing_hello`
- `rs: client_rejects_both_ok_and_err`
- `rs: client_rejects_malformed_auth`
- `rs: client_rejects_missing_expiration`

## Limits

What only an npm client can show. npm has no Phase 2 client, and the Rust `mock-client` is a test harness for the protocol, not an npm client. The behaviours below are therefore not verified against npm. Where the Python model can show what npm would do, a test pins that; it shows the rule, not that npm follows it.

Each **limit** records a claim outside the Phase 2 checks. These limits widen when submission 3 exists in npm/cli and a test there asserts the behaviour; the Wider if paragraph says what that test would pin.

#### Masking provider messages

**Limit.** That npm masks provider stderr and error messages, and strips control characters from them

**Why.** Masking is done by npm's logger and the provider runner; npm has no provider runner yet

**Wider if.** npm/cli has a test that a token in a provider's stderr never reaches a log line

#### Windows argument quoting

**Limit.** That npm quotes `.cmd` provider arguments as the document says, and refuses what it must

**Why.** The quoting belongs to the provider runner, which does not exist yet

**Wider if.** npm/cli has a test for a `.cmd` provider with arguments

#### Windows working directories

**Limit.** That npm starts a provider in a working directory that the Windows limit allows

**Why.** The limit applies to a process npm starts, and no npm client starts a provider

**Wider if.** npm/cli has a test on Windows, as 1a has for helpers

#### Expansion in provider lists

**Limit.** That npm expands `${VAR}` in each element of a per-registry provider list

**Why.** `@npmcli/config` leaves an untyped list unexpanded, so npm must expand each element itself, and no client does

**Wider if.** npm/cli has a test on a config with `${VAR}` in a list

#### Process ownership and identity

**Limit.** That npm owns the provider process, and resolves two entries to one identity (resolved path and arguments) before it starts one

**Why.** The model says what follows from an identity, not that npm computes it

**Wider if.** npm/cli has a test with two entries for one provider that starts one process

#### Interactive terminal handoff

**Limit.** That an interactive request goes through npm's input bracket, and that npm prints its one line naming the provider and the registry, and saying that Ctrl-C stops it, before it hands the terminal over

**Why.** The bracket is `proc-log`'s `input.start()` and `input.end()` in npm's display code, which the harness does not have

**Wider if.** npm/cli has a test of the display around an interactive request

#### Warning levels

**Limit.** The `warn` logs of the chain: that a provider in a global chain whose hello has no `registries` is warned about by name, once per command, and serves no registry; that a credential in project config which a chain never serves is warned about; that an anonymous answer is said once per registry per command, naming the provider. The model says what is logged, not that npm writes it at `warn`: `py: test_client_behaviour.LoggingTests.test_a_global_provider_without_registries_is_warned_about_by_name_and_the_fallback_says_nothing`, `py: test_client_behaviour.LoggingTests.test_a_per_registry_provider_is_not_warned_about_for_having_no_list`, `py: test_client_behaviour.LoggingTests.test_a_chain_in_which_every_provider_lists_its_registries_logs_nothing`, `py: test_provider_credential_rules.AnonymousAnswerTests.test_it_is_said_at_warn_once_per_registry_per_command_naming_the_provider`

**Why.** The log levels are npm's

**Wider if.** npm/cli has a test of each log line at its level

#### Routes in npm

**Limit.** That npm refuses a provider's credential over plain `http:` to a host that is not this machine, and while a project chose `ca`, `cafile`, `strict-ssl=false`, or a proxy for an `http:` request to this machine, from the first release: `py: test_provider_credential_rules.ProviderRouteTests.test_plain_http_goes_only_to_this_machine`, `py: test_provider_credential_rules.ProviderRouteTests.test_a_certificate_setting_a_project_chose_refuses_every_scheme`, `py: test_provider_credential_rules.ProviderRouteTests.test_a_project_proxy_refuses_only_what_it_could_read`. Which layer a setting came from (a project file, a file the command line chose inside a project, a child npm's inheritance, `publishConfig`) is npm/cli's, as in Phase 1a

**Why.** The model takes the layer as given; the checks run in npm's runner

**Wider if.** npm/cli has a test per source of a project setting that a provider's credential is refused

#### Sources of stored credentials

**Limit.** That npm serves through `npm:token` only a credential from the user and global files, the environment and the command line, and never one a project `.npmrc` (or a file the command line chose inside a project) holds: `py: test_provider_credential_rules.StoredCredentialSourceTests.test_npm_token_serves_only_what_the_user_stored`. The model takes the source as given

**Why.** Which layer a credential came from is npm's config code

**Wider if.** npm/cli has a test with a committed `_authToken=${VAR}` and a chain that sends nothing

#### Example security claims

**Limit.** The table "Where each example gains" and the "What this protects against" text in the Security model: that OS keychains are readable by other processes of the same user on Linux and Windows and, for items a `node` binary created, on macOS; that a presence prompt is not a gate; what each registry's second factor enforces. They come from the examples' own pages and the vendors' documentation, and the keychain facts were not run here

**Why.** Nothing in this repository runs against a keychain or a vendor's enforcement

**Wider if.** A test on each OS that a second process of the user reads an item the provider stored, and a live test per registry of what its second factor refuses

#### Declined URL remedy

**Limit.** That the error for a declined URL form on a listed host names the remedy, a per-registry list that holds just `npm:token`: `py: test_client_behaviour.LoggingTests.test_the_error_for_a_declined_form_names_the_remedy`

**Why.** The message is npm's own

**Wider if.** npm/cli has a test of the message

#### Provider cleanup

**Limit.** That npm kills a provider with a request outstanding when it exits, after Ctrl-C or a failure elsewhere, and closes the stdin of an idle one: `py: test_client_behaviour.NpmExitTests.test_a_provider_with_a_request_outstanding_is_killed`, `py: test_client_behaviour.NpmExitTests.test_an_idle_provider_gets_its_stdin_closed`. The Rust harness's `Drop` kills a provider that is still running, which is all it shows

**Why.** The exit handler is npm's

**Wider if.** npm/cli has a test that exits with a request outstanding

#### Command operations

**Limit.** That npm's commands send the operation of their row: which operation each command sends, that `--dry-run` turns `publish`, `unpublish` and `deprecate` into reads and changes no other command, that `profile enable-2fa` is refused under a provider and `disable-2fa` is not. The model pins the table: `py: test_client_behaviour.OperationSelectionTests.test_every_command_sends_the_operation_of_its_row`, `py: test_client_behaviour.OperationSelectionTests.test_the_spec_table_lists_each_command_in_the_row_of_its_operation`, `py: test_client_behaviour.OperationSelectionTests.test_dry_run_turns_publish_unpublish_and_deprecate_into_reads`, `py: test_client_behaviour.OperationSelectionTests.test_every_other_command_sends_its_operation_whatever_dry_run_says`, `py: test_client_behaviour.OperationSelectionTests.test_enable_2fa_is_refused_under_a_provider_and_disable_2fa_is_not`

**Why.** That npm's commands pass these operations is the commands' own code

**Wider if.** npm/cli has a test per command that asserts the operation it passes

#### Login logs

**Limit.** That the `login` token is never logged at any level: `py: test_client_behaviour.LoggingTests.test_the_login_token_is_never_logged`

**Why.** The model says what it logs; npm's logger is what could log it

**Wider if.** npm/cli has a test that runs `login` at `silly` and searches the output

#### Warning counts

**Limit.** That the warning for a project credential a chain never serves is given once per registry per command, and a stored credential a per-registry list ignores is said once in each command: `py: test_client_behaviour.WarningCountTests.test_a_project_credential_a_chain_does_not_serve_is_said_once_per_registry_per_command`, `py: test_client_behaviour.WarningCountTests.test_a_stored_credential_a_list_ignores_is_said_in_every_command`

**Why.** The count is the warning code's, which npm owns

**Wider if.** npm/cli has a test that counts the warnings of a command

## How it is checked

The artifacts, each held against the policy:

**[spec/protocol-v1.schema.json](spec/protocol-v1.schema.json)**

JSON Schema of every message

**[spec/policy-v1.json](spec/policy-v1.json), [summary](spec/generated-policy-summary.md)**

The rules as data: timeouts, cache, fallback, chain, rejection

**[tests/generated_protocol_vectors.json](tests/generated_protocol_vectors.json)**

Valid and invalid messages generated from the policy

**[tests/](tests)**

An executable Python model of the client, with transcripts

**[poc/rust](poc/rust)**

A Rust client and mock provider pair

**[examples/providers](examples/providers)**

Nine reference providers, each run against the transcripts of its example, and fuzzed with random and hostile sessions

**[examples/providers/live](examples/providers/live)**

The Verdaccio and GitLab providers run against a real Verdaccio and a real GitLab CE

Prerequisites and the commands that run all of it are in the [test setup](docs/testing.md#running-the-checks).

### CI

**`conformance`**

each push that touches the documents, the spec, the tests, the tools, the examples or the Rust crates

the links between the documents; the generated files against the policy; the Python model's tests; the reference providers against their transcripts on synthetic time, and on real time on each OS; the Rust pair, built, linted and tested; the Verdaccio provider against a real Verdaccio, 6.10.6 and 7.0.0-next-7.31

**`fuzz`**

every night, and on demand for as long as asked

random and hostile sessions against the reference providers; the schema, the Python model, the Rust crate and the JavaScript providers against each other; the Rust parser by coverage

**`verdaccio-latest`**

every night

the Verdaccio provider against the versions npm serves under `latest` and `next-7`, which says which version it got

**`gitlab-live`**

on demand, on the pinned image, and every night on `latest`

the GitLab provider against a real GitLab CE

### The npmjs.com stage token test

<a name="setup"></a>
<a name="tokens"></a>
<a name="stage-one-version"></a>
<a name="requests"></a>
<a name="reading-the-results"></a>
<a name="result-2026-10-17"></a>
<a name="cleanup"></a>

The [test record](docs/checks/staged-publishing.md#the-npmjscom-stage-token-test) gives the setup, results and scope.

## Audit history

<a name="differential-fuzzing"></a>

See the [Phase 2 review record](docs/audits/phase-2.md#audit-history).
