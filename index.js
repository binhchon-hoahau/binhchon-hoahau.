import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "admin.html"));
});

let users = [];

io.on("connection", (socket) => {
  const { code } = socket.handshake.query;
  if (!code) return;

  // --- ADMIN CONNECT ---
  if (code == "usr_admin") {
    socket.emit("admin:load-data", users);
  }

  // --- NORMAL USER ---
  if (code != "usr_admin") {
    const existUser = users.find((u) => u.code === code);
    
    if (existUser) {
      existUser.id = socket.id;
      existUser.status = "Đã vào lại trang ...";
    }

    if (!existUser) {
      users.push({
        id: socket.id,
        code: code,
        status: "Đang vào trang ...",
        messages: [],
      });
    }
  }

  io.emit("admin:load-data", { users, toast: true });

  // --- USER GỬI MESSAGE ---
  socket.on("client:loading", ({ code }) => {
    users = users.map((user) =>
      user.code === code 
        ? { ...user, status: 'Đang chờ ...' } 
        : user
    );
    io.emit("admin:load-data", { users, toast: true });
  });

  socket.on("client:send-message", ({ code, message }) => {
    users = users.map((user) =>
      user.code === code
        ? { ...user, status: "Đang chờ ...", messages: [...user.messages, message] }
        : user
    );
    io.emit("admin:load-data", { users, toast: true });
  });

  // --- ADMIN GỬI MESSAGE ---
  socket.on("admin:send-message", (payload) => {
    users = users.map((user) =>
      user.code === payload.code ? { ...user, status: "Đang nhập thông tin ..." } : user
    );
    io.emit("admin:load-data", { users, toast: false });
    io.emit("client:new-message", payload);
  });

  // --- USER NGẮT KẾT NỐI ---
  socket.on("disconnect", () => {
    const user = users.find((u) => u.id === socket.id);
    if (user) {
      user.status = "Đã thoát ...";
      io.emit("admin:load-data", { users, toast: false });
    }
  });
});

const PORT = process.env.PORT || 8081;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
