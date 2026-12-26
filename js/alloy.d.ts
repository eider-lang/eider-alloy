// The types of `alloy` for TypeScript. Name this file in `files` or `include` of your tsconfig.json.
interface Alloy {
  /**
   * Calls a command of the app: what `app.command(name, ..)` registered in Eider.
   * Rejects with an `Error` when the handler refuses, when it crashes, and when there is no such command.
   */
  invoke(command: string, payload?: string): Promise<string>
}

declare const alloy: Alloy
interface Window {
  readonly alloy: Alloy
}
