import type { KcContext } from "./KcContext";

/*
 * Consent on sign-in, built on Keycloak's Verify Profile required action.
 *
 * A realm declares a user-profile attribute carrying the `nebariConsent`
 * annotation, required for users, with an `options` validator whose single
 * allowed value is the current policy version. On every sign-in Keycloak checks
 * each user's profile; anyone whose stored value is missing or out of date gets
 * `login-update-profile.ftl`, with the error already set on that attribute.
 * Changing the allowed value asks everyone again. See docs/consent.md.
 *
 * When the consent attribute is the only thing wrong with the profile, the theme
 * draws that page as a consent screen instead of a profile form. Keycloak still
 * runs its own update-profile handling, so the form must carry the user's other
 * attributes: it validates the whole submitted profile, and a field left out
 * counts as emptied.
 */

/** The user-profile annotation that marks an attribute as the consent record. */
export const CONSENT_ANNOTATION = "nebariConsent";

type UpdateProfileKcContext = Extract<KcContext, { pageId: "login-update-profile.ftl" }>;
type Attribute = UpdateProfileKcContext["profile"]["attributesByName"][string];

export type ConsentRequest = {
    /** The attribute that records consent, and the field Accept submits. */
    attributeName: string;
    /** The current policy version: the one value the attribute accepts. */
    version: string;
    /** The attribute's display name, usually a `${key}` realm message. */
    title: string | undefined;
    /** Its `inputHelperTextBefore` annotation, usually a `${key}` realm message. */
    text: string | undefined;
    /** The user's other attributes, resubmitted unchanged. */
    hiddenFields: { name: string; value: string }[];
};

function getAllowedValues(attribute: Attribute): unknown {
    const validators = attribute.validators as Record<string, { options?: unknown } | undefined> | undefined;
    const options = validators?.options;

    return options?.options;
}

function getValues(attribute: Attribute): string[] {
    if (attribute.multivalued) return attribute.values ?? [];
    if (attribute.value !== undefined) return [attribute.value];

    return attribute.values?.slice(0, 1) ?? [];
}

/**
 * What the consent page needs, or `undefined` when this page should stay the
 * ordinary update-profile form: no consent attribute, consent already current,
 * another field also needing input, or a policy version that isn't exactly one
 * value.
 */
export function getConsentRequest(kcContext: KcContext): ConsentRequest | undefined {
    if (kcContext.pageId !== "login-update-profile.ftl") return undefined;

    const { profile, messagesPerField } = kcContext;
    const attributes = Object.values(profile.attributesByName);
    const consent = attributes.find(
        /* The page data comes from the server; tolerate an attribute without annotations. */
        attribute =>
            (attribute.annotations as Record<string, unknown> | undefined)?.[CONSENT_ANNOTATION] === "true"
    );

    if (consent === undefined || !messagesPerField.existsError(consent.name)) return undefined;

    const others = attributes.filter(attribute => attribute.name !== consent.name);

    /* Anything else the user has to fill in needs the real form. */
    if (others.some(attribute => messagesPerField.existsError(attribute.name))) return undefined;

    const allowed = getAllowedValues(consent);

    if (!Array.isArray(allowed) || allowed.length !== 1 || typeof allowed[0] !== "string") return undefined;

    return {
        attributeName: consent.name,
        version: allowed[0],
        title: consent.displayName,
        text: consent.annotations?.inputHelperTextBefore,
        /* Read-only attributes are not submitted by Keycloak's own form either. */
        hiddenFields: others
            .filter(attribute => !attribute.readOnly)
            .flatMap(attribute => getValues(attribute).map(value => ({ name: attribute.name, value })))
    };
}

/* Control characters, and the bidirectional overrides and isolates that can make
   rendered text read differently from what is stored. The line feed stays: it is
   how paragraphs are written. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: matching control characters is the point; they are stripped
const UNSAFE_TEXT = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f‎‏‪-‮⁦-⁩]/g;

/**
 * The policy text as plain-text paragraphs; a blank line separates two. It is
 * realm input shown before the session starts, so it is never treated as HTML:
 * markup shows as typed.
 */
export function getConsentParagraphs(text: string): string[] {
    return text
        .replace(/\r\n?/g, "\n")
        .replace(/\t/g, " ")
        .replace(UNSAFE_TEXT, "")
        .split(/\n[ ]*\n+/)
        .map(paragraph => paragraph.trim())
        .filter(paragraph => paragraph !== "");
}
