import { getLoginNotice } from "../branding/loginNotice";
import type { KcContext } from "./KcContext";

/**
 * The realm's login notice, when it has one and this is a page a visitor starts
 * on. Shared by both themes' templates: it is plain markup, so neither design
 * system's components are involved, and the two cannot disagree about how the
 * text is treated.
 *
 * Every word is rendered as a React text node. See src/branding/loginNotice.ts.
 */
export function LoginNotice({ kcContext, className }: { kcContext: KcContext; className?: string }) {
    const notice = getLoginNotice(kcContext["x-keycloakify"].messages, kcContext.pageId);

    if (notice === undefined) return null;

    return (
        /* A long notice scrolls inside the card, so the region has to be
           reachable and scrollable from the keyboard. */
        <section
            aria-label={notice.title || "Notice"}
            /* The tint and border are mixed from the text colour, so the banner
               stays subtle and readable in light, dark and branded realms
               without a colour of its own to keep in step with them. */
            className={`flex max-h-[40vh] flex-col gap-2 overflow-y-auto whitespace-pre-line rounded-md border border-[color-mix(in_srgb,currentColor_18%,transparent)] bg-[color-mix(in_srgb,currentColor_7%,transparent)] p-3 text-left text-xs leading-relaxed ${className ?? ""}`}
            id="nebari-login-notice"
            tabIndex={0}
        >
            {notice.title !== "" && <p className="font-semibold">{notice.title}</p>}
            {notice.paragraphs.map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
            ))}
        </section>
    );
}
