// src/lib/db.ts
import dns from "node:dns";
import type { LookupOneOptions } from "node:dns";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error("Please define the MONGODB_URI environment variable inside .env.local");
}

const DNS_FALLBACK_CODES = new Set([
  "ENOTFOUND",
  "ETIMEOUT",
  "ESERVFAIL",
  "ECONNREFUSED",
  "EREFUSED",
  "EAI_AGAIN",
]);

const INITIAL_DNS_SERVERS = dns.getServers();
const PUBLIC_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];
const PING_INTERVAL_MS = 5000;
const PING_TIMEOUT_MS = 2500;

const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(PUBLIC_DNS_SERVERS);

type LookupCallback = (
  err: NodeJS.ErrnoException | null,
  address: string | dns.LookupAddress[],
  family?: number,
) => void;

function lookupWithFallback(
  hostname: string,
  options: LookupOneOptions | number | LookupCallback,
  callback?: LookupCallback,
) {
  const cb: LookupCallback =
    typeof options === "function" ? options : (callback as LookupCallback);
  const opts = typeof options === "function" || typeof options === "number" ? {} : options;
  const wantsAll = Boolean((opts as { all?: boolean })?.all);

  dns.lookup(hostname, opts, (err, address, family) => {
    if (!err) {
      cb(null, address, family);
      return;
    }

    fallbackResolver.resolve4(hostname, (resolveErr, addresses) => {
      if (resolveErr || !addresses?.length) {
        cb(err, wantsAll ? [] : "");
        return;
      }
      if (wantsAll) {
        cb(
          null,
          addresses.map((ip) => ({ address: ip, family: 4 })),
        );
        return;
      }
      cb(null, addresses[0], 4);
    });
  });
}

async function resetMongooseConnection() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect().catch(() => {});
  }
}

async function connectWithDnsFallback(opts: mongoose.ConnectOptions) {
  dns.setDefaultResultOrder?.("ipv4first");

  const isSrvUri = MONGODB_URI.startsWith("mongodb+srv://");
  if (isSrvUri) {
    // Hotspot and home-router DNS on Windows often drop Atlas SRV/CNAME lookups.
    dns.setServers(PUBLIC_DNS_SERVERS);
  }

  const connectOpts = {
    family: 4,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
    socketTimeoutMS: 45000,
    heartbeatFrequencyMS: 10000,
    lookup: lookupWithFallback,
    ...opts,
  } as mongoose.ConnectOptions;

  try {
    return await mongoose.connect(MONGODB_URI, connectOpts);
  } catch (error) {
    const err = error as (NodeJS.ErrnoException & { name?: string }) | undefined;
    const isNetworkOrDnsError =
      err?.name === "MongooseServerSelectionError" ||
      DNS_FALLBACK_CODES.has(err?.code || "") ||
      (err?.message || "").includes("querySrv");

    if (!isNetworkOrDnsError) {
      throw error;
    }

    // Clear any half-open/dirty topology state before retrying after a network switch.
    await resetMongooseConnection();

    if (isSrvUri && INITIAL_DNS_SERVERS.length > 0) {
      // Some networks/hotspots block external DNS (8.8.8.8/1.1.1.1); fall back to OS DNS.
      dns.setServers(INITIAL_DNS_SERVERS);
    }

    return await mongoose.connect(MONGODB_URI, connectOpts);
  }
}

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
  lastPingAt: number;
  listenersAttached: boolean;
}

const globalWithMongoose = global as typeof globalThis & {
  mongoose?: MongooseCache;
};

const cached: MongooseCache =
  globalWithMongoose.mongoose ??
  (globalWithMongoose.mongoose = {
    conn: null,
    promise: null,
    lastPingAt: 0,
    listenersAttached: false,
  });

function attachConnectionListeners() {
  if (cached.listenersAttached) return;
  cached.listenersAttached = true;

  const invalidate = () => {
    cached.conn = null;
    cached.promise = null;
    cached.lastPingAt = 0;
  };

  mongoose.connection.on("disconnected", invalidate);
  mongoose.connection.on("close", invalidate);
  mongoose.connection.on("error", invalidate);
}

async function isConnectionAlive(): Promise<boolean> {
  const db = mongoose.connection.db;
  if (!db) return false;

  if (Date.now() - cached.lastPingAt < PING_INTERVAL_MS) {
    return true;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.admin().ping(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("MongoDB ping timeout")), PING_TIMEOUT_MS);
      }),
    ]);
    cached.lastPingAt = Date.now();
    return true;
  } catch {
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function connectDB() {
  attachConnectionListeners();

  const connection = mongoose.connection;
  if (connection.readyState === 1 && connection.db) {
    if (await isConnectionAlive()) {
      cached.conn = mongoose;
      cached.promise = Promise.resolve(mongoose);
      return cached.conn;
    }
    // Socket is stale after a network change; drop it and reconnect.
    await resetMongooseConnection();
    cached.conn = null;
    cached.promise = null;
    cached.lastPingAt = 0;
  } else if (connection.readyState === 1) {
    cached.conn = null;
    cached.promise = null;
    cached.lastPingAt = 0;
    await resetMongooseConnection();
  }

  if (connection.readyState === 2) {
    if (!cached.promise) {
      cached.promise = connection.asPromise().then(() => mongoose);
    }
  } else {
    if (connection.readyState === 3) {
      await resetMongooseConnection();
    }
    cached.conn = null;
    cached.promise = null;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    cached.promise = connectWithDnsFallback(opts).then((mongooseInstance) => {
      cached.lastPingAt = Date.now();
      return mongooseInstance;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.conn = null;
    cached.promise = null;
    cached.lastPingAt = 0;
    throw e;
  }

  if (Number(connection.readyState) !== 1 || !connection.db) {
    cached.conn = null;
    cached.promise = null;
    cached.lastPingAt = 0;
    throw new Error("MongoDB connection completed without a ready database.");
  }

  return cached.conn;
}

export default connectDB;