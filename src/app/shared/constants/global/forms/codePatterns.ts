/** Six digits of an authenticator app, which shows them in two groups. */
export const APP_CODE: RegExp = /^\s*\d{3}\s?\d{3}\s*$/

/** A code to sign in without the app, with or without its hyphen. */
export const RECOVERY_CODE: RegExp = /^\s*[a-f\d]{5}[-\s]?[a-f\d]{5}\s*$/i
