/*
 * The login notice: a realm's own banner, shown on the sign-in pages before
 * anyone enters credentials.
 *
 * It is display only. Nothing is accepted and nothing is recorded; see
 * docs/login-notice.md and docs/adr/0007-show-a-login-notice-from-realm-messages.md.
 *
 * The words are untrusted: anyone with `manage-realm` can write them, and they
 * are shown to every unauthenticated visitor on the page that collects
 * passwords. They go through the normalizers here and are rendered as text,
 * never as HTML.
 */

/**
 * The realm localization messages that hold the notice. A realm with no text
 * message has no notice. Nothing bundles a default for either key, so Keycloak
 * only sends them when a realm (or a child theme) defines them.
 */
export const LOGIN_NOTICE_TITLE_KEY = "nebariLoginNoticeTitle";
export const LOGIN_NOTICE_TEXT_KEY = "nebariLoginNoticeText";

/**
 * A realm attribute a deployment sets to "true" when it owns the notice (the
 * Helm Job in examples/login-notice-helm). The editor then shows it read-only,
 * because the next upgrade would overwrite an edit made there.
 */
export const LOGIN_NOTICE_MANAGED_ATTRIBUTE = "nebari.loginNotice.managed";

/**
 * The pages a visitor can start on before signing in. The notice is shown on
 * these and nowhere else, so it is not repeated on the steps after sign-in.
 */
export const LOGIN_NOTICE_PAGE_IDS: readonly string[] = [
    "login.ftl",
    "register.ftl",
    "login-reset-password.ftl"
];

export const LOGIN_NOTICE_TITLE_MAX_LENGTH = 120;
export const LOGIN_NOTICE_TEXT_MAX_LENGTH = 4_000;

/* Control characters, and the bidirectional overrides and isolates that can make
   rendered text read differently from what is stored. The line feed is the one
   control character a notice keeps: it is how paragraphs are written. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point; they are stripped
const UNSAFE_TEXT = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;
// biome-ignore lint/suspicious/noControlCharactersInRegex: every control character, the line feed included
const UNSAFE_TITLE = /[\u0000-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;

/** A one-line heading. Empty when the value is missing. */
export function normalizeLoginNoticeTitle(value: unknown): string {
    if (typeof value !== "string") return "";

    return value
        .replace(/[\r\n\t]+/g, " ")
        .replace(UNSAFE_TITLE, "")
        .trim()
        .slice(0, LOGIN_NOTICE_TITLE_MAX_LENGTH)
        .trimEnd();
}

/**
 * The body of the notice as plain text. Line breaks survive, runs of blank
 * lines collapse to one, and everything else that is not printable is dropped.
 */
export function normalizeLoginNoticeText(value: unknown): string {
    if (typeof value !== "string") return "";

    return value
        .replace(/\r\n?/g, "\n")
        .replace(/\t/g, " ")
        .replace(UNSAFE_TEXT, "")
        .replace(/[ ]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, LOGIN_NOTICE_TEXT_MAX_LENGTH)
        .trimEnd();
}

/** Paragraphs of a normalized notice: a blank line separates two of them. */
export function getLoginNoticeParagraphs(text: string): string[] {
    return text
        .split(/\n{2,}/)
        .map(paragraph => paragraph.trim())
        .filter(paragraph => paragraph !== "");
}

export type LoginNotice = {
    /** Empty when the realm set no title. */
    title: string;
    paragraphs: string[];
};

/**
 * The notice to show on a page, or `undefined` when there is none.
 *
 * `messages` is what Keycloak resolved and sent with the page
 * (`kcContext["x-keycloakify"].messages`).
 */
export function getLoginNotice(
    messages: Record<string, string | undefined>,
    pageId: string
): LoginNotice | undefined {
    if (!LOGIN_NOTICE_PAGE_IDS.includes(pageId)) return undefined;

    const paragraphs = getLoginNoticeParagraphs(normalizeLoginNoticeText(messages[LOGIN_NOTICE_TEXT_KEY]));

    if (paragraphs.length === 0) return undefined;

    return { title: normalizeLoginNoticeTitle(messages[LOGIN_NOTICE_TITLE_KEY]), paragraphs };
}

/** Whether a page shows a notice, so a template can make room for it. */
export function hasLoginNotice(messages: Record<string, string | undefined>, pageId: string): boolean {
    return getLoginNotice(messages, pageId) !== undefined;
}
