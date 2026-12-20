import { createBridge, createDevTools, selectRuntime } from "webext-portkit"
const bridge = createBridge(globalThis, ["tabs.query"])
if (bridge) {
  const tabs = await bridge.call<{ id: number }[]>("tabs.query", [{}])
  const unsubscribe = bridge.listen("tabs.onCreated", (tab: {id: number}) => tabs.push(tab))
  unsubscribe()
}
const tools = createDevTools({ adapters: {}, snapshot: async () => ({ count: 3 }), reset() {} })
const count: number = (await tools.snapshot()).count
const mode = selectRuntime({ injected: false, available: () => !!bridge, development: true })
