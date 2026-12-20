# webext-portkit

Use one asynchronous interface for WebExtension methods and events. This ESM package includes TypeScript declarations and has no dependencies.

## Quick start

Install the public release and bundle the module with your extension.

```sh
pnpm add webext-portkit@https://github.com/TPotGroup/webext-portkit/releases/download/v0.1.1/webext-portkit-0.1.1.tgz
```

```js
import { createBridge } from "webext-portkit"

const api = createBridge(globalThis, ["tabs.query", "tabs.onCreated.addListener", "tabs.onCreated.removeListener"])
if (!api) throw new Error("Tab APIs unavailable")

const tabs = await api.call("tabs.query", [{ currentWindow: true }])
const unsubscribe = api.listen("tabs.onCreated", () => refresh())

function refresh() {
  // Update the view.
}

// Call unsubscribe() when you dispose of the view.
```

## API contract

- `createBridge(sources = globalThis, required = [])` checks `browser` (Promise mode) first, then `chrome` (callback mode). It requires a runtime ID and all specified functions in one namespace. It returns undefined if neither qualifies. Function presence does not guarantee permission.
- `bindApi(api, "promise" | "callback")` selects a specific namespace and calling convention. Use this for mocks and Promise-only methods on Chrome.
- `api.has(path)` checks for a function. `api.call<T>(path, args, { timeoutMs, timeoutMessage })` returns a Promise. Arguments and options are optional. T defaults to unknown. Callback mode expects a final callback and returns its first result. It reads runtime.lastError inside the callback. A timeout stops waiting. The operation can still finish. The bridge never retries.
- `api.listen(path, listener, ...options)` returns an unsubscribe function. Register background listeners during worker initialization.
- `selectRuntime({ injected, available, development })` returns "injected" first, then "browser" if the available function returns true. Otherwise it returns "memory" in development and throws in production.
- `createDevTools({ adapters, snapshot, reset })` exposes the same adapter instances and returns detached snapshots via structuredClone. Supply your own memory adapters and reset function. Keep this object inside trusted development contexts.

Use fixed API paths. Never pass untrusted messages directly to call or listen. Errors can contain private values. Handle them locally. The package does not request permissions, translate browser-specific parameters, or install globals.

## Development

Run `pnpm test` with Node.js 22 or later. Tests use simulated namespaces. Check the required methods and permissions in each target browser before release.

MIT license.

With TypeScript installed, run `tsc --strict --noEmit --module nodenext --target es2022 test-types.ts` to check consumer types.
