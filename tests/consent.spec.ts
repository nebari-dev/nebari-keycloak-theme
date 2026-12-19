import { expect, test } from "@playwright/test";
import type { KcContext } from "../src/login/KcContext";
import { getConsentParagraphs, getConsentRequest } from "../src/login/consent";

/**
 * The shape Keycloak 26.5 served for `login-update-profile.ftl` when Verify
 * Profile stopped an existing user whose profile lacked the consent attribute:
 * the error is already set on that field, and the other attributes carry the
 * user's values. Recorded from a realm configured as in docs/consent.md.
 */
function updateProfilePage(
    options: { errors?: string[]; allowed?: unknown; annotation?: string; usernameReadOnly?: boolean } = {}
): KcContext {
    const errors = options.errors ?? ["acceptedUsePolicy"];
    const attributesByName = {
        username: {
            name: "username",
            required: true,
            readOnly: options.usernameReadOnly ?? false,
            value: "alice"
        },
        email: { name: "email", required: true, readOnly: false, value: "alice@example.com" },
        firstName: { name: "firstName", required: true, readOnly: false, value: "Alice" },
        lastName: { name: "lastName", required: true, readOnly: false, value: "Example" },
        groups: { name: "groups", required: false, readOnly: false, multivalued: true, values: ["a", "b"] },
        acceptedUsePolicy: {
            name: "acceptedUsePolicy",
            displayName: "${nebariConsentTitle}",
            required: true,
            readOnly: false,
            multivalued: false,
            values: [],
            validators: { options: { options: options.allowed ?? ["2026-12"], "ignore.empty.value": true } },
            annotations: {
                nebariConsent: options.annotation ?? "true",
                inputType: "multiselect-checkboxes",
                inputHelperTextBefore: "${nebariConsentText}"
            }
        }
    };

    return {
        pageId: "login-update-profile.ftl",
        profile: { attributesByName },
        messagesPerField: {
            existsError: (...fieldNames: string[]) => fieldNames.some(name => errors.includes(name))
        }
    } as unknown as KcContext;
}

test.describe("getConsentRequest", () => {
    test("a profile missing only the consent attribute becomes a consent request", () => {
        expect(getConsentRequest(updateProfilePage())).toEqual({
            attributeName: "acceptedUsePolicy",
            version: "2026-12",
            title: "${nebariConsentTitle}",
            text: "${nebariConsentText}",
            hiddenFields: [
                { name: "username", value: "alice" },
                { name: "email", value: "alice@example.com" },
                { name: "firstName", value: "Alice" },
                { name: "lastName", value: "Example" },
                { name: "groups", value: "a" },
                { name: "groups", value: "b" }
            ]
        });
    });

    test("read-only attributes are not resubmitted", () => {
        const request = getConsentRequest(updateProfilePage({ usernameReadOnly: true }));

        expect(request?.hiddenFields.map(field => field.name)).not.toContain("username");
    });

    test("another field needing input keeps the ordinary form", () => {
        expect(
            getConsentRequest(updateProfilePage({ errors: ["acceptedUsePolicy", "firstName"] }))
        ).toBeUndefined();
    });

    test("consent already current keeps the ordinary form", () => {
        // Update Profile proper (the required action, not Verify Profile).
        expect(getConsentRequest(updateProfilePage({ errors: [] }))).toBeUndefined();
    });

    test("an attribute without the annotation is not a consent record", () => {
        expect(getConsentRequest(updateProfilePage({ annotation: "false" }))).toBeUndefined();
    });

    test("the policy version must be exactly one value", () => {
        expect(getConsentRequest(updateProfilePage({ allowed: ["2026-12", "2027-03"] }))).toBeUndefined();
        expect(getConsentRequest(updateProfilePage({ allowed: [] }))).toBeUndefined();
        expect(getConsentRequest(updateProfilePage({ allowed: "2026-12" }))).toBeUndefined();
    });

    test("other pages are never consent requests", () => {
        expect(getConsentRequest({ pageId: "login.ftl" } as unknown as KcContext)).toBeUndefined();
    });
});

test.describe("getConsentParagraphs", () => {
    test("blank lines separate paragraphs and single line breaks stay", () => {
        expect(getConsentParagraphs("First line\nsame paragraph\n\n\n  Second  \r\n\r\nThird")).toEqual([
            "First line\nsame paragraph",
            "Second",
            "Third"
        ]);
    });

    test("control and bidirectional characters are stripped", () => {
        expect(getConsentParagraphs("safe\u0000 text ‮evil‬")).toEqual(["safe text evil"]);
    });

    test("markup is kept as text, not interpreted", () => {
        expect(getConsentParagraphs("<b>bold</b>")).toEqual(["<b>bold</b>"]);
    });

    test("empty text has no paragraphs", () => {
        expect(getConsentParagraphs(" \n\n ")).toEqual([]);
    });
});
