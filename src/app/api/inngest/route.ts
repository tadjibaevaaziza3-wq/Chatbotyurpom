import { serve } from "inngest/next";
import { inngest, functions } from "@/inngest";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions,
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;
