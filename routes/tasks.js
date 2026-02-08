const { ObjectId } = require("mongodb");
const express = require("express");

const VALID_STATUSES = ["Not Started", "In Progress", "Completed"];

function toTask(doc) {
  if (!doc) return null;
  return {
    id: doc._id.toString(),
    name: doc.name,
    date: doc.date,
    status: doc.status,
  };
}

function isValidObjectId(id) {
  if (typeof id !== "string" || id.length !== 24) return false;
  return /^[a-fA-F0-9]{24}$/.test(id);
}

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;

function getTodayDateString() {
  return new Date().toISOString().slice(0, 10);
}

function createTasksRouter(db) {
  const router = express.Router();
  const collection = () => db.collection("Tasks");

  // GET /api/tasks/past - tasks with date < today
  router.get("/past", async (req, res) => {
    try {
      const today = getTodayDateString();
      const docs = await collection().find({ date: { $lt: today } }).toArray();
      const tasks = docs.map(toTask);
      res.json(tasks);
    } catch (err) {
      console.error("GET /api/tasks/past error:", err);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  // GET /api/tasks/upcoming - tasks with date >= today
  router.get("/upcoming", async (req, res) => {
    try {
      const today = getTodayDateString();
      const docs = await collection().find({ date: { $gte: today } }).toArray();
      const tasks = docs.map(toTask);
      res.json(tasks);
    } catch (err) {
      console.error("GET /api/tasks/upcoming error:", err);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  // GET /api/tasks - list all tasks (optional ?date=YYYY-MM-DD)
  router.get("/", async (req, res) => {
    try {
      const dateParam = req.query.date;
      let filter = {};
      if (dateParam != null && String(dateParam).trim() !== "") {
        const date = String(dateParam).trim();
        if (!DATE_FORMAT.test(date)) {
          return res.status(400).json({
            error: "Invalid date format; use YYYY-MM-DD",
          });
        }
        filter = { date };
      }
      const docs = await collection().find(filter).toArray();
      const tasks = docs.map(toTask);
      res.json(tasks);
    } catch (err) {
      console.error("GET /api/tasks error:", err);
      res.status(500).json({ error: "Failed to fetch tasks" });
    }
  });

  // POST /api/tasks - create task
  router.post("/", async (req, res) => {
    try {
      const { name, date, status } = req.body || {};
      if (typeof name !== "string" || !name.trim()) {
        return res.status(400).json({ error: "Task name is required" });
      }
      if (typeof date !== "string" || !date.trim()) {
        return res.status(400).json({ error: "Task date is required" });
      }
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          error: "Invalid status; must be one of: " + VALID_STATUSES.join(", "),
        });
      }
      const doc = {
        _id: new ObjectId(),
        name: name.trim(),
        date: date.trim(),
        status,
      };
      await collection().insertOne(doc);
      res.status(201).json(toTask(doc));
    } catch (err) {
      console.error("POST /api/tasks error:", err);
      res.status(500).json({ error: "Failed to create task" });
    }
  });

  // PATCH /api/tasks/:id - update task
  router.patch("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ error: "Task not found" });
      }
      const { status, date } = req.body || {};
      const updates = {};
      if (status !== undefined) {
        if (!VALID_STATUSES.includes(status)) {
          return res.status(400).json({
            error: "Invalid status; must be one of: " + VALID_STATUSES.join(", "),
          });
        }
        updates.status = status;
      }
      if (date !== undefined) {
        if (typeof date !== "string" || !date.trim()) {
          return res.status(400).json({ error: "Invalid date" });
        }
        updates.date = date.trim();
      }
      if (Object.keys(updates).length === 0) {
        return res.status(400).json({ error: "No valid updates provided" });
      }
      const result = await collection().findOneAndUpdate(
        { _id: new ObjectId(id) },
        { $set: updates },
        { returnDocument: "after" }
      );
      if (!result) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.json(toTask(result));
    } catch (err) {
      console.error("PATCH /api/tasks/:id error:", err);
      res.status(500).json({ error: "Failed to update task" });
    }
  });

  // DELETE /api/tasks/:id
  router.delete("/:id", async (req, res) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        return res.status(404).json({ error: "Task not found" });
      }
      const result = await collection().deleteOne({ _id: new ObjectId(id) });
      if (result.deletedCount === 0) {
        return res.status(404).json({ error: "Task not found" });
      }
      res.status(204).send();
    } catch (err) {
      console.error("DELETE /api/tasks/:id error:", err);
      res.status(500).json({ error: "Failed to delete task" });
    }
  });

  return router;
}

module.exports = { createTasksRouter };
