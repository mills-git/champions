import { PRIVATE_RULES } from "@champions/db";

/**
 * The anti-manipulation rules in force. Off while the site is private; switch to PUBLIC_RULES
 * before anyone outside the guest list can sign in.
 */
export const IDOL_RULES = PRIVATE_RULES;
