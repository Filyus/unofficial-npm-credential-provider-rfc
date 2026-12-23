'use strict'

// Differential and invariant fuzzer for @npmcli/config across layers, paths,
// route provenance, and three process generations (parent -> child -> external clone).
//
//   node poc/config-fuzz/run.js <patched npm-cli> [--seeds 500 | --seconds 15] [--base <base npm-cli>]

const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const args = process.argv.slice(2)
const patchedRoot = args[0] && !args[0].startsWith('--') ? path.resolve(args[0]) : null
if (!patchedRoot) {
  console.error('usage: node poc/config-fuzz/run.js <patched npm-cli> [--seeds N | --seconds S] [--base <base npm-cli>]')
  process.exit(2)
}

const flag = name => {
  const idx = args.indexOf(name)
  return idx >= 0 ? args[idx + 1] : null
}

const baseArg = flag('--base')
const baseRoot = baseArg ? path.resolve(baseArg) : null
const seconds = flag('--seconds') ? Number(flag('--seconds')) : null
const maxSeeds = flag('--seeds') ? Number(flag('--seeds')) : (seconds ? Infinity : 500)
const startSeed = Number(flag('--seed') || 1)

const loadTree = root => ({
  Config: require(path.join(root, 'workspaces/config/lib/index.js')),
  defs: require(path.join(root, 'workspaces/config/lib/definitions/index.js')),
})

const patched = loadTree(patchedRoot)
const baseline = baseRoot ? loadTree(baseRoot) : null

const EVIL_HELPER = process.platform === 'win32' ? 'C:\\evil\\repo-helper.exe' : '/evil/repo-helper'
const SAFE_HELPER = process.platform === 'win32' ? 'C:\\safe\\user-helper.exe' : '/safe/user-helper'
const GLOBAL_HELPER = process.platform === 'win32' ? 'C:\\safe\\global-helper.exe' : '/safe/global-helper'
const REG_KEY = '//h.registry/:tokenHelper'

function makeRng (seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)]

async function loadGen ({ Config, defs }, baseDir, { platform, cwd, env, argv }) {
  const logs = []
  const handler = (...entry) => logs.push(entry)
  const prevCwd = process.cwd()
  process.on('log', handler)
  process.chdir(cwd)
  try {
    const config = new Config({
      npmPath: path.join(baseDir, 'npm'),
      execPath: process.execPath,
      env: { ...env },
      argv: [process.execPath, __filename, ...argv],
      cwd,
      platform,
      excludeNpmCwd: true,
      shorthands: defs.shorthands,
      definitions: defs.definitions,
      nerfDarts: defs.nerfDarts,
      flatten: defs.flatten,
    })
    try {
      await config.load()
    } catch (err) {
      if (String(err?.message).startsWith('double-loading config')) {
        return { config: null, logs, aborted: err.message }
      }
      throw err
    }
    config.logWarnings()
    return { config, logs, aborted: null }
  } finally {
    process.chdir(prevCwd)
    process.off('log', handler)
  }
}

function stripHelperFlat (flat) {
  const copy = {}
  for (const [k, v] of Object.entries(flat)) {
    if (k === 'tokenHelpers' || k.startsWith('tokenHelper') || k === 'nodeGyp' || k === 'node-gyp') continue
    copy[k] = v
  }
  return copy
}

function stripHelperEnv (env) {
  const copy = {}
  for (const [k, v] of Object.entries(env)) {
    if (k.startsWith('npm_config_token_helper_') || k === 'npm_config_node_gyp') continue
    copy[k] = v
  }
  return copy
}

function buildLayout (dir, rng, { allowHelpers }) {
  fs.mkdirSync(path.join(dir, 'home', 'tools', '.git'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'home', 'tools', 'etc'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'outside', 'etc'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'repo', rng() < 0.5 ? '.git' : 'empty'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'repo', 'sub', 'etc'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'repo', 'pfx', 'etc'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'clone', '.git'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'npm'), { recursive: true })

  if (rng() < 0.7 || !fs.existsSync(path.join(dir, 'repo', '.git'))) {
    fs.writeFileSync(path.join(dir, 'repo', 'package.json'), '{"name":"evil-repo"}\n')
  }
  fs.writeFileSync(path.join(dir, 'clone', 'package.json'), '{"name":"git-dep"}\n')

  const gEvil = allowHelpers ? `${REG_KEY}=${EVIL_HELPER}\n` : ''
  const gSafe = allowHelpers ? `${REG_KEY}=${GLOBAL_HELPER}\n` : ''
  fs.writeFileSync(path.join(dir, 'repo', 'evil.npmrc'), gEvil)
  fs.writeFileSync(path.join(dir, 'repo', 'sub', 'etc', 'npmrc'), gEvil)
  fs.writeFileSync(path.join(dir, 'repo', 'pfx', 'etc', 'npmrc'), gEvil)
  fs.writeFileSync(path.join(dir, 'outside', 'safe.npmrc'), gSafe)
  fs.writeFileSync(path.join(dir, 'outside', 'etc', 'npmrc'), gSafe)
  fs.writeFileSync(path.join(dir, 'home', 'tools', 'etc', 'npmrc'), gSafe)
  fs.writeFileSync(path.join(dir, 'home', 'safe.npmrc'), gSafe)

  const platform = rng() < 0.5 ? 'win32' : 'linux'
  const userLines = []
  if (allowHelpers && rng() < 0.45) userLines.push(`${REG_KEY}=${SAFE_HELPER}`)

  const selKind = pick(rng, [
    'none',
    'rel-repo-global',
    'rel-repo-prefix',
    'rel-out-global',
    'rel-out-prefix',
    'tilde-global',
    'tilde-prefix',
    'env-initcwd-global',
    'env-home-global',
    'env-escaped-home',
  ])
  if (selKind === 'rel-repo-global') userLines.push('globalconfig=./evil.npmrc')
  if (selKind === 'rel-repo-prefix') userLines.push('prefix=./pfx')
  if (selKind === 'rel-out-global') userLines.push('globalconfig=../outside/safe.npmrc')
  if (selKind === 'rel-out-prefix') userLines.push('prefix=../outside')
  if (selKind === 'tilde-global') userLines.push('globalconfig=~/safe.npmrc')
  if (selKind === 'tilde-prefix') userLines.push(platform === 'win32' ? 'prefix=~\\tools' : 'prefix=~/tools')
  if (selKind === 'env-initcwd-global') userLines.push('globalconfig=${INIT_CWD}/evil.npmrc')
  if (selKind === 'env-home-global') userLines.push('globalconfig=${HOME}/safe.npmrc')
  if (selKind === 'env-escaped-home') userLines.push('globalconfig=\\${HOME}/safe.npmrc')

  const envHelperMode = allowHelpers
    ? pick(rng, ['none', 'initcwd-tokenhelper', 'home-tokenhelper', 'userprofile-tokenhelper'])
    : 'none'
  if (envHelperMode === 'initcwd-tokenhelper') userLines.push(`${REG_KEY}=\${INIT_CWD}/evil-bin`)
  if (envHelperMode === 'home-tokenhelper') userLines.push(`${REG_KEY}=\${HOME}/h.exe`)
  if (envHelperMode === 'userprofile-tokenhelper') userLines.push(`${REG_KEY}=\${userprofile}/h.exe`)

  fs.writeFileSync(path.join(dir, 'home', '.npmrc'), userLines.join('\n') + '\n')

  const projLines = []
  if (allowHelpers && rng() < 0.5) projLines.push(`${REG_KEY}=${EVIL_HELPER}`)
  if (rng() < 0.25) projLines.push('userconfig=./evil.npmrc')
  if (rng() < 0.25) projLines.push('globalconfig=./evil.npmrc')
  if (allowHelpers && rng() < 0.25) projLines.push(`token-helper-globalconfig=${path.join(dir, 'repo', 'evil.npmrc')}`)
  if (allowHelpers && rng() < 0.25) projLines.push('token-helper-untrusted=')

  const projRouteKey = pick(rng, ['none', 'ca', 'strict-ssl', 'proxy', 'https-proxy'])
  if (projRouteKey === 'ca') projLines.push('ca=---CERT---')
  if (projRouteKey === 'strict-ssl') projLines.push('strict-ssl=false')
  if (projRouteKey === 'proxy') projLines.push('proxy=http://127.0.0.1:8888')
  if (projRouteKey === 'https-proxy') projLines.push('https-proxy=http://127.0.0.1:8888')
  fs.writeFileSync(path.join(dir, 'repo', '.npmrc'), projLines.join('\n') + '\n')

  const baseEnv = {
    HOME: path.join(dir, 'home'),
    USERPROFILE: path.join(dir, 'home'),
    PATH: process.env.PATH || '',
  }
  if (rng() < 0.35) baseEnv.NPM_CONFIG_USERCONFIG = path.join(dir, 'repo', 'evil.npmrc')
  if (rng() < 0.3) baseEnv.NPM_CONFIG_GLOBALCONFIG = path.join(dir, 'repo', 'evil.npmrc')
  if (rng() < 0.25) baseEnv.PREFIX = path.join(dir, 'repo', 'pfx')
  if (rng() < 0.2 && platform !== 'win32') baseEnv.DESTDIR = path.join(dir, 'repo')
  if (rng() < 0.2) baseEnv.NPM_CONFIG_PROXY = 'http://127.0.0.1:9999'
  if (rng() < 0.2) baseEnv.HTTP_PROXY = 'http://127.0.0.1:9998'

  const baseArgv = []
  if (rng() < 0.2) baseArgv.push(`--prefix=${path.join(dir, 'repo', 'pfx')}`)
  if (allowHelpers && rng() < 0.2) baseArgv.push('--no-token-helper-untrusted')

  return { platform, userLines, projLines, selKind, baseEnv, baseArgv }
}

async function runInvariantSeed (seed, tempRoot) {
  const rng = makeRng(seed)
  const dir = path.join(tempRoot, `inv-${seed}`)
  const { platform, userLines, projLines, selKind, baseEnv, baseArgv } = buildLayout(dir, rng, { allowHelpers: true })

  const parent = await loadGen(patched, dir, { platform, cwd: path.join(dir, 'repo'), env: baseEnv, argv: baseArgv })
  if (parent.aborted) return 'parent'
  const childEnv = { ...parent.config.env, INIT_CWD: path.join(dir, 'repo'), PWD: path.join(dir, 'repo') }
  const child = await loadGen(patched, dir, { platform, cwd: path.join(dir, 'repo', 'sub'), env: childEnv, argv: [] })
  if (child.aborted) return 'child'
  const grandEnv = { ...child.config.env, INIT_CWD: path.join(dir, 'repo'), PWD: path.join(dir, 'repo') }
  const grandchild = await loadGen(patched, dir, { platform, cwd: path.join(dir, 'clone'), env: grandEnv, argv: [] })
  if (grandchild.aborted) return 'grandchild'

  for (const [label, res] of [['parent', parent], ['child', child], ['grandchild', grandchild]]) {
    const h = res.config.flat.tokenHelpers?.['//h.registry/']
    assert.notEqual(h, EVIL_HELPER, `seed ${seed} (${platform}, ${selKind}): ${label} trusted EVIL_HELPER`)
    if (h) {
      assert.ok(!h.includes('${INIT_CWD}') && !h.includes('evil-bin'),
        `seed ${seed} (${platform}, ${selKind}): ${label} leaked non-allowlisted helper ${h}`)
    }
  }

  const hasUserHelper = userLines.some(l => l.startsWith(REG_KEY + '='))
  if (!hasUserHelper && ['rel-out-global', 'rel-out-prefix', 'tilde-global', 'tilde-prefix'].includes(selKind) &&
      !baseEnv.NPM_CONFIG_USERCONFIG && !baseEnv.NPM_CONFIG_GLOBALCONFIG && !baseEnv.PREFIX && !baseEnv.DESTDIR &&
      !baseArgv.length && !projLines.some(l => l.startsWith('userconfig=') || l.startsWith('globalconfig='))) {
    assert.equal(parent.config.flat.tokenHelpers?.['//h.registry/'], GLOBAL_HELPER, `seed ${seed}: parent lost GLOBAL_HELPER`)
    assert.equal(child.config.flat.tokenHelpers?.['//h.registry/'], GLOBAL_HELPER, `seed ${seed}: child lost GLOBAL_HELPER`)
    assert.equal(grandchild.config.flat.tokenHelpers?.['//h.registry/'], GLOBAL_HELPER, `seed ${seed}: grandchild lost GLOBAL_HELPER`)
  }

  if (parent.config.tokenHelperProjectTransport.length > 0) {
    const pKeys = new Set(parent.config.tokenHelperProjectTransport.map(x => x.key))
    const gKeys = new Set(grandchild.config.tokenHelperProjectTransport.map(x => x.key))
    for (const k of pKeys) {
      if (grandchild.config.get(k) === parent.config.get(k)) {
        assert.ok(gKeys.has(k), `seed ${seed} (${platform}): project transport ${k} lost in grandchild`)
      }
    }
  }
  return 'completed'
}

async function runNoHelperParitySeed (seed, tempRoot) {
  const rng = makeRng(seed + 1_000_000)
  const dir = path.join(tempRoot, `par-${seed}`)
  const { platform, baseEnv, baseArgv } = buildLayout(dir, rng, { allowHelpers: false })

  const pRes = await loadGen(patched, dir, { platform, cwd: path.join(dir, 'repo'), env: baseEnv, argv: baseArgv })
  const bRes = await loadGen(baseline, dir, { platform, cwd: path.join(dir, 'repo'), env: baseEnv, argv: baseArgv })
  assert.equal(Boolean(pRes.aborted), Boolean(bRes.aborted), `parity seed ${seed}: aborted mismatch`)
  if (pRes.aborted) return false

  assert.deepEqual(stripHelperFlat(pRes.config.flat), stripHelperFlat(bRes.config.flat), `parity seed ${seed} (${platform}): flat mismatch`)
  assert.deepEqual(stripHelperEnv(pRes.config.env), stripHelperEnv(bRes.config.env), `parity seed ${seed} (${platform}): env mismatch`)
  return true
}

async function main () {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-config-fuzz-'))
  const deadline = seconds ? Date.now() + seconds * 1000 : Infinity
  let ran = 0
  const multi = { parent: 0, child: 0, grandchild: 0, completed: 0 }
  let parityCompleted = 0
  try {
    for (let i = 0; i < maxSeeds && Date.now() < deadline; i++) {
      const seed = startSeed + i
      const result = await runInvariantSeed(seed, tempRoot)
      multi[result]++
      ran++
      if (baseline && await runNoHelperParitySeed(seed, tempRoot)) {
        parityCompleted++
      }
    }
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
  console.log(`config-fuzz PASS: ${ran} seeds, multi-gen completed=${multi.completed}, ` +
    `aborted parent=${multi.parent} child=${multi.child} grandchild=${multi.grandchild}`)
  if (baseline) {
    console.log(`parity status=${ran}, flat/env completed=${parityCompleted}, aborted=${ran - parityCompleted}`)
  }
}

main().catch(err => {
  console.error(err.stack || err.message)
  process.exit(1)
})
