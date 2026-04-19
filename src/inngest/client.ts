import { Inngest } from "inngest";

export const inngest = new Inngest({
  id: "social-agent",
  eventKey: process.env.INNGEST_EVENT_KEY,
});

export type Events = {
  "post/generate.requested": {
    data: {
      postId: string;
      chatId: number;
      platform: string;
      topic?: string;
    };
  };
  "post/regenerate_text.requested": {
    data: { postId: string; chatId: number };
  };
  "post/regenerate_image.requested": {
    data: { postId: string; chatId: number; userPrompt?: string };
  };
  "post/publish.requested": { data: { postId: string } };
  "scheduler/tick": { data: Record<string, never> };
};
