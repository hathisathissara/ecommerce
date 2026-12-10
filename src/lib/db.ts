// src/lib/db.ts
import dns from "node:dns";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error("Please define the MONGODB_URI environment variable inside .env.local");
}

const DNS_FALLBACK_CODES = new Set(["ENOTFOUND", "ETIMEOUT", "ESERVFAIL", "ECONNREFUSED", "EREFUSED"]);

async function connectWithDnsFallback(opts: mongoose.ConnectOptions) {
  dns.setDefaultResultOrder?.("ipv4first");

  try {
    return await mongoose.connect(MONGODB_URI, opts);
  } catch (error) {
    const err = error as NodeJS.ErrnoException | undefined;
    const isSrvLookupFailure =
      MONGODB_URI.startsWith("mongodb+srv://") &&
      (DNS_FALLBACK_CODES.has(err?.code || "") ||
        (err?.message || "").includes("querySrv"));

    if (!isSrvLookupFailure) {
      throw error;
    }

    // Home/router DNS on Windows often drops SRV/TXT queries; retry via public resolvers.
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    return await mongoose.connect(MONGODB_URI, opts);
  }
}

let cached = (global as any).mongoose;

if (!cached) {
  cached = (global as any).mongoose = { conn: null, promise: null };
}

async function connectDB() {
  const connection = mongoose.connection;
  if (connection.readyState === 1 && connection.db) {
    cached.conn = mongoose;
    cached.promise = Promise.resolve(mongoose);
    return cached.conn;
  }

  if (connection.readyState === 1) {
    cached.conn = null;
    cached.promise = null;
    throw new Error("MongoDB reports a ready state without an initialized database.");
  }

  if (connection.readyState === 2) {
    if (!cached.promise) {
      cached.promise = connection.asPromise().then(() => mongoose);
    }
  } else {
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = connectWithDnsFallback(opts).then((mongooseInstance) => {
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.conn = null;
    cached.promise = null;
    throw e;
  }

  if (Number(connection.readyState) !== 1 || !connection.db) {
    cached.conn = null;
    cached.promise = null;
    throw new Error("MongoDB connection completed without a ready database.");
  }

  return cached.conn;
}

export default connectDB;