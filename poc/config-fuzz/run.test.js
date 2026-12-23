'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

test('an aborted load counts as an attempt but not a completed comparison', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'config-counts-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const lib = path.join(root, 'workspaces/config/lib')
  fs.mkdirSync(path.join(lib, 'definitions'), { recursive: true })
  fs.writeFileSync(path.join(lib, 'definitions/index.js'), 'module.exports = {}')
  // The first layout aborts in both trees. The second loads all generations.
  fs.writeFileSync(path.join(lib, 'index.js'), `
    module.exports = class Config {
      constructor ({ npmPath }) {
        this.layout = require('node:path').basename(require('node:path').dirname(npmPath))
        this.env = {}
        this.flat = {}
        this.tokenHelperProjectTransport = []
      }
      load () {
        if (this.layout.endsWith('-1')) throw new Error('double-loading config')
      }
      logWarnings () {}
    }
  `)
  const run = (...args) => execFileSync(process.execPath, [
    path.join(__dirname, 'run.js'), root, '--seeds', '2', ...args,
  ], { encoding: 'utf8' })
  const output = run('--base', root)
  assert.match(output, /2 seeds, multi-gen completed=1, aborted parent=1 child=0 grandchild=0/)
  assert.match(output, /parity status=2, flat\/env completed=1, aborted=1/)
  assert.doesNotMatch(run(), /parity/)
})
