import {
  generatePost,
  regenerateImage,
  regenerateText,
} from "./functions/generate-post";
import { publishPost } from "./functions/publish-post";
import { schedulerTick } from "./functions/scheduler";
import {
  dripTick,
  generatePromoCampaign,
  onLeadCaptured,
} from "./functions/marketing";

export const functions = [
  generatePost,
  regenerateText,
  regenerateImage,
  publishPost,
  schedulerTick,
  onLeadCaptured,
  dripTick,
  generatePromoCampaign,
];

export { inngest } from "./client";
