import {
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import type * as StageApi from "@/convex/operations/stageConversations";
export type {
  StageConversation,
  StageConversationSelection,
} from "@/convex/operations/stageConversationsContracts";
type Api = ApiFromModules<{ stage: typeof StageApi }>["stage"];
export const stageConversationsAvailable = makeFunctionReference<
  "query",
  FunctionArgs<Api["available"]>,
  FunctionReturnType<Api["available"]>
>("operations/stageConversations:available");
export const stageConversationsPage = makeFunctionReference<
  "query",
  FunctionArgs<Api["page"]>,
  FunctionReturnType<Api["page"]>
>("operations/stageConversations:page");
