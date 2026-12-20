import { describe, expect, it } from "vitest";
import { redact } from "@/features/overpay/redact";

// Secrets are built from parts so the repo's secret scanner does not see a literal one.
const BECH = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const bech = (n: number) => Array.from({ length: n }, (_, i) => BECH[(i * 7) % BECH.length]).join("");
const WORDS = ["abandon", "ability", "able", "about", "above", "absent", "absorb", "abstract"];
// a real testnet txid of ours, from docs/evidence.json
const TXID = "16239733864de03f80950d4047ba298f4773e2b2b5c9eb77d57f344b9be5c004";
const HEX = "9f".repeat(32);
const seed = Array.from({ length: 24 }, (_, i) => WORDS[i % WORDS.length]).join(" ");

describe("redact masks secrets", () => {
  it.each([
    ["a private key block", `key:\n-----BEGIN ${"RSA "}PRIVATE KEY-----\nMIIBOgIBAAJBAK\n-----END RSA PRIVATE KEY-----\nend`, "[private-key]"],
    ["a Sapling spending key", `mine is ${"secret-extended-key-" + "main1"}${bech(120)} ok`, "[zcash-key]"],
    ["a unified viewing key", `fvk ${"uview" + "1"}${bech(80)}`, "[zcash-key]"],
    ["a 24-word seed", `my seed: ${seed}.`, "[seed]"],
    ["an OpenAI-style key", `use ${"sk-" + "proj-"}${"aB3".repeat(8)} here`, "[api-key]"],
    ["a GitHub token", `token ${"ghp" + "_"}${"aB3x".repeat(9)}`, "[api-key]"],
    ["an AWS access key id", `id ${"AKIA" + "ABCDEFGHIJKLMNOP"} end`, "[api-key]"],
    ["a card number with spaces", "card 4111 1111 1111 1111 exp 12/29", "[card]"],
    ["a card number without spaces", "pay 5555555555554444 now", "[card]"],
    ["an IBAN", "send to GB82 WEST 1234 5698 7654 32 today", "[iban]"],
    ["a Kazakh IBAN", "счёт KZ86125KZT5004100100", "[iban]"],
    ["an email address", "write to ops.team+z402@example.com please", "[email]"],
    ["a long hex secret", `secret=${"9f".repeat(20)}`, "[secret]"],
    ["64 hex digits nobody names", `Summarize this: ${HEX}`, "[secret]"],
    ["64 hex digits named as a key", `private key ${HEX}`, "[secret]"],
    ["a key in a sentence about a transaction", `To sign the transaction use key ${HEX}`, "[secret]"],
    ["a hash of a secret", `the password hash is ${HEX}`, "[secret]"],
    ["a secret in the sentence after a transaction", `I sent the transaction. Now store ${HEX}`, "[secret]"],
    ["a secret far behind the word transaction", `the transaction failed, my wallet shows ${HEX}`, "[secret]"],
    ["a shorter hex run named as a txid", `txid ${"9f".repeat(20)}`, "[secret]"],
    ["a mixed case run named as a txid", `txid ${"9F".repeat(16)}${"9f".repeat(16)}`, "[secret]"],
    ["a Russian secret", `мой ключ от блокнота ${HEX}`, "[secret]"],
    ["a word that only starts like block", `мой блокнот ${HEX}`, "[secret]"],
    ["a secret named early in the sentence", `My private key, which I used last week to sign that old transaction: ${HEX}`, "[secret]"],
    ["a secret named after it", `hash ${HEX} is my password`, "[secret]"],
    ["a secret named on the line before", `my seed\nhash: ${HEX}`, "[secret]"],
    ["a secret named in the next sentence", `hash ${HEX}. That is my private key.`, "[secret]"],
    ["a secret named far back in a very long sentence", `my private key, ${"and so on, ".repeat(80)} hash ${HEX}`, "[secret]"],
    ["other words between the name and the digits", `hash of my code ${HEX}`, "[secret]"],
    ["a long base64 secret", `blob ${"Zm9vYmFy".repeat(4)}QmF6MTIz== end`, "[secret]"],
  ])("masks %s", (_name, input, tag) => {
    const out = redact(input);
    expect(out.text).toContain(tag);
    expect(out.redacted).toBe(1);
  });

  it("counts every secret and keeps the words around them", () => {
    const out = redact("Card 4111111111111111, mail a@b.co, again 4111111111111111.");
    expect(out).toEqual({ text: "Card [card], mail [email], again [card].", redacted: 3 });
  });
});

it("stays fast on a long text made to slow it down", () => {
  const started = performance.now();
  for (const filler of ["hash ", "tx id ", "1".repeat(64) + " ", "9f".repeat(32) + ", "]) redact(`${filler.repeat(Math.ceil(8000 / filler.length))}x ${HEX}`);
  expect(performance.now() - started).toBeLessThan(1_000);
});

describe("redact leaves ordinary text alone", () => {
  const prose = Array.from({ length: 30 }, (_, i) => ["the", "agent", "pays", "for", "each", "call"][i % 6]).join(" ");

  it.each([
    ["plain prose", "Zcash keeps the sender, receiver and amount private. Agents pay per call."],
    ["a long lowercase sentence with ordinary short words", prose],
    ["amounts and dates", "Price 0.0001 ZEC, 100000 zatoshi, paid on 2026-12-20 at 18:00, total 1,234,567.89 KZT."],
    ["a phone number", "Call +7 701 123 4567 or 8 (727) 250 00 00."],
    ["a long number that fails Luhn", "Order 4111111111111112 shipped."],
    ["a code that looks like an IBAN but fails the check", "Ref GB00 WEST 1234 5698 7654 32."],
    ["a unified address", `pay u1${bech(100)} please`],
    ["a call id and short hex", "Call v3nclzlx1s9k, colour #a1b2c3, id 9f86d081."],
    ["a txid", `Paid with txid ${TXID} on testnet.`],
    ["a txid after a colon", `tx: ${TXID}`],
    ["an upper case transaction hash", `The transaction hash is ${TXID.toUpperCase()}.`],
    ["a block hash", `It is in block 4762847, hash ${TXID}`],
    ["a list of txids", `txids: ${TXID}, ${HEX} and ${TXID}`],
    ["an explorer link", `See https://api.testnet.zecblock.com/v1/transactions/${TXID} for it.`],
    ["a txid in Russian", `Транзакция ${TXID} подтверждена.`],
    ["a URL", "See https://z402.anxchywl.dev/calls/v3nclzlx1s9k for the receipt."],
    ["Russian and Kazakh text", "Агент оплачивает каждый запрос. Әр сұрау үшін төлем."],
    ["an empty string", ""],
  ])("keeps %s", (_name, input) => {
    expect(redact(input)).toEqual({ text: input, redacted: 0 });
  });
});
