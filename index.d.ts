export interface ExtensionBridge {
  readonly mode: "promise" | "callback"
  has(path: string): boolean
  call<T = unknown>(path: string, args?: readonly unknown[], options?: {
    timeoutMs?: number
    timeoutMessage?: string
  }): Promise<T>
  listen<A extends unknown[], R>(path: string, listener: (...args: A) => R, ...options: unknown[]): () => void
}

export function createBridge(
  sources?: typeof globalThis | { browser?: unknown, chrome?: unknown },
  required?: readonly string[]
): ExtensionBridge | undefined

export function selectRuntime(options: {
  injected: boolean
  available(): boolean
  development: boolean
}): "injected" | "browser" | "memory"

export function createDevTools<A extends object, S>(options: {
  adapters: A
  snapshot(): S | Promise<S>
  reset(): void
}): {
  readonly platform: "development"
  readonly version: 1
  readonly adapters: Readonly<A>
  snapshot(): Promise<Awaited<S>>
  reset(): void
}

export function bindApi(api: object, mode: ExtensionBridge["mode"]): ExtensionBridge
