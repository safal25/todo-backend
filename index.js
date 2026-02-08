const { MongoClient } = require("mongodb");
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { createTasksRouter } = require("./routes/tasks");

const uri = process.env.Mongo_URI;
const client = new MongoClient(uri);

let cachedDb = null;
let connectPromise = null;

async function getDb() {
  if (cachedDb) return cachedDb;
  if (!connectPromise) {
    connectPromise = (async () => {
      await client.connect();
      cachedDb = client.db("todoApp");
      console.log("Connected to MongoDB");
      return cachedDb;
    })();
  }
  return connectPromise;
}

let appCache = null;

async function getApp() {
  if (appCache) return appCache;
  const db = await getDb();
  const app = express();
  app.use(express.json());
  app.use(cors());
  app.use("/api/tasks", createTasksRouter(db));
  appCache = app;
  return appCache;
}

// Proxy app for Vercel: lazy-init DB and real app on first request
const vercelApp = express();
vercelApp.use((req, res) => {
  getApp()
    .then((app) => app(req, res))
    .catch((err) => {
      console.error("Vercel app init error:", err);
      res.status(500).json({ error: "Internal server error" });
    });
});

function startServer(db) {
  const app = express();
  app.use(express.json());
  app.use(cors());
  app.use("/api/tasks", createTasksRouter(db));

  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

async function main() {
  try {
    const db = await getDb();
    startServer(db);
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
  }
}

if (!process.env.VERCEL) {
  main();
}

module.exports = vercelApp;
