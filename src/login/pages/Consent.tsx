import type { PageProps } from "keycloakify/login/pages/PageProps";
import type { KcContext } from "../KcContext";
import type { I18n } from "../i18n";
import { Button } from "@/components/ui/button";
import { type ConsentRequest, getConsentParagraphs } from "../consent";
import { PolicyPanel } from "../PolicyPanel";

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
                className="flex flex-col gap-5"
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

                {/* Decline restarts the sign-in: nothing is stored, and the user is
                    asked again next time. Accept submits the current version.
                    `type`, `name` and `value` are baked into the render element:
                    Base UI merges its props last, so `Button`'s default
                    `<button type="button" />` would otherwise win. */}
                <div className="grid grid-cols-2 gap-3">
                    <Button
                        className="w-full"
                        render={<a href={url.loginRestartFlowUrl} id="nebari-consent-decline" />}
                        variant="outline"
                    >
                        {msgStr("doDecline")}
                    </Button>
                    <Button
                        className="w-full"
                        render={
                            <button
                                id="nebari-consent-accept"
                                name={consent.attributeName}
                                type="submit"
                                value={consent.version}
                            />
                        }
                    >
                        {msgStr("doAccept")}
                    </Button>
                </div>
            </form>
        </Template>
    );
}
