import { describe, expect, it } from "vitest";
import { toCents } from "@/lib/money";
import { encrypt, decrypt } from "@/lib/crypto";
import crypto from "node:crypto";

describe("toCents", () => {
  it.each([
    [12.34, 1234], [0.1 + 0.2, 30], ["-5.5", -550], ["7", 700], [-0.0, 0], [1e6, 100_000_000],
  ])("%s → %s", (input, out) => expect(toCents(input)).toBe(out));
  it("rejects junk", () => expect(() => toCents("1.234")).toThrow());
});

describe("crypto", () => {
  const key = crypto.randomBytes(32).toString("base64");
  it("round-trips and uses a fresh IV", () => {
    const a = encrypt("access-sandbox-123", key);
    expect(a).not.toBe(encrypt("access-sandbox-123", key));
    expect(decrypt(a, key)).toBe("access-sandbox-123");
  });
  it("detects tampering", () => {
    const buf = Buffer.from(encrypt("secret", key), "base64");
    buf[buf.length - 1] ^= 1;
    expect(() => decrypt(buf.toString("base64"), key)).toThrow();
  });
});
