// Written by Alloy from the commands of the app. Do not edit.
interface AlloyCommands {
}
interface AlloyStreams {
}
interface AlloyBinary {
}
interface AlloyEvents {
}

// The commands of the backend. What they return comes to the page as JSON: a Date as a string, and a promise as its value.
type AlloyJson<T> = unknown extends T ? T : T extends { toJSON(): infer J } ? AlloyJson<J> : T extends object ? { [K in keyof T]: AlloyJson<T[K]> } : T
type AlloyResult<T> = [T] extends [void] ? null : AlloyJson<T>
type AlloyBackend<B> = B extends { commands: infer C } ? {
  [K in keyof C]: C[K] extends (...given: infer A) => infer R ? { argument: A extends [] ? undefined : A[0]; result: AlloyResult<Awaited<R>>; error: unknown } : never
} : {}
type AlloyBackendStreams<B> = B extends { streams: infer C } ? {
  [K in keyof C]: C[K] extends (...given: infer A) => AsyncIterable<infer V> | Iterable<infer V> ? { argument: A extends [] ? undefined : A[0]; value: AlloyResult<V>; error: unknown } : never
} : {}
type AlloyBackendBinary<B> = B extends { binary: infer C } ? { [K in keyof C]: true } : {}
type AlloyBackendEvents<B> = B extends { events: infer C } ? { [K in keyof C]: C[K] extends { emit(value: infer V, ...more: never[]): unknown } ? AlloyResult<V> : never } : {}
type AlloyOwnBackend = typeof import('../../backend/main').default
interface AlloyCommands extends AlloyBackend<AlloyOwnBackend> {}
interface AlloyStreams extends AlloyBackendStreams<AlloyOwnBackend> {}
interface AlloyBinary extends AlloyBackendBinary<AlloyOwnBackend> {}
interface AlloyEvents extends AlloyBackendEvents<AlloyOwnBackend> {}
