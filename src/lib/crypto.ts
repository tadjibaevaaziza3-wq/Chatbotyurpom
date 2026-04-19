import { gcm } from "@noble/ciphers/aes";
import { randomBytes } from "@noble/ciphers/webcrypto";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/ciphers/utils";

function key(): Uint8Array {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || hex.length !== 64) {
    throw new Error("ENCRYPTION_KEY must be 32-byte hex (64 chars)");
  }
  return hexToBytes(hex);
}

export function encrypt(plaintext: string): string {
  const nonce = randomBytes(12);
  const cipher = gcm(key(), nonce);
  const ciphertext = cipher.encrypt(utf8ToBytes(plaintext));
  return `${bytesToHex(nonce)}:${bytesToHex(ciphertext)}`;
}

export function decrypt(payload: string): string {
  const [nonceHex, ctHex] = payload.split(":");
  if (!nonceHex || !ctHex) throw new Error("invalid ciphertext payload");
  const cipher = gcm(key(), hexToBytes(nonceHex));
  const plaintext = cipher.decrypt(hexToBytes(ctHex));
  return new TextDecoder().decode(plaintext);
}
