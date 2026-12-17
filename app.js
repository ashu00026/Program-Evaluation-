require("dotenv").config();
require("express-async-errors");
const connectDB = require("./db/connect");
const mongoose = require("mongoose");

const express = require("express");
const app = express();
const cors = require("cors");

// Comma separated list of allowed frontends. Defaults keep the deployed site
// working and also allow local development on http://localhost:3000.
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  "https://panicodes.onrender.com,http://localhost:3000,http://127.0.0.1:3000"
)
  .split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // allow non-browser clients (curl, Postman) and the whitelisted sites
    if (!origin || allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true, //access-control-allow-credentials:true
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

const mainRouter = require("./routes/main");
const notFoundMiddleware = require("./middleware/not-found");
const errorHandlerMiddleware = require("./middleware/error-handler");
const authMiddleware = require("./middleware/auth");

// middleware
app.use(express.json({ limit: "1mb" }));

// health check (used by Render / uptime monitors); no auth needed
app.get("/api/v1/health", (req, res) => {
  const states = ["disconnected", "connected", "connecting", "disconnecting"];
  res.json({
    status: "ok",
    db: states[mongoose.connection.readyState] || "unknown",
  });
});

app.use(authMiddleware);
app.use("/api/v1", mainRouter);

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

const port = process.env.PORT || 5000;
const mongoUrl = process.env.URL || process.env.MONGO_URI;

// Never let a stray async error kill the server; log it instead.
process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
});

const connectWithRetry = async (attempt = 1) => {
  try {
    await connectDB(mongoUrl);
    console.log("Connected to MongoDB");
  } catch (error) {
    const wait = Math.min(30, attempt * 5);
    console.error(
      `MongoDB connection failed (attempt ${attempt}): ${error.message}. Retrying in ${wait}s`
    );
    setTimeout(() => connectWithRetry(attempt + 1), wait * 1000);
  }
};

const start = async () => {
  if (!process.env.JWT_SECRET) {
    console.warn("JWT_SECRET is not set in .env - logins will fail");
  }
  app.listen(port, () => console.log(`Server is listening on port ${port}...`));
  connectWithRetry();
};

start();
