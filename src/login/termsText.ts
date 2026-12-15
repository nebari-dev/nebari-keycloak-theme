import { kcSanitize } from "keycloakify/lib/kcSanitize";
import type { I18n } from "./i18n";

/**
 * The `terms.ftl` page's text, shared by both themes so the two cannot disagree
 * about it.
 *
 * Keycloak's own page inserts `termsText` as HTML through `kcSanitize`, so a realm
 * that already wrote its terms with paragraphs, lists or links keeps them. The
 * same allow-list is applied here. An admin sets the text per locale in Realm
 * settings > Localization > Realm overrides; Keycloak ships it empty.
 *
 * Returns an empty string when the realm has no terms text, so a page can leave
 * the panel out rather than draw an empty box.
 */
export function getTermsHtml(i18n: Pick<I18n, "msgStr">): string {
    return kcSanitize(i18n.msgStr("termsText")).trim();
}
