# websockets

Hono powers the HTTP layer while Socket.IO handles realtime chat overlays. Clients join a room by supplying `roomId` in the Socket.IO connection query, then receive `chat:message` events for that room.

## Setup

```bash
bun install
```

## Run the server

```bash
PORT=3000 bun run index.ts
```

Environment variables:

- `PORT` (default `3000`)
- `HOST` (default `0.0.0.0`)
- `CORS_ORIGIN` (default `*`)

## Socket contract

- Connect with `io("http://localhost:3000", { transports: ["websocket"], query: { roomId } })`.
- Server emits `chat:message` events that include `{ roomId, text, author, platform?, avatarUrl? }`.
- Clients can emit `chat:send` with `{ text, author?, platform?, avatarUrl? }` to broadcast to every socket in the same `roomId`.
- `server:ack` confirms the join, `server:error` surfaces validation issues.

### Sample client

```ts
import { io } from "socket.io-client";

const roomId = "overlay-chat-123";
const socket = io("http://localhost:3000", {
  transports: ["websocket"],
  query: { roomId },
});

socket.on("server:ack", console.log);
socket.on("server:error", console.error);
socket.on("chat:message", (msg) => console.log("incoming", msg));

socket.emit("chat:send", { text: "hello overlay", author: "app-one" });
```

## Fire a test message via HTTP

Hit the helper endpoint to make sure a room receives traffic without opening a Socket.IO client that can send:

```bash
curl -X POST http://localhost:3000/test-message \
  -H "content-type: application/json" \
  -d '{"roomId":"overlay-chat-123","text":"ping","author":"curl"}'
```

Any socket connected with `roomId=overlay-chat-123` will immediately receive a `chat:message` containing this payload.
