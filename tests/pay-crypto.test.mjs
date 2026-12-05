// Санҷиши ёрдамчиҳои имзо ва маблағ: node --experimental-strip-types tests/pay-crypto.test.mjs
import assert from "node:assert/strict";
import { hmacHex, verifyHmac, somoniToDiram, safeEqual, UUID_RE } from "../supabase/functions/_shared/crypto.ts";

const sig = await hmacHex("s3cret", '{"a":1}');
assert.equal(sig.length, 64);
assert.equal(await verifyHmac("s3cret", '{"a":1}', sig), true, "имзои дуруст");
assert.equal(await verifyHmac("s3cret", '{"a":1}', sig.toUpperCase()), true, "ҳарфи калон ҳам");
assert.equal(await verifyHmac("s3cret", '{"a":2}', sig), false, "тани дигар");
assert.equal(await verifyHmac("other", '{"a":1}', sig), false, "сири дигар");
assert.equal(await verifyHmac("", '{"a":1}', sig), false, "сир холӣ → рад");
assert.equal(await verifyHmac(undefined, '{"a":1}', sig), false, "сир нест → рад");
assert.equal(await verifyHmac("s3cret", '{"a":1}', null), false, "имзо нест → рад");
assert.equal(await verifyHmac("s3cret", '{"a":1}', ""), false, "имзо холӣ → рад");
assert.equal(safeEqual("ab", "abc"), false);
assert.equal(safeEqual("abc", "abc"), true);

for (const [v, e] of [[15, 1500], ["15", 1500], ["15.00", 1500], ["15.5", 1550], ["15,05", 1505], ["0.01", 1], ["1", 100]])
  assert.equal(somoniToDiram(v), e, `somoniToDiram(${v})`);
for (const v of ["", null, undefined, "abc", "-1", "1.234", "1e3", "15.", ".5", "1 5"])
  assert.equal(somoniToDiram(v), null, `somoniToDiram(${v}) must be null`);

assert.ok(UUID_RE.test("123e4567-e89b-12d3-a456-426614174000"));
assert.ok(!UUID_RE.test("123e4567"));
console.log("ҲАМА ГУЗАШТ (имзо ва маблағ)");
