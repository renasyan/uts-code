const express = require("express");
const http = require("http");
const { ApolloServer } = require("apollo-server-express");
const { ApolloServerPluginDrainHttpServer } = require("apollo-server-core");
const { makeExecutableSchema } = require("@graphql-tools/schema");
const { PubSub } = require("graphql-subscriptions");
const { v4: uuidv4 } = require("uuid");
const cors = require("cors");
const { WebSocketServer } = require("ws");
const { useServer } = require("graphql-ws/lib/use/ws");

const pubsub = new PubSub();
const PORT = process.env.PORT || 4000;

// --- Data & Skema (Sama seperti sebelumnya) ---

// In-memory data store
let tasks = [
  {
    id: "1",
    title: "Siapkan Presentasi Proyek",
    description: "Selesaikan slide untuk demo microservices.",
    completed: false,
    assignee: "John Doe",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "2",
    title: "Perbaiki Bug Login",
    description: "Token tidak ter-refresh dengan benar.",
    completed: false,
    assignee: "Jane Smith",
    createdAt: new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "3",
    title: "Deploy ke Staging",
    description: "Push image terbaru ke environment staging.",
    completed: true,
    assignee: "John Doe",
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  },
];

// GraphQL type definitions
const typeDefs = `
  type Task {
    id: ID!
    title: String!
    description: String
    completed: Boolean!
    assignee: String
    createdAt: String!
  }
  type Query {
    tasks(completed: Boolean): [Task!]!
    task(id: ID!): Task
  }
  type Mutation {
    createTask(title: String!, description: String, assignee: String): Task!
    updateTask(id: ID!, title: String, description: String, completed: Boolean, assignee: String): Task
    deleteTask(id: ID!): Boolean!
  }
  type Subscription {
    taskAdded: Task!
    taskUpdated: Task!
    taskDeleted: ID!
    taskNotification: String!
  }
`;

// Notifikasi channel
const NOTIFICATION_CHANNEL = "TASK_NOTIFICATION";

// GraphQL resolvers
const resolvers = {
  Query: {
    tasks: (_, { completed }) => {
      if (typeof completed === "boolean") {
        return tasks.filter((task) => task.completed === completed);
      }
      return tasks;
    },
    task: (_, { id }) => tasks.find((task) => task.id === id),
  },

  Mutation: {
    createTask: (_, { title, description, assignee }) => {
      const newTask = {
        id: uuidv4(),
        title,
        description: description || null,
        completed: false,
        assignee: assignee || null,
        createdAt: new Date().toISOString(),
      };
      tasks.push(newTask);
      pubsub.publish("TASK_ADDED", { taskAdded: newTask });
      pubsub.publish(NOTIFICATION_CHANNEL, {
        taskNotification: `Tugas baru ditambahkan: ${title}`,
      });
      return newTask;
    },
    updateTask: (_, { id, title, description, completed, assignee }) => {
      const taskIndex = tasks.findIndex((task) => task.id === id);
      if (taskIndex === -1) throw new Error("Task not found");

      const originalTask = tasks[taskIndex];
      const updatedTask = {
        ...originalTask,
        title: title !== undefined ? title : originalTask.title,
        description:
          description !== undefined ? description : originalTask.description,
        completed: completed !== undefined ? completed : originalTask.completed,
        assignee: assignee !== undefined ? assignee : originalTask.assignee,
      };
      tasks[taskIndex] = updatedTask;

      pubsub.publish("TASK_UPDATED", { taskUpdated: updatedTask });
      if (originalTask.completed !== updatedTask.completed) {
        pubsub.publish(NOTIFICATION_CHANNEL, {
          taskNotification: `Tugas "${updatedTask.title}" ditandai ${
            updatedTask.completed ? "selesai" : "belum selesai"
          }.`,
        });
      }
      return updatedTask;
    },
    deleteTask: (_, { id }) => {
      const taskIndex = tasks.findIndex((task) => task.id === id);
      if (taskIndex === -1) return false;

      const deletedTask = tasks.splice(taskIndex, 1)[0];
      pubsub.publish("TASK_DELETED", { taskDeleted: id });
      pubsub.publish(NOTIFICATION_CHANNEL, {
        taskNotification: `Tugas dihapus: ${deletedTask.title}`,
      });
      return true;
    },
  },

  Subscription: {
    taskAdded: {
      subscribe: () => pubsub.asyncIterator(["TASK_ADDED"]),
    },
    taskUpdated: {
      subscribe: () => pubsub.asyncIterator(["TASK_UPDATED"]),
    },
    taskDeleted: {
      subscribe: () => pubsub.asyncIterator(["TASK_DELETED"]),
    },
    taskNotification: {
      subscribe: () => pubsub.asyncIterator([NOTIFICATION_CHANNEL]),
    },
  },
};

// --- STARTUP SERVER BARU (APOLLO 3) ---

async function startServer() {
  const app = express();

  // CORS middleware
  app.use(
    cors({
      origin: [
        "http://localhost:3000",
        "http://localhost:3002",
        "http://api-gateway:3000",
        "http://frontend-app:3002",
      ],
      credentials: true,
    })
  );

  // Health check endpoint
  app.get("/health", (req, res) => {
    res.json({
      status: "healthy",
      service: "task-service-graphql",
      timestamp: new Date().toISOString(),
      data: { tasks: tasks.length },
    });
  });

  // Buat HTTP server
  const httpServer = http.createServer(app);

  // Buat skema GraphQL
  const schema = makeExecutableSchema({ typeDefs, resolvers });

  // Buat WebSocket server untuk subscriptions
  const wsServer = new WebSocketServer({
    server: httpServer,
    path: "/graphql", // Sesuaikan path dengan endpoint GraphQL Anda
  });

  // Siapkan cleanup untuk WebSocket server
  const serverCleanup = useServer(
    {
      schema,
      context: (ctx) => {
        // Di sini Anda bisa menambahkan konteks untuk subscriptions
        // misalnya, memvalidasi token koneksi
        return { pubsub };
      },
    },
    wsServer
  );

  // Buat ApolloServer
  const server = new ApolloServer({
    schema,
    context: ({ req }) => ({
      req,
      userId: req.headers["x-user-id"],
      userEmail: req.headers["x-user-email"],
    }),
    plugins: [
      // Plugin untuk shutdown HTTP server dengan benar
      ApolloServerPluginDrainHttpServer({ httpServer }),

      // Plugin untuk cleanup WebSocket server
      {
        async serverWillStart() {
          return {
            async drainServer() {
              await serverCleanup.dispose();
            },
          };
        },
      },
      // Plugin logging Anda
      {
        requestDidStart() {
          return {
            willSendResponse(requestContext) {
              console.log(
                `GraphQL Operation: ${
                  requestContext.request.operationName || "Anonymous"
                }`
              );
            },
          };
        },
      },
    ],
  });

  await server.start();
  server.applyMiddleware({ app, path: "/graphql" });

  // Error handling
  app.use((err, req, res, next) => {
    console.error("Task Service Error:", err);
    res.status(500).json({
      error: "Internal server error",
      message:
        process.env.NODE_ENV === "development"
          ? err.message
          : "Something went wrong",
    });
  });

  // Jalankan server
  httpServer.listen(PORT, () => {
    console.log(`🚀 Task Service (GraphQL) running on port ${PORT}`);
    console.log(
      `🛰  GraphQL endpoint: http://localhost:${PORT}${server.graphqlPath}`
    );
    console.log(
      `📡 Subscriptions ready at ws://localhost:${PORT}${server.graphqlPath}`
    );
  });

  // Graceful shutdown
  process.on("SIGTERM", () => {
    console.log("SIGTERM received, shutting down gracefully");
    httpServer.close(() => {
      console.log("Process terminated");
    });
  });
}

startServer().catch((error) => {
  console.error("Failed to start Task server:", error);
  process.exit(1);
});
