// Email sign-in links put tokens in the page address (#access_token=..., ?code=...).
const SENSITIVE_PARAMS = /([?&#](?:access_token|refresh_token|provider_token|token_hash|token|code)=)[^&#\s]*/gi;

/** Replaces sign-in tokens in a URL so it can be sent in an error report. */
export const scrubUrl = (url: string) => url.replace(SENSITIVE_PARAMS, '$1[removed]');
