import type { PageProps } from "keycloakify/login/pages/PageProps";
import type { KcContext } from "../../KcContext";
import type { I18n } from "../../i18n";
import { Button } from "@/components/shadcn/button";
import { TermsDocument } from "../../TermsDocument";
import { getTermsHtml } from "../../termsText";

/**
 * The Terms and Conditions required action. Keycloak shows it after the user
 * has signed in and before the session starts; Accept records the time on the
 * user and continues, Decline ends the sign-in.
 */
export default function Terms(props: PageProps<Extract<KcContext, { pageId: "terms.ftl" }>, I18n>) {
    const { kcContext, i18n, doUseDefaultCss, Template, classes } = props;
    const { msg, msgStr } = i18n;
    const { url } = kcContext;

    const termsHtml = getTermsHtml(i18n);

    return (
        <Template
            kcContext={kcContext}
            i18n={i18n}
            doUseDefaultCss={doUseDefaultCss}
            classes={classes}
            displayMessage={false}
            headerNode={msg("termsTitle")}
        >
            <form action={url.loginAction} className="flex flex-col gap-6" id="kc-terms-form" method="post">
                {termsHtml !== "" && <TermsDocument html={termsHtml} label={msgStr("termsTitle")} />}

                {/* Keycloak reads which button was pressed from its `name`. */}
                <div className="flex flex-col gap-3">
                    <Button className="w-full" id="kc-accept" name="accept" type="submit">
                        {msgStr("doAccept")}
                    </Button>
                    <Button className="w-full" id="kc-decline" name="cancel" type="submit" variant="outline">
                        {msgStr("doDecline")}
                    </Button>
                </div>
            </form>
        </Template>
    );
}
