const { MongoClient } = require("mongodb");
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { createTasksRouter } = require("./routes/tasks");

const uri = process.env.Mongo_URI;
const client = new MongoClient(uri);

async function connectToDatabase() {
  await client.connect();
  const db = client.db("todoApp");
  console.log("Connected to MongoDB");
  return db;
}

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
    const db = await connectToDatabase();
    startServer(db);
  } catch (error) {
    console.error("Error connecting to MongoDB:", error);
  }
}

main();
