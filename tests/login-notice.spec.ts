import { expect, test } from "@playwright/test";
import {
    getLoginNotice,
    getLoginNoticeParagraphs,
    LOGIN_NOTICE_TEXT_MAX_LENGTH,
    LOGIN_NOTICE_TITLE_MAX_LENGTH,
    normalizeLoginNoticeText,
    normalizeLoginNoticeTitle
} from "../src/branding/loginNotice";
import { loginCards, openPreview } from "./previews";

/* The login notice is written by a realm admin and shown to every
   unauthenticated visitor on the page that collects passwords, so it is
   untrusted. These feed it hostile input; see docs/login-notice.md. */

test("keeps paragraphs and line breaks, and collapses runs of blank lines", () => {
    const text = normalizeLoginNoticeText(
        "  First line\r\nsecond line\r\n\r\n\r\n\r\nSecond paragraph\t here  \n"
    );

    expect(text).toBe("First line\nsecond line\n\nSecond paragraph  here");
    expect(getLoginNoticeParagraphs(text)).toEqual(["First line\nsecond line", "Second paragraph  here"]);
});

test("strips control characters and bidirectional overrides", () => {
    expect(normalizeLoginNoticeText("safe\u0000\u0007 text‮ reversed⁦‏")).toBe("safe text reversed");
    expect(normalizeLoginNoticeTitle("Not‮ice\nand\twarning")).toBe("Notice and warning");
});

test("caps the length of the title and the text", () => {
    expect(normalizeLoginNoticeTitle("t".repeat(500))).toHaveLength(LOGIN_NOTICE_TITLE_MAX_LENGTH);
    expect(normalizeLoginNoticeText("x".repeat(LOGIN_NOTICE_TEXT_MAX_LENGTH + 500))).toHaveLength(
        LOGIN_NOTICE_TEXT_MAX_LENGTH
    );
});

test("a realm without text has no notice, whatever else is set", () => {
    expect(getLoginNotice({}, "login.ftl")).toBeUndefined();
    expect(getLoginNotice({ nebariLoginNoticeTitle: "Title only" }, "login.ftl")).toBeUndefined();
    expect(getLoginNotice({ nebariLoginNoticeText: " \u0000\n " }, "login.ftl")).toBeUndefined();
    expect(
        getLoginNotice({ nebariLoginNoticeText: { html: "x" } as unknown as string }, "login.ftl")
    ).toBeUndefined();
});

test("the notice is limited to the pages a visitor starts on", () => {
    const messages = { nebariLoginNoticeTitle: "Notice", nebariLoginNoticeText: "Authorized use only." };

    for (const pageId of ["login.ftl", "register.ftl", "login-reset-password.ftl"]) {
        expect(getLoginNotice(messages, pageId)).toEqual({
            title: "Notice",
            paragraphs: ["Authorized use only."]
        });
    }
    for (const pageId of ["login-update-password.ftl", "info.ftl", "error.ftl", "terms.ftl"]) {
        expect(getLoginNotice(messages, pageId)).toBeUndefined();
    }
});

for (const theme of ["nebari", "template"]) {
    test(`${theme}: no notice is drawn for a realm that has none`, async ({ page }) => {
        await openPreview(page, theme, "login");
        await expect(page.locator("#nebari-login-notice")).toHaveCount(0);
    });

    test(`${theme}: the card is wider only on a page that shows a notice`, async ({ page }) => {
        const cardWidth = async () => (await page.locator(loginCards[theme]).first().boundingBox())?.width;

        await openPreview(page, theme, "login");
        expect(await cardWidth()).toBe(384);

        await openPreview(page, theme, "login-notice");
        expect(await cardWidth()).toBe(480);
    });

    test(`${theme}: the notice has a tinted background`, async ({ page }) => {
        await openPreview(page, theme, "login-notice");

        const background = await page
            .locator("#nebari-login-notice")
            .evaluate(element => getComputedStyle(element).backgroundColor);

        expect(background).not.toBe("rgba(0, 0, 0, 0)");
    });

    test(`${theme}: the notice sits above the sign-in form`, async ({ page }) => {
        await openPreview(page, theme, "login-notice");

        const notice = page.locator("#nebari-login-notice");

        await expect(notice).toContainText("authorized use only");
        await expect(notice).toHaveAccessibleName("Notice");

        const noticeBox = await notice.boundingBox();
        const usernameBox = await page.locator("#username").boundingBox();

        expect(noticeBox && usernameBox && noticeBox.y + noticeBox.height <= usernameBox.y).toBe(true);
    });

    test(`${theme}: the notice renders markup as text, never as elements`, async ({ page }) => {
        /* Stands in for a realm whose message carries markup: the page must
           show the characters and create nothing from them. */
        const hostile =
            '<img src=x onerror="window.__noticeInjected=true"><script>window.__noticeInjected=true</script><b>bold</b>';

        await page.addInitScript(text => {
            (window as unknown as { __noticeText: string }).__noticeText = text;
        }, hostile);
        await page.route("**/src/login/KcContext.ts*", async route => {
            const response = await route.fetch();
            const body = (await response.text()).replace(
                /"If you do not agree to these conditions, do not sign in\."/,
                "window.__noticeText"
            );

            await route.fulfill({ response, body });
        });

        await openPreview(page, theme, "login-notice");

        const notice = page.locator("#nebari-login-notice");

        await expect(notice).toContainText(hostile);
        await expect(notice.locator("img, script, b")).toHaveCount(0);
        expect(await page.evaluate(() => "__noticeInjected" in window)).toBe(false);
    });
}
