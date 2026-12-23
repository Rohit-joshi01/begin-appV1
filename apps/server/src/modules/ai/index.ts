/**
 * AI module boundary. When a provider is chosen, implement `AiAssistant` in an
 * `ai.service.ts` here, configure credentials through env bindings, and add routes that run
 * the same project-access checks (`requireProjectAccess`) as the rest of the API.
 */
export type {
  AiAssistant,
  AiContext,
  ProjectSummary,
  SuggestedTask,
  SuggestTasksInput,
} from './ai.types';
