# Running the repository checks

[Project overview](../README.md)

## Running the checks

The Phase 2 conformance artifacts (schema, policy, vectors, Python model, Rust pair) are listed in [phase-2-implementation.md](../phase-2-implementation.md#how-it-is-checked).

Prerequisites, as the CI workflows have them:

- Python 3.12 (the runner's `python3`) with `jsonschema` (`pip install jsonschema`).
- Node 24; the Phase 1 checks also run on 22.22.2 and 26.x.
- A Rust toolchain for edition 2024 (1.85 or newer) with `rustfmt` and `clippy`; a nightly with `cargo-fuzz` only for the coverage fuzzing below.

A missing tool makes these tests **skip, not fail**:

| Missing | Skipped |
|---|---|
| `jsonschema` | `test_json_schema`, `test_examples`, the schema half of `test_model_schema_agreement` |
| `cargo` or `node` | `test_differential` |
| `node` | `test_provider_harness`, `test_provider_hostile`, `test_provider_sessions` |
| `NPM_CLI` naming a checkout with the Phase 1a prototype ([phase-1a-implementation.md](checks/phase-1a.md#reproducing-the-checks)) | the helper comparison of `test_helper_differential` |

With `REQUIRE_TOOLS=1` ([tests/tools_required.py](../tests/tools_required.py)) a missing tool fails the run instead. The `conformance` and `fuzz` workflows set it; a plain run does not. The one exception is `RunnerTests` in `test_helper_differential`, which skips without `NPM_CLI` either way; the `prototype` workflow runs that comparison through `tests.fuzz_helper`. `python -m unittest discover -v` shows every skip and its reason: a run with skips has not run those checks.

```sh
python tools/generate_from_policy.py --check
python -m unittest discover -v
cargo test --manifest-path poc/rust/Cargo.toml
node tools/check-links.js
```

Fuzzing, for as long as you like (each prints its seed, shrinks what it finds and writes a repro; they are also what the nightly workflow runs):

```sh
python -m tests.fuzz_providers --seconds 600   # random and hostile sessions against the reference providers
python -m tests.fuzz_messages --seconds 600    # the schema, the Python model, the Rust crate and the JS providers against each other
```

and, with a nightly toolchain and `cargo install cargo-fuzz`, the Rust parser by coverage (on Windows, with the directory of `clang_rt.asan_dynamic-x86_64.dll` from Visual Studio on `PATH`):

```sh
python tools/seed_fuzz_corpus.py poc/rust/fuzz/corpus/message
cd poc/rust && cargo +nightly fuzz run message -- -max_total_time=600 -dict=fuzz/message.dict
cd poc/rust && cargo +nightly fuzz run line_limit -- -max_total_time=300 -max_len=64
```

End-to-end check of the Phase 1a prototype, given local checkouts of npm/cli and npm/npm-registry-fetch carrying the prototype (it lays the prototype over npm's bundled npm-registry-fetch and restores it on exit). The `token-helper` branches are not published: the checkouts are made by applying the patches of `poc/patches` to the upstream commits they were made on, with the steps CI runs, in [phase-1a-implementation.md](checks/phase-1a.md#reproducing-the-checks):

```sh
node poc/npm-e2e/run.js <npm-cli checkout> <npm-registry-fetch checkout>
```
