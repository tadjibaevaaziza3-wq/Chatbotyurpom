import { registerAdapter } from "./adapter";
import { telegramAdapter } from "./telegram";

let registered = false;

export function ensureAdaptersRegistered(): void {
  if (registered) return;
  registerAdapter(telegramAdapter);
  // X, Meta, LinkedIn adapters registered as they pass review.
  registered = true;
}
