#!/usr/bin/env node
// Checks the SPF, DKIM and DMARC DNS records for a sending domain.
//
// Usage:
//   node scripts/check-email-auth.mjs lumosstore.com
//   node scripts/check-email-auth.mjs lumosstore.com --selector resend
//
// The authoritative DKIM selector and public key are issued by the email
// provider (for Resend: Domains -> your domain -> DKIM). Pass it explicitly
// when it is not one of the common defaults.

import { promises as dns } from "node:dns";

const DEFAULT_DKIM_SELECTORS = ["resend", "google", "default", "selector1", "selector2", "mail"];

let domain = "";
const selectorsFromArgs = [];
for (let index = 0; index < process.argv.length; index += 1) {
  const arg = process.argv[index + 2];
  if (!arg) break;
  if (arg === "--selector") {
    const value = process.argv[index + 3];
    if (!value || value.startsWith("--")) {
      console.error("--selector requires a value, for example: --selector resend");
      process.exit(2);
    }
    selectorsFromArgs.push(value.trim());
    index += 1;
  } else if (arg.startsWith("--")) {
    console.error(`Unknown option: ${arg}`);
    process.exit(2);
  } else if (!domain) {
    domain = arg.trim();
  }
}

if (!domain) {
  console.error("Usage: node scripts/check-email-auth.mjs <domain> [--selector <dkim-selector>]");
  process.exit(2);
}

const txt = async (name) => {
  try {
    const records = await dns.resolveTxt(name);
    return records.map((chunks) => chunks.join(""));
  } catch (error) {
    if (["ENOTFOUND", "ENODATA", "ESERVFAIL", "ETIMEOUT"].includes(error.code)) return [];
    throw error;
  }
};

const results = [];
const record = (label, status, detail) => {
  results.push({ label, status, detail });
};

const spfRecords = (await txt(domain)).filter((value) => /^v=spf1(\s|$)/i.test(value));
if (spfRecords.length === 1) {
  record("SPF", "PASS", spfRecords[0]);
} else if (spfRecords.length === 0) {
  record("SPF", "MISSING", `No v=spf1 TXT record on ${domain}`);
} else {
  record("SPF", "INVALID", `Multiple SPF records found (${spfRecords.length}); only one is allowed`);
}

const dmarcRecords = (await txt(`_dmarc.${domain}`)).filter((value) => /^v=DMARC1(\s|;|$)/i.test(value));
if (dmarcRecords.length === 1) {
  const hasPolicy = /(?:^|;)\s*p\s*=\s*(none|quarantine|reject)\b/i.test(dmarcRecords[0]);
  record("DMARC", hasPolicy ? "PASS" : "INVALID", dmarcRecords[0]);
} else if (dmarcRecords.length === 0) {
  record("DMARC", "MISSING", `No v=DMARC1 TXT record on _dmarc.${domain}`);
} else {
  record("DMARC", "INVALID", `Multiple DMARC records found (${dmarcRecords.length})`);
}

const selectors = [...new Set([...selectorsFromArgs, ...DEFAULT_DKIM_SELECTORS])];
const foundSelectors = [];
for (const selector of selectors) {
  const name = `${selector}._domainkey.${domain}`;
  const records = (await txt(name)).filter((value) => /(?:^|;)\s*p\s*=/i.test(value));
  if (records.length > 0) {
    foundSelectors.push(selector);
    record(`DKIM (${selector})`, "PASS", records[0].replace(/p=[A-Za-z0-9+/=]+/, "p=<public key>"));
  }
}
if (foundSelectors.length === 0) {
  record(
    "DKIM",
    "MISSING",
    `No public key found for selectors: ${selectors.join(", ")} (use --selector with your provider's value)`,
  );
}

let mxRecords = [];
try {
  mxRecords = await dns.resolveMx(domain);
} catch {
  // Not required for authentication, but useful for bounce handling.
}
record("MX", mxRecords.length > 0 ? "INFO" : "MISSING", mxRecords.length > 0 ? mxRecords.map((mx) => `${mx.exchange} (${mx.priority})`).join(", ") : "No MX record (bounces cannot be received)");

for (const { label, status, detail } of results) {
  console.log(`${status.padEnd(8)} ${label.padEnd(16)} ${detail}`);
}

const failed = results.some(({ status }) => status === "MISSING" || status === "INVALID");
if (failed) {
  console.log("\nAuthentication is incomplete. Add the missing records at your DNS provider and re-run this check.");
  process.exit(1);
}
console.log("\nSPF and DMARC are present and DKIM was found for at least one selector.");
