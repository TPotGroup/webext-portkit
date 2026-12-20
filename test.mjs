import test from "node:test"
import assert from "node:assert/strict"
import { bindApi, createBridge, selectRuntime, createDevTools } from "webext-portkit"

test("selects one complete namespace and preserves receivers", async () => {
  const runtime = { id: "demo" }
  const browser = { runtime, tabs: { count: 4, async query(n) { return this.count + n } } }
  const chrome = { runtime, storage: { get(done) { done(5) } } }
  assert.equal(await createBridge({ browser, chrome }).call("tabs.query", [3]), 7)
  const bridge = createBridge({ browser, chrome }, ["storage.get"])
  assert.equal(await bridge.call("storage.get"), 5)
  assert.equal(bridge.has("tabs.query"), false)
  await assert.rejects(bridge.call("storage.set"), /Missing/)
  assert.equal(createBridge({ chrome: {} }), undefined)
  assert.equal(createBridge({ browser, chrome }, ["tabs.query", "storage.get"]), undefined)
})

test("reads callback errors immediately and never retries", async () => {
  let calls = 0
  const runtime = {}
  const api = { runtime, run(done) {
    calls++
    runtime.lastError = { message: "denied" }
    done()
    delete runtime.lastError
  } }
  await assert.rejects(bindApi(api, "callback").call("run"), /denied/)
  assert.equal(calls, 1)
})

test("propagates failures and limits wait time in both modes", async () => {
  for (const mode of ["callback", "promise"]) {
    const bridge = bindApi({ wait() { return new Promise(() => {}) }, fail() { throw Error("failed") } }, mode)
    await assert.rejects(bridge.call("wait", [], { timeoutMs: 5 }), /timed out/)
    await assert.rejects(bridge.call("fail"), /failed/)
  }
})

test("removes only its own subscription", () => {
  const handlers = new Set()
  const event = { addListener: fn => handlers.add(fn), removeListener: fn => handlers.delete(fn) }
  const bridge = bindApi({ event }, "promise")
  const fn = n => n + 1
  const stop = bridge.listen("event", fn)
  bridge.listen("event", fn)
  stop()
  stop()
  assert.equal(handlers.size, 1)
  assert.equal([...handlers][0](2), 3)
})

test("keeps memory opt-in and injection lazy", () => {
  assert.equal(selectRuntime({ injected: true, available: assert.fail }), "injected")
  assert.equal(selectRuntime({ development: true, available: () => false }), "memory")
  assert.throws(() => selectRuntime({ available: () => false }), /unavailable/)
})

test("shares adapters but detaches snapshots", async () => {
  const state = { values: [] }
  const tools = createDevTools({ adapters: { state }, snapshot: () => state, reset() {} })
  assert.equal(tools.adapters.state, state)
  ;(await tools.snapshot()).values.push(1)
  assert.deepEqual(state.values, [])
})
