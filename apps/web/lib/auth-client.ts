import { createAuthClient } from "better-auth/react";

// No base URL: requests go to whichever address the page was opened at.
export const authClient = createAuthClient();
