import axios, { type AxiosResponse } from "axios";
import { Agent as HttpAgent } from "node:http";
import { Agent as HttpsAgent } from "node:https";
import { lookup as dnsLookup } from "node:dns";
import { lookup as dnsLookupPromise } from "node:dns/promises";
import net, { type LookupFunction } from "node:net";
import { AppError, errorMessage } from "./errors.js";

const MAX_REDIRECTS = 5;
const BLOCKED_HOSTNAMES = new Set(["localhost", "metadata.google.internal"]);
const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal"];

// Private, link-local, loopback, multicast, documentation, and reserved ranges.
const blockedAddresses = new net.BlockList();
blockedAddresses.addSubnet("0.0.0.0", 8, "ipv4");
blockedAddresses.addSubnet("10.0.0.0", 8, "ipv4");
blockedAddresses.addSubnet("100.64.0.0", 10, "ipv4");
blockedAddresses.addSubnet("127.0.0.0", 8, "ipv4");
blockedAddresses.addSubnet("169.254.0.0", 16, "ipv4");
blockedAddresses.addSubnet("172.16.0.0", 12, "ipv4");
blockedAddresses.addSubnet("192.0.0.0", 24, "ipv4");
blockedAddresses.addSubnet("192.0.2.0", 24, "ipv4");
blockedAddresses.addSubnet("192.168.0.0", 16, "ipv4");
blockedAddresses.addSubnet("198.18.0.0", 15, "ipv4");
blockedAddresses.addSubnet("198.51.100.0", 24, "ipv4");
blockedAddresses.addSubnet("203.0.113.0", 24, "ipv4");
blockedAddresses.addSubnet("224.0.0.0", 4, "ipv4");
blockedAddresses.addSubnet("240.0.0.0", 4, "ipv4");
blockedAddresses.addSubnet("::", 128, "ipv6");
blockedAddresses.addSubnet("::1", 128, "ipv6");
blockedAddresses.addSubnet("64:ff9b::", 96, "ipv6");
blockedAddresses.addSubnet("100::", 64, "ipv6");
blockedAddresses.addSubnet("2001:db8::", 32, "ipv6");
blockedAddresses.addSubnet("fc00::", 7, "ipv6");
blockedAddresses.addSubnet("fe80::", 10, "ipv6");
blockedAddresses.addSubnet("ff00::", 8, "ipv6");

function ipv6ToIpv4(address: string): string | null {
  const lower = address.toLowerCase().split("%")[0] ?? "";

  const dotted = lower.match(/^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (dotted?.[1]) return dotted[1];

  const hex = lower.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex?.[1] && hex[2]) {
    const high = parseInt(hex[1], 16);
    const low = parseInt(hex[2], 16);
    return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
  }

  return null;
}

/**
 * Returns true for addresses that must never be fetched (private, loopback,
 * link-local, multicast, documentation, and IPv4-mapped IPv6 equivalents).
 */
export function isPrivateAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return blockedAddresses.check(address, "ipv4");
  if (family === 6) {
    const mappedIpv4 = ipv6ToIpv4(address);
    if (mappedIpv4) return blockedAddresses.check(mappedIpv4, "ipv4");
    return blockedAddresses.check(address.toLowerCase().split("%")[0] ?? "", "ipv6");
  }
  // Unparseable addresses are treated as unsafe.
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (BLOCKED_HOSTNAMES.has(normalized)) return true;
  return BLOCKED_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix));
}

/**
 * Validates that a URL is http(s), has no embedded credentials, and resolves
 * only to public IP addresses.
 */
export async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new AppError("INVALID_URL", "Please provide a valid URL.", 400);
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new AppError("INVALID_URL", "Only http(s) URLs are supported.", 400);
  }
  if (url.username || url.password) {
    throw new AppError("INVALID_URL", "URLs with embedded credentials are not supported.", 400);
  }

  const hostname = url.hostname.toLowerCase();
  if (!hostname || isBlockedHostname(hostname)) {
    throw new AppError("URL_NOT_ALLOWED", "This URL is not allowed.", 400);
  }

  const unwrappedHost = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(unwrappedHost)) {
    if (isPrivateAddress(unwrappedHost)) {
      throw new AppError("URL_NOT_ALLOWED", "This URL is not allowed.", 400);
    }
    return url;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dnsLookupPromise(unwrappedHost, { all: true, verbatim: true });
  } catch {
    throw new AppError("DNS_RESOLUTION_FAILED", "Could not resolve the URL host.", 400);
  }

  if (
    addresses.length === 0 ||
    addresses.some((entry) => isPrivateAddress(entry.address))
  ) {
    throw new AppError("URL_NOT_ALLOWED", "This URL is not allowed.", 400);
  }

  return url;
}

// Re-check every DNS lookup made by the HTTP client so DNS rebinding cannot
// bypass the pre-request validation above.
const safeLookup = ((
  hostname: string,
  options: { all?: boolean },
  callback: (err: Error | null, address: string | Array<{ address: string; family: number }>, family: number) => void
) => {
  dnsLookup(hostname, { ...options, all: true, verbatim: true }, (err, addresses) => {
    if (err) {
      callback(err, "", 0);
      return;
    }
    const list = Array.isArray(addresses) ? addresses : [];
    if (list.length === 0 || list.some((entry) => isPrivateAddress(entry.address))) {
      const blocked = Object.assign(new Error("URL host resolves to a private address"), {
        code: "EAI_FAIL",
      });
      callback(blocked, "", 0);
      return;
    }
    if (options?.all) {
      callback(null, list, 0);
      return;
    }
    const first = list[0]!;
    callback(null, first.address, first.family);
  });
}) as unknown as LookupFunction;

const safeHttpAgent = new HttpAgent({ lookup: safeLookup });
const safeHttpsAgent = new HttpsAgent({ lookup: safeLookup });

interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
}

export interface FetchedFile {
  url: string;
  buffer: Buffer;
  contentType: string;
  contentDisposition?: string;
}

const REFUSED_STATUSES = new Set([401, 403]);
const MISSING_STATUSES = new Set([404, 410]);

function statusError(status: number): AppError {
  if (REFUSED_STATUSES.has(status)) {
    return new AppError("URL_PRIVATE", "The URL is not open to everyone.", 422);
  }
  if (MISSING_STATUSES.has(status)) {
    return new AppError("URL_NOT_FOUND", "Nothing was found at this URL.", 422);
  }
  if (status === 429) return new AppError("URL_BUSY", "The website is limiting requests right now.", 503);
  return new AppError("URL_FETCH_FAILED", `Could not fetch the provided URL (status ${status}).`, 502);
}

/**
 * Downloads a public URL, validating every redirect hop and rejecting
 * private-network destinations.
 */
export async function safeFetchFile(
  rawUrl: string,
  options: SafeFetchOptions = {}
): Promise<FetchedFile> {
  let currentUrl = rawUrl;
  const timeout = options.timeoutMs ?? 8000;
  const maxBytes = options.maxBytes ?? 2_000_000;

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount++) {
    const safeUrl = await assertPublicHttpUrl(currentUrl);

    let response: AxiosResponse<ArrayBuffer | Buffer>;
    try {
      response = await axios.get<ArrayBuffer | Buffer>(safeUrl.toString(), {
        responseType: "arraybuffer",
        maxRedirects: 0,
        validateStatus: () => true,
        timeout,
        maxContentLength: maxBytes,
        maxBodyLength: maxBytes,
        httpAgent: safeHttpAgent,
        httpsAgent: safeHttpsAgent,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/pdf,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5",
          ...options.headers,
        },
      });
    } catch (err) {
      if (/maxContentLength/.test(errorMessage(err))) {
        throw new AppError("URL_TOO_LARGE", "The file at this URL is too large.", 422);
      }
      throw new AppError("URL_FETCH_FAILED", "Could not fetch the provided URL.", 502);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers?.["location"];
      if (!location || redirectCount === MAX_REDIRECTS) break;
      currentUrl = new URL(String(location), safeUrl).toString();
      continue;
    }
    if (response.status < 200 || response.status >= 300) throw statusError(response.status);

    const { data, headers } = response;
    return {
      url: safeUrl.toString(),
      buffer: Buffer.isBuffer(data) ? data : Buffer.from(data ?? ""),
      contentType: String(headers?.["content-type"] ?? ""),
      contentDisposition: headers?.["content-disposition"] as string | undefined,
    };
  }

  throw new AppError("TOO_MANY_REDIRECTS", "The URL redirected too many times.", 400);
}
