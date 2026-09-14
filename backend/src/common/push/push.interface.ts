export interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export interface PushResult {
  // Tokens FCM reported as dead (uninstalled app, expired registration,
  // etc.) — the caller is responsible for pruning these from storage.
  invalidTokens: string[];
}

// Same interface-boundary shape as MailProvider (common/mail/) — FCM is the
// only real implementation today (push isn't a "swap provider" ask the way
// mail was), but keeping the same convention makes this trivially fakeable
// and consistent with how every other external integration in this codebase
// is isolated.
export interface PushProvider {
  send(tokens: string[], message: PushMessage): Promise<PushResult>;
}

export const PUSH_PROVIDER = Symbol('PUSH_PROVIDER');
