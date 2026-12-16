import type { PageProps } from "keycloakify/login/pages/PageProps";
import type { KcContext } from "../../KcContext";
import type { I18n } from "../../i18n";
import { Button } from "@/components/shadcn/button";
import { type ConsentRequest, getConsentParagraphs } from "../../consent";
import { PolicyPanel } from "../../PolicyPanel";

type Props = PageProps<Extract<KcContext, { pageId: "login-update-profile.ftl" }>, I18n> & {
    consent: ConsentRequest;
};

/**
 * Consent on sign-in: Keycloak's Verify Profile step, drawn as a consent screen
 * when the realm's consent attribute is the only thing to fill in. See
 * src/login/consent.ts and docs/consent.md.
 */
export default function Consent(props: Props) {
    const { kcContext, i18n, doUseDefaultCss, Template, classes, consent } = props;
    const { advancedMsgStr, msgStr } = i18n;
    const { url } = kcContext;

    const title = consent.title === undefined ? msgStr("termsTitle") : advancedMsgStr(consent.title);
    const paragraphs = consent.text === undefined ? [] : getConsentParagraphs(advancedMsgStr(consent.text));

    return (
        <Template
            kcContext={kcContext}
            i18n={i18n}
            doUseDefaultCss={doUseDefaultCss}
            classes={classes}
            displayMessage={false}
            headerNode={title}
        >
            <form
                action={url.loginAction}
                className="flex flex-col gap-6"
                id="nebari-consent-form"
                method="post"
            >
                {paragraphs.length !== 0 && <PolicyPanel label={title} paragraphs={paragraphs} />}

                {/* Keycloak validates the whole profile on submit, so the user's
                    other attributes go back unchanged. */}
                {consent.hiddenFields.map((field, index) => (
                    <input
                        key={`${field.name}-${index}`}
                        name={field.name}
                        type="hidden"
                        value={field.value}
                    />
                ))}

                {/* Accept submits the current version. Decline restarts the
                    sign-in: nothing is stored, and the user is asked again. */}
                <div className="flex flex-col gap-3">
                    <Button
                        className="w-full"
                        id="nebari-consent-accept"
                        name={consent.attributeName}
                        type="submit"
                        value={consent.version}
                    >
                        {msgStr("doAccept")}
                    </Button>
                    <Button asChild className="w-full" variant="outline">
                        <a href={url.loginRestartFlowUrl} id="nebari-consent-decline">
                            {msgStr("doDecline")}
                        </a>
                    </Button>
                </div>
            </form>
        </Template>
    );
}
