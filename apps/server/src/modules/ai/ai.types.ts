/**
 * Contract for future AI-assisted execution features (e.g. drafting tasks from a goal,
 * summarising project progress). No provider is integrated yet; nothing implements this.
 */
export interface AiContext {
  userId: string;
  workspaceId: string;
  projectId?: string;
}

export interface SuggestTasksInput {
  goal: string;
  maxTasks?: number;
}

export interface SuggestedTask {
  title: string;
  description: string | null;
}

export interface ProjectSummary {
  summary: string;
  risks: string[];
}

export interface AiAssistant {
  suggestTasks(context: AiContext, input: SuggestTasksInput): Promise<SuggestedTask[]>;
  summarizeProject(context: AiContext): Promise<ProjectSummary>;
}
