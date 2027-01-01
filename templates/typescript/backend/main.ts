import { backend, refuse } from './alloy'

// What the page can call: `await alloy.invoke('greet', 'Ada')`. It gets the types of these, and its errors.
export default backend({
  commands: {
    greet(name: string) {
      if (!name) throw refuse('Type a name first.')
      return `Hello, ${name}. This is TypeScript.`
    },
  },
})
