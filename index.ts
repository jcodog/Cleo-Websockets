import { Hono } from "hono";
import { createAdaptorServer } from "@hono/node-server";
import { Server as SocketIOServer } from "socket.io";

type ChatPayload = {
  text: string;
  author?: string;
  platform?: string;
  avatarUrl?: string;
};

type ChatMessage = ChatPayload & {
  roomId: string;
};

type TestMessageRequest = {
  roomId?: string;
  text?: string;
  author?: string;
  platform?: string;
  avatarUrl?: string;
};

const app = new Hono();

let io: SocketIOServer | null = null;

const sendChatMessage = (roomId: string, payload: ChatPayload) => {
  if (!io) {
    throw new Error("Socket server is not ready yet");
  }

  const message: ChatMessage = {
    roomId,
    text: payload.text,
    author: payload.author ?? "server",
    platform: payload.platform,
    avatarUrl: payload.avatarUrl,
  };

  io.to(roomId).emit("chat:message", message);
  return message;
};

app.get("/", (c) =>
  c.json({
    status: "ok",
    message: "Hono + Socket.IO chat relay is running",
  })
);

app.post("/test-message", async (c) => {
  if (!io) {
    return c.json({ message: "Socket server not ready" }, 503);
  }

  const body = await c.req.json<TestMessageRequest>().catch(() => null);
  if (!body) {
    return c.json({ message: "Invalid JSON body" }, 400);
  }

  let roomId = body.roomId?.trim();
  if (!roomId) {
    return c.json({ message: "roomId is required" }, 400);
  }

  if (!roomId.startsWith("overlay-chat-")) {
    roomId = `overlay-chat-${roomId}`;
  }

  const text = body.text?.trim() || "Test message";
  const author = body.author?.trim() || "hono:test";

  const message = sendChatMessage(roomId, {
    text,
    author,
    platform: body.platform,
    avatarUrl: body.avatarUrl,
  });

  return c.json({ status: "sent", message });
});

const port = Number(process.env.PORT ?? 3001);
const host = process.env.HOST ?? "0.0.0.0";

const httpServer = createAdaptorServer({
  fetch: app.fetch,
});

io = new SocketIOServer(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGIN ?? "*",
    methods: ["GET", "POST"],
  },
});

const socketRooms = new Map<string, string>();

const normalizeRoomId = (value: unknown): string => {
  if (Array.isArray(value)) {
    value = value[0];
  }
  return typeof value === "string" ? value.trim() : "";
};

io.on("connection", (socket) => {
  const roomId = normalizeRoomId(socket.handshake.query.roomId);
  if (!roomId) {
    socket.emit("server:error", {
      message: "roomId query parameter is required",
    });
    socket.disconnect(true);
    return;
  }

  socketRooms.set(socket.id, roomId);
  socket.join(roomId);
  socket.emit("server:ack", { type: "join", roomId });

  socket.on("chat:send", (payload?: Partial<ChatPayload>) => {
    try {
      const text = payload?.text?.toString().trim();
      if (!text) {
        socket.emit("server:error", { message: "text is required" });
        return;
      }

      sendChatMessage(roomId, {
        text,
        author: payload?.author ?? socket.id,
        platform: payload?.platform,
        avatarUrl: payload?.avatarUrl,
      });
    } catch (error) {
      socket.emit("server:error", {
        message:
          error instanceof Error
            ? error.message
            : "Failed to dispatch chat message",
      });
    }
  });

  socket.on("disconnect", () => {
    socketRooms.delete(socket.id);
  });
});

httpServer.listen(port, host, () => {
  console.log(`HTTP + WebSocket server ready on http://${host}:${port}`);
});
