import { createSession, type WorkerRequest } from './session.ts'

const handle = createSession((response) => self.postMessage(response))

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  void handle(event.data)
})
