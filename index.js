// Paths are constants supplied by the extension, never incoming message data.
function lookup(root, path) {
  let owner
  let value = root
  for (const key of path.split(".")) {
    if (!key || key === "__proto__" || key === "constructor" || key === "prototype") return
    owner = value
    value = owner?.[key]
  }
  if (typeof value === "function") return value.bind(owner)
}

export function selectRuntime({ injected, available, development }) {
  if (injected) return "injected"
  if (available()) return "browser"
  if (development) return "memory"
  throw new Error("Browser extension runtime is unavailable.")
}

export function createBridge({ browser, chrome } = globalThis, required = []) {
  for (const [mode, api] of [["promise", browser], ["callback", chrome]]) {
    if (!api?.runtime?.id || !required.every(path => lookup(api, path))) continue
    return bindApi(api, mode)
  }
  return undefined
}

export function bindApi(api, mode) {
  if (mode !== "promise" && mode !== "callback") throw new TypeError("Unknown API mode")
  function method(path) {
    const fn = lookup(api, path)
    if (!fn) throw new Error("Missing extension API: " + path)
    return fn
  }
  return Object.freeze({
    mode,
    has: path => Boolean(lookup(api, path)),
    async call(path, args = [], { timeoutMs, timeoutMessage } = {}) {
      const fn = method(path)
      if (timeoutMs !== undefined && (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647)) {
        throw new RangeError("Invalid timeout")
      }
      let timer
      try {
        const pending = mode === "promise" ? fn(...args) : new Promise((resolve, reject) => {
          fn(...args, result => {
            const error = api.runtime?.lastError
            if (error) reject(new Error(error.message || "Extension call failed"))
            else resolve(result)
          })
        })
        if (timeoutMs === undefined) return await pending
        return await Promise.race([pending, new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(timeoutMessage ?? "Extension call timed out")), timeoutMs)
        })])
      } finally {
        if (timer !== undefined) clearTimeout(timer)
      }
    },
    listen(path, listener, ...options) {
      const remove = method(path + ".removeListener")
      const handler = (...args) => listener(...args)
      method(path + ".addListener")(handler, ...options)
      let active = true
      return () => {
        if (active) remove(handler)
        active = false
      }
    }
  })
}

export function createDevTools({ adapters, snapshot, reset }) {
  return Object.freeze({
    platform: "development",
    version: 1,
    adapters: Object.freeze({ ...adapters }),
    async snapshot() { return structuredClone(await snapshot()) },
    reset
  })
}
