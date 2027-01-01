import { writeFileSync } from 'node:fs'
import { backend, dirs } from './alloy'

export default backend({
  commands: {
    hello() {
      writeFileSync(`${dirs.state}/hello`, 'x')
      console.log('the backend runs')
    },
  },
})
