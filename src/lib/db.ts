// src/lib/db.ts
import dns from "node:dns";
import type { LookupOneOptions } from "node:dns";
import mongoose from "mongoose";

const MONGODB_URI = process.env.MONGODB_URI!;

if (!MONGODB_URI) {
  throw new Error("Please define the MONGODB_URI environment variable inside .env.local");
}

const DNS_FALLBACK_CODES = new Set(["ENOTFOUND", "ETIMEOUT", "ESERVFAIL", "ECONNREFUSED", "EREFUSED"]);

const fallbackResolver = new dns.Resolver();
fallbackResolver.setServers(["8.8.8.8", "1.1.1.1"]);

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

  dns.lookup(hostname, opts, (err, address, family) => {
    if (!err) {
      cb(null, address, family);
      return;
    }

    fallbackResolver.resolve4(hostname, (resolveErr, addresses) => {
      if (resolveErr || !addresses?.length) {
        cb(err, "");
        return;
      }
      if ((opts as { all?: boolean })?.all) {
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

async function connectWithDnsFallback(opts: mongoose.ConnectOptions) {
  dns.setDefaultResultOrder?.("ipv4first");

  if (MONGODB_URI.startsWith("mongodb+srv://")) {
    // Hotspot and home-router DNS on Windows often drop Atlas SRV/CNAME lookups.
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }

  const connectOpts = {
    family: 4,
    serverSelectionTimeoutMS: 10000,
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

    if (!isNetworkOrDnsError || !MONGODB_URI.startsWith("mongodb+srv://")) {
      throw error;
    }

    dns.setServers(["8.8.8.8", "1.1.1.1"]);
    return await mongoose.connect(MONGODB_URI, connectOpts);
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