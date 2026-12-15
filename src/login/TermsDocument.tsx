/**
 * The realm's terms on the Terms and Conditions page, shared by both themes'
 * pages. It is plain markup, so neither design system's components are
 * involved, and the two cannot disagree about how the text is shown.
 *
 * `html` must already be sanitized; see `getTermsHtml` in ./termsText.ts.
 */
export function TermsDocument({ html, label }: { html: string; label: string }) {
    return (
        /* Long terms scroll inside the card, so the region has to be reachable
           and scrollable from the keyboard. The tint and border are mixed from
           the text colour, so the panel stays subtle and readable in light, dark
           and branded realms without a colour of its own to keep in step. */
        <section
            aria-label={label}
            className="max-h-[45vh] overflow-y-auto rounded-md border border-[color-mix(in_srgb,currentColor_18%,transparent)] bg-[color-mix(in_srgb,currentColor_7%,transparent)] p-4 text-left text-sm leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&>*+*]:mt-3"
            id="kc-terms-text"
            tabIndex={0}
            /* Sanitized by kcSanitize, as Keycloak's own terms.ftl does. */
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
}
