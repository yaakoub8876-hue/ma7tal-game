const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

const rooms = {};

const topics = {
  "?????": ["????", "???", "?????", "??????", "??????", "????", "??????"],
  "???": ["???????", "???????", "??????", "???", "?????", "????"],
  "???????": ["???", "???", "?????", "??", "???", "???"],
  "?????": ["????", "????", "????", "????", "????", "??????"],
};

io.on("connection", (socket) => {
  console.log("?? ???? ????:", socket.id);

  socket.on("createRoom", (username, callback) => {
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();

    rooms[roomId] = {
      players: [{ id: socket.id, name: username || `????${Object.keys(rooms).length + 1}` }],
      game: { status: "waiting", topic: null, word: null, impostorId: null, round: 1 }
    };

    socket.join(roomId);
    socket.roomId = roomId;

    io.to(roomId).emit("playersList", rooms[roomId].players.map(p => p.name));
    io.to(roomId).emit("chat", `?? ${username || "????"} ???? ??????! ?????: ${roomId}`);

    if (typeof callback === "function") callback({ success: true, roomId });
  });

  socket.on("joinRoom", ({ roomId, username }, callback) => {
    if (!rooms[roomId]) {
      if (typeof callback === "function") callback({ success: false, message: "?????? ??? ??????" });
      return socket.emit("chat", "???: ?????? ??? ??????");
    }

    const playerName = username || `????${rooms[roomId].players.length + 1}`;
    rooms[roomId].players.push({ id: socket.id, name: playerName });

    socket.join(roomId);
    socket.roomId = roomId;

    io.to(roomId).emit("playersList", rooms[roomId].players.map(p => p.name));
    io.to(roomId).emit("chat", `${playerName} ???? ??? ??????`);

    if (rooms[roomId].players.length >= 3 && rooms[roomId].game.status === "waiting") {
      rooms[roomId].game.status = "choosing";
      io.to(roomId).emit("gameUpdate", { status: "choosing" });
      io.to(roomId).emit("showTopics", Object.keys(topics));
      io.to(roomId).emit("chat", "? ??????? ????? ?????? ????!");
    }

    if (typeof callback === "function") callback({ success: true });
  });

  socket.on("chooseTopic", (topic) => {
    const roomId = socket.roomId;
    if (!roomId || !rooms[roomId]) return;

    const room = rooms[roomId];
    if (room.game.status !== "choosing" || !topics[topic]) return;

    room.game.topic = topic;
    room.game.status = "playing";

    const words = topics[topic];
    room.game.word = words[Math.floor(Math.random() * words.length)];

    const impostorIndex = Math.floor(Math.random() * room.players.length);
    room.game.impostorId = room.players[impostorIndex].id;

    room.players.forEach((p, i) => {
      io.to(p.id).emit("yourWord", {
        word: i === impostorIndex ? "???" : room.game.word,
        isImpostor: i === impostorIndex,
        topic: room.game.topic,
        round: room.game.round
      });
    });

    io.to(roomId).emit("gameUpdate", { status: "playing", topic });
    io.to(roomId).emit("chat", `???? ?????? ${room.game.round} | ???????: ${topic}`);
  });

  socket.on("chat", (msg) => {
    const roomId = socket.roomId;
    if (!roomId || !rooms[roomId] || !msg.trim()) return;

    const player = rooms[roomId].players.find(p => p.id === socket.id);
    if (player) {
      io.to(roomId).emit("chat", `${player.name}: ${msg}`);
    }
  });

  socket.on("disconnect", () => {
    const roomId = socket.roomId;
    if (!roomId || !rooms[roomId]) return;

    rooms[roomId].players = rooms[roomId].players.filter(p => p.id !== socket.id);

    io.to(roomId).emit("playersList", rooms[roomId].players.map(p => p.name));
    io.to(roomId).emit("chat", "? ???? ???? ??????");

    if (rooms[roomId].players.length < 3 && rooms[roomId].game.status !== "waiting") {
      delete rooms[roomId];
      io.to(roomId).emit("roomClosed", "?? ????? ?????? – ??? ???????? ????");
    }

    console.log("? ???? ???:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`??????? ???? ??? ?????? ${PORT}`);
});