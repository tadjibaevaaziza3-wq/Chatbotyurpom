import {
  generatePost,
  regenerateImage,
  regenerateText,
} from "./functions/generate-post";
import { publishPost } from "./functions/publish-post";
import { schedulerTick } from "./functions/scheduler";

export const functions = [
  generatePost,
  regenerateText,
  regenerateImage,
  publishPost,
  schedulerTick,
];

export { inngest } from "./client";
