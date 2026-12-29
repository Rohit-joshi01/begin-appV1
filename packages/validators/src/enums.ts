/** Domain enumerations shared by the database schema, the API and future clients. */

export const WORKSPACE_ROLES = ['owner', 'admin', 'member'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const INVITATION_STATUSES = ['pending', 'accepted', 'declined', 'revoked'] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];

export const SOCIAL_PLATFORMS = [
  'github',
  'linkedin',
  'x',
  'website',
  'dribbble',
  'behance',
  'youtube',
  'other',
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

/**
 * Profile banners are picked from this fixed set of gradients; there is no upload. The first is
 * the default for every profile. Colours live in the web app's tokens.css (`--<name>-start`, `-main`, `-end`).
 */
export const PROFILE_BANNERS = [
  'coral',
  'marigold',
  'fern',
  'lagoon',
  'sky',
  'iris',
  'rose',
  'slate',
] as const;
export type ProfileBanner = (typeof PROFILE_BANNERS)[number];
export const DEFAULT_PROFILE_BANNER: ProfileBanner = 'coral';

export const PROJECT_STATUSES = ['active', 'on_hold', 'completed', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/**
 * - `workspace`: every workspace member can view.
 * - `private`: project members and workspace owners/admins only.
 * - `public`: as `workspace`, and every signed-in user sees the read-only venture page
 *   (`GET /ventures`). Only workspace owners/admins can choose it.
 */
export const PROJECT_VISIBILITIES = ['workspace', 'private', 'public'] as const;
export type ProjectVisibility = (typeof PROJECT_VISIBILITIES)[number];

export const PROJECT_ROLES = ['manager', 'member'] as const;
export type ProjectRole = (typeof PROJECT_ROLES)[number];

export const TASK_STATUSES = ['todo', 'in_progress', 'in_review', 'done', 'cancelled'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const TASK_ACTIVITY_TYPES = [
  'created',
  'updated',
  'status_changed',
  'assigned',
  'unassigned',
  'commented',
] as const;
export type TaskActivityType = (typeof TASK_ACTIVITY_TYPES)[number];

export const MILESTONE_STATUSES = ['open', 'completed'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const NOTIFICATION_TYPES = [
  'workspace_invitation',
  'workspace_member_added',
  'project_member_added',
  'task_assigned',
  'task_commented',
  'connection_request',
  'connection_accepted',
  'post_liked',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CONVERSATION_TYPES = ['direct', 'group'] as const;
export type ConversationType = (typeof CONVERSATION_TYPES)[number];

/**
 * A direct conversation between people with no connection and no shared venture starts as a
 * message request: `pending` until the recipient accepts it (or `declined`). Everything else,
 * groups and every conversation made before requests existed, is `accepted`.
 */
export const CONVERSATION_REQUEST_STATUSES = ['accepted', 'pending', 'declined'] as const;
export type ConversationRequestStatus = (typeof CONVERSATION_REQUEST_STATUSES)[number];

/** Which list of conversations: accepted ones, or message requests. */
export const CONVERSATION_BOXES = ['direct', 'requests'] as const;
export type ConversationBox = (typeof CONVERSATION_BOXES)[number];

/** `owner` manages a group's members; direct conversations only have `member`s. */
export const CONVERSATION_ROLES = ['owner', 'member'] as const;
export type ConversationRole = (typeof CONVERSATION_ROLES)[number];

export const MESSAGE_TYPES = ['text'] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

/**
 * Who may use a person's location in discovery:
 * - `distance`: nearby (radius) results, with an approximate distance and their area label.
 * - `area`: campus, locality and city results with the label only; never in radius results.
 * - `hidden`: their location is not used for anyone else.
 */
export const LOCATION_VISIBILITIES = ['distance', 'area', 'hidden'] as const;
export type LocationVisibility = (typeof LOCATION_VISIBILITIES)[number];

/** Place hierarchy below a country: region (state/province) → city → locality. */
export const PLACE_KINDS = ['region', 'city', 'locality'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

export const REPORT_REASONS = [
  'spam',
  'harassment',
  'fake_profile',
  'inappropriate',
  'safety',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const CONNECTION_STATUSES = ['pending', 'accepted', 'declined'] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUSES)[number];

/** What a person can save: a venture (its project) or an ask (open call, a task). */
export const SAVED_KINDS = ['venture', 'ask'] as const;
export type SavedKind = (typeof SAVED_KINDS)[number];
