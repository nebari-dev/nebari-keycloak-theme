import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test, type APIResponse, type Locator, type Page } from "@playwright/test";
import { loginCards } from "../previews";

/**
 * Captures the images in docs/consent.md, from the compose loop's `nebari`
 * realm: the three Admin console settings that turn consent on, the consent
 * screen a user then meets, and the event Keycloak records when they accept.
 *
 * The consent attribute, its messages and a demo user are created through the
 * Admin API first, the way docs/consent.md describes; everything is put back
 * afterwards. Run with `npm run docs:console-images`. Not part of CI: it needs
 * a real Keycloak with this theme installed.
 */
const realm = "nebari";
/** Signs in to the realm's Admin console. Consent applies to it too, so it is given the version up front. */
const admin = { username: "nebari-admin", password: "nebari-admin" };
/**
 * Drives the Admin API. The realm's own administrator can't: once the attribute
 * is required, Keycloak refuses it a token until it has accepted.
 */
const masterAdmin = { username: "admin", password: "admin" };
const outDir = new URL("../../docs/images/consent/", import.meta.url);

const attribute = "acceptedUsePolicy";
const version = "2026-12";
const messages: Record<string, string> = {
    nebariConsentTitle: "Acceptable use policy",
    nebariConsentText:
        "This system is for authorized use only. Activity may be monitored and recorded.\n\nDo not share your credentials.",
    nebariConsentAccept: "I accept the acceptable use policy"
};
const user = {
    username: "consent-demo",
    password: "consent-demo",
    email: "consent-demo@example.com",
    firstName: "Jane",
    lastName: "Doe"
};

const consentAttribute = {
    name: attribute,
    displayName: "${nebariConsentTitle}",
    validations: { options: { options: [version] } },
    annotations: {
        nebariConsent: "true",
        inputType: "multiselect-checkboxes",
        inputHelperTextBefore: "${nebariConsentText}",
        inputOptionLabels: { [version]: "${nebariConsentAccept}" }
    },
    required: { roles: ["user"] },
    permissions: { view: ["admin", "user"], edit: ["admin", "user"] },
    multivalued: false
};

function out(name: string): string {
    return fileURLToPath(new URL(`${name}.png`, outDir));
}

async function adminApi(
    page: Page,
    method: "GET" | "POST" | "PUT" | "DELETE",
    path: string,
    data?: unknown
): Promise<APIResponse> {
    const token = await page.request.post("/realms/master/protocol/openid-connect/token", {
        form: { grant_type: "password", client_id: "admin-cli", ...masterAdmin }
    });
    expect(token.ok()).toBe(true);
    const { access_token } = (await token.json()) as { access_token: string };
    const text = typeof data === "string";
    const response = await page.request.fetch(`/admin/realms/${realm}${path}`, {
        method,
        headers: {
            Authorization: `Bearer ${access_token}`,
            "Content-Type": text ? "text/plain" : "application/json"
        },
        data: data === undefined || text ? data : JSON.stringify(data)
    });
    expect(response.ok(), `${method} ${path}: ${response.status()}`).toBe(true);
    return response;
}

type UserRepresentation = { id: string; attributes?: Record<string, string[]> };

async function findUser(page: Page, username: string): Promise<UserRepresentation | undefined> {
    const response = await adminApi(page, "GET", `/users?exact=true&username=${username}`);
    const [found] = (await response.json()) as UserRepresentation[];
    return found;
}

/** Sets or, with `undefined`, removes the consent attribute on a user, keeping the rest of the profile. */
async function setAccepted(page: Page, username: string, value: string | undefined) {
    const found = await findUser(page, username);
    if (found === undefined) return;
    const { [attribute]: _, ...attributes } = found.attributes ?? {};
    await adminApi(page, "PUT", `/users/${found.id}`, {
        ...found,
        attributes: value === undefined ? attributes : { ...attributes, [attribute]: [value] }
    });
}

/** A screenshot of the union of several elements. */
async function captureAround(page: Page, path: string, elements: Locator[], padding = 16) {
    const boxes = await Promise.all(elements.map(async element => (await element.boundingBox())!));
    const x = Math.max(0, Math.min(...boxes.map(box => box.x)) - padding);
    const y = Math.max(0, Math.min(...boxes.map(box => box.y)) - padding);
    const right = Math.max(...boxes.map(box => box.x + box.width)) + padding;
    const bottom = Math.max(...boxes.map(box => box.y + box.height)) + padding;
    await page.screenshot({ path, clip: { x, y, width: right - x, height: bottom - y } });
}

/** Outlines the setting an image is about. */
async function highlight(locator: Locator) {
    await locator.evaluate(element => {
        element.style.outline = "3px solid #e5484d";
        element.style.outlineOffset = "-3px";
    });
}

/** The console scrolls inside its own container, so each screen opens in a tall viewport and is cropped. */
async function openConsole(page: Page, route: string) {
    await page.goto(`/admin/${realm}/console/#/${realm}/${route}`);
    await page.evaluate(() => document.fonts.ready);
}

test("consent settings and screen", async ({ page, browser }) => {
    mkdirSync(outDir, { recursive: true });

    const originalProfile = (await (await adminApi(page, "GET", "/users/profile")).json()) as {
        attributes: { name: string }[];
    };
    const originalEvents = (await (await adminApi(page, "GET", "/events/config")).json()) as {
        enabledEventTypes?: string[];
    };
    // An empty list saves every type; a realm that lists some must list these.
    const eventTypes = originalEvents.enabledEventTypes?.length
        ? [...new Set([...originalEvents.enabledEventTypes, "UPDATE_PROFILE", "VERIFY_PROFILE"])]
        : [];

    try {
        await adminApi(page, "PUT", "/users/profile", {
            ...originalProfile,
            attributes: [...originalProfile.attributes.filter(a => a.name !== attribute), consentAttribute]
        });
        for (const [key, value] of Object.entries(messages)) {
            await adminApi(page, "PUT", `/localization/en/${key}`, value);
        }
        await adminApi(page, "PUT", "/events/config", {
            ...originalEvents,
            eventsEnabled: true,
            enabledEventTypes: eventTypes
        });
        await setAccepted(page, admin.username, version);
        await adminApi(page, "POST", "/users", {
            username: user.username,
            email: user.email,
            emailVerified: true,
            firstName: user.firstName,
            lastName: user.lastName,
            enabled: true,
            credentials: [{ type: "password", value: user.password, temporary: false }]
        });

        // The user's side: sign in, meet the consent screen, accept.
        const userContext = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const userPage = await userContext.newPage();
        await userPage.goto(`/realms/${realm}/account`);
        await userPage.locator("#username").fill(user.username);
        await userPage.locator("#password").fill(user.password);
        await userPage.locator("#kc-login").click();
        const accept = userPage.locator("#nebari-consent-accept");
        await expect(accept).toBeVisible();
        await userPage.evaluate(() => document.fonts.ready);
        await captureAround(
            userPage,
            out("consent-screen"),
            [userPage.locator(loginCards.nebari).first()],
            24
        );
        await accept.click();
        await expect(userPage).toHaveURL(/\/realms\/nebari\/account/);
        await expect(userPage.locator("#nebari-consent-accept")).toHaveCount(0);
        await userContext.close();

        // The administrator's side.
        await page.setViewportSize({ width: 1440, height: 2400 });
        await page.goto(`/admin/${realm}/console/`);
        await page.locator("#username").fill(admin.username);
        await page.locator("#password").fill(admin.password);
        await page.locator("#kc-login").click();
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

        // 1. The attribute, among the realm's user-profile attributes.
        await openConsole(page, "realm-settings/user-profile");
        const attributes = page.locator("table").first();
        const row = attributes.locator("tr", { hasText: attribute });
        await expect(row).toBeVisible();
        await highlight(row);
        await attributes.screenshot({ path: out("user-profile") });

        // 2. The attribute's settings.
        await openConsole(page, `realm-settings/user-profile/attributes/${attribute}/edit-attribute`);
        await expect(page.getByRole("textbox", { name: "Type a key" }).first()).toHaveValue("nebariConsent");
        await captureAround(page, out("attribute-settings"), [
            page.getByRole("heading", { name: "General settings" }),
            page.getByRole("textbox", { name: "Display name" }),
            page.getByRole("checkbox", { name: "Admin" }).last()
        ]);
        await captureAround(page, out("attribute-validation"), [
            page.getByRole("heading", { name: "Validations" }),
            page.getByRole("button", { name: "Add validator" }),
            page.getByRole("button", { name: "Add Annotations" })
        ]);

        // 3. Verify Profile among the required actions.
        await openConsole(page, "authentication/required-actions");
        const actions = page.locator("table").first();
        const verifyProfile = actions.locator("tr", { hasText: "Verify Profile" });
        await expect(verifyProfile).toBeVisible();
        await highlight(verifyProfile);
        await captureAround(page, out("required-actions"), [actions.locator("thead"), verifyProfile], 0);

        // 4. The messages, as realm overrides.
        await openConsole(page, "realm-settings/localization");
        await page.getByRole("tab", { name: "Realm overrides" }).click();
        const overrides = page.locator("table").first();
        await expect(overrides.getByText("nebariConsentTitle")).toBeVisible();
        await captureAround(page, out("localization"), [
            page.getByRole("button", { name: "Add translation" }),
            overrides
        ]);

        // 5. What was recorded: the version on the user, and the event of accepting it.
        const demo = await findUser(page, user.username);
        await openConsole(page, `users/${demo?.id}/settings`);
        const accepted = page.getByRole("checkbox", { name: messages.nebariConsentAccept });
        await expect(accepted).toBeChecked();
        await captureAround(page, out("user"), [
            page.getByRole("heading", { name: "General", exact: true }),
            page.getByRole("textbox", { name: "Email" }),
            accepted
        ]);

        await openConsole(page, `users/${demo?.id}/events`);
        const event = page.locator("tr", { hasText: "UPDATE_PROFILE" }).first();
        await expect(event).toBeVisible();
        await event.getByRole("button").first().click();
        await expect(page.getByText(`updated_${attribute}`)).toBeVisible();
        await page
            .locator("table")
            .first()
            .screenshot({ path: out("events") });
    } finally {
        const demo = await findUser(page, user.username);
        if (demo !== undefined) await adminApi(page, "DELETE", `/users/${demo.id}`);
        await setAccepted(page, admin.username, undefined);
        for (const key of Object.keys(messages)) {
            await adminApi(page, "DELETE", `/localization/en/${key}`).catch(() => undefined);
        }
        await adminApi(page, "PUT", "/events/config", originalEvents);
        await adminApi(page, "PUT", "/users/profile", originalProfile);
    }
});
