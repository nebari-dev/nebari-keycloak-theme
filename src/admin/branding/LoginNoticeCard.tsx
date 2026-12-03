import { AlertCircleIcon, LockIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useAlerts } from "../../shared/keycloak-ui-shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import {
    getLoginNoticeParagraphs,
    LOGIN_NOTICE_MANAGED_ATTRIBUTE,
    LOGIN_NOTICE_TEXT_KEY,
    LOGIN_NOTICE_TEXT_MAX_LENGTH,
    LOGIN_NOTICE_TITLE_KEY,
    LOGIN_NOTICE_TITLE_MAX_LENGTH,
    normalizeLoginNoticeText,
    normalizeLoginNoticeTitle
} from "../../branding/loginNotice";
import { publishLocales, readLocaleVariants } from "../../branding/localeVariants";
import { useAdminClient } from "../admin-client";
import { useRealm } from "../context/realm-context/RealmContext";

type NoticeDraft = {
    title: string;
    text: string;
};

const EMPTY_NOTICE: NoticeDraft = { title: "", text: "" };

/**
 * The realm's login notice: a banner shown on the sign-in pages before anyone
 * enters credentials. Display only; nothing is accepted or recorded.
 *
 * Kept apart from the theme draft on purpose. A notice is not part of a theme
 * and must not travel in an exported preset, so this card loads and saves on
 * its own. An empty text means the realm has no notice. See
 * docs/login-notice.md.
 */
export function LoginNoticeCard() {
    const { adminClient } = useAdminClient();
    const { realm, realmRepresentation } = useRealm();
    const { addAlert, addError } = useAlerts();

    const locale = realmRepresentation?.defaultLocale || "en";
    const locales = useMemo(
        () => publishLocales(locale, realmRepresentation?.supportedLocales),
        [locale, realmRepresentation?.supportedLocales]
    );

    /* Set by a deployment that owns the notice. An edit made here would be
       overwritten by its next upgrade, so the card is read-only. */
    const managed = realmRepresentation?.attributes?.[LOGIN_NOTICE_MANAGED_ATTRIBUTE] === "true";

    const [draft, setDraft] = useState<NoticeDraft>(EMPTY_NOTICE);
    const [saved, setSaved] = useState<NoticeDraft>(EMPTY_NOTICE);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState<string>();
    /* The words are stored once per locale, so the locales can disagree. */
    const [localesDisagree, setLocalesDisagree] = useState(false);
    const [reloadCount, setReloadCount] = useState(0);

    // biome-ignore lint/correctness/useExhaustiveDependencies: reloadCount re-runs the load on demand
    useEffect(() => {
        let cancelled = false;

        void (async () => {
            setLoading(true);
            setLoadError(undefined);
            setLocalesDisagree(false);

            try {
                const readKey = async (key: string) => {
                    const read = await readLocaleVariants(
                        async selectedLocale =>
                            (await adminClient.realms.getRealmLocalizationTexts({ realm, selectedLocale }))[
                                key
                            ],
                        locales
                    );

                    /* A locale that could not be read may hold the realm's
                       notice. Showing an empty form for it would invite an
                       admin to save that emptiness over the real one. */
                    if (read.unreadable.length !== 0) {
                        throw new Error(`Could not read locale ${read.unreadable.join(", ")}`);
                    }

                    const populated = read.variants.filter(
                        variant => variant.value !== undefined && variant.value !== ""
                    );

                    /* Present in some locales and missing from others counts
                       as disagreement too: visitors in the missing ones see
                       no notice. */
                    return {
                        value: populated[0]?.value ?? "",
                        disagree: populated.length > 1 || (populated.length === 1 && read.variants.length > 1)
                    };
                };

                const title = await readKey(LOGIN_NOTICE_TITLE_KEY);
                const text = await readKey(LOGIN_NOTICE_TEXT_KEY);

                if (cancelled) return;

                const notice: NoticeDraft = {
                    title: normalizeLoginNoticeTitle(title.value),
                    text: normalizeLoginNoticeText(text.value)
                };

                setDraft(notice);
                setSaved(notice);
                setLocalesDisagree(title.disagree || text.disagree);
            } catch (error) {
                if (cancelled) return;
                setLoadError(error instanceof Error ? error.message : "Unknown error");
            } finally {
                if (!cancelled) setLoading(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [adminClient, realm, locales, reloadCount]);

    const normalized: NoticeDraft = {
        title: normalizeLoginNoticeTitle(draft.title),
        text: normalizeLoginNoticeText(draft.text)
    };
    const isDirty = JSON.stringify(normalized) !== JSON.stringify(saved) || localesDisagree;
    /* A title with no text would be saved and never shown. */
    const titleWithoutText = normalized.title !== "" && normalized.text === "";

    const writeMessage = async (key: string, value: string) => {
        for (const selectedLocale of locales) {
            if (value === "") {
                /* An empty field removes the message, which is how a notice is
                   switched off. A locale with no message answers 404, which is
                   the state being asked for. */
                await adminClient.realms
                    .deleteRealmLocalizationTexts({ realm, selectedLocale, key })
                    .catch(() => undefined);
            } else {
                await adminClient.realms.addLocalization({ realm, selectedLocale, key }, value);
            }
        }
    };

    const save = async (notice: NoticeDraft) => {
        setSaving(true);
        try {
            await writeMessage(LOGIN_NOTICE_TITLE_KEY, notice.title);
            await writeMessage(LOGIN_NOTICE_TEXT_KEY, notice.text);

            setDraft(notice);
            setSaved(notice);
            setLocalesDisagree(false);
            addAlert(
                notice.text === ""
                    ? "Login notice removed. The sign-in pages show no notice."
                    : "Login notice saved. It now shows on the sign-in pages."
            );
        } catch (error) {
            addError("Unable to save the login notice", error);
            /* A failure part way leaves the realm in a state this card did not
               write whole. Read it back so the form shows what is there. */
            setReloadCount(count => count + 1);
        } finally {
            setSaving(false);
        }
    };

    const previewParagraphs = getLoginNoticeParagraphs(normalized.text);
    const readOnly = managed || saving;

    return (
        <Card>
            <CardHeader>
                <CardTitle>Login notice</CardTitle>
                <CardDescription>
                    A banner shown on the sign-in pages before anyone enters credentials. It is display only:
                    nothing is accepted or recorded.
                </CardDescription>
            </CardHeader>
            <CardContent className="branding-form">
                {loading ? (
                    <Spinner aria-label="Loading the login notice" />
                ) : loadError !== undefined ? (
                    <Alert variant="destructive">
                        <AlertCircleIcon aria-hidden />
                        <AlertTitle>The login notice could not be read</AlertTitle>
                        <AlertDescription>
                            {loadError}. The form stays closed so that an empty notice is not saved over the
                            realm's own.
                        </AlertDescription>
                        <Button
                            onClick={() => setReloadCount(count => count + 1)}
                            size="sm"
                            variant="outline"
                        >
                            Try again
                        </Button>
                    </Alert>
                ) : (
                    <>
                        {managed && (
                            <Alert>
                                <LockIcon aria-hidden />
                                <AlertTitle>Managed by the deployment</AlertTitle>
                                <AlertDescription>
                                    This realm's login notice is set by its deployment configuration and is
                                    rewritten on every upgrade. Change it there.
                                </AlertDescription>
                            </Alert>
                        )}

                        {localesDisagree && (
                            <Alert>
                                <AlertCircleIcon aria-hidden />
                                <AlertTitle>The notice differs between locales</AlertTitle>
                                <AlertDescription>
                                    This realm stores different words for different locales, or none for some.
                                    The form shows the most common version. Saving writes it to every locale.
                                </AlertDescription>
                            </Alert>
                        )}

                        <Field>
                            <FieldLabel htmlFor="login-notice-title">Title</FieldLabel>
                            <Input
                                disabled={readOnly}
                                id="login-notice-title"
                                maxLength={LOGIN_NOTICE_TITLE_MAX_LENGTH}
                                onChange={event => setDraft({ ...draft, title: event.target.value })}
                                value={draft.title}
                            />
                            <FieldDescription>Optional.</FieldDescription>
                        </Field>

                        <Field>
                            <FieldLabel htmlFor="login-notice-text">Text</FieldLabel>
                            <Textarea
                                aria-invalid={titleWithoutText || undefined}
                                disabled={readOnly}
                                id="login-notice-text"
                                maxLength={LOGIN_NOTICE_TEXT_MAX_LENGTH}
                                onChange={event => setDraft({ ...draft, text: event.target.value })}
                                rows={6}
                                value={draft.text}
                            />
                            <FieldDescription>
                                {titleWithoutText
                                    ? "A title alone is not shown. Write the notice text, or clear the title."
                                    : "Plain text. Leave a blank line between paragraphs. Markup is shown as typed, not rendered. Leave empty for no notice."}
                            </FieldDescription>
                        </Field>

                        {previewParagraphs.length !== 0 && (
                            <section
                                aria-label="Login notice preview"
                                className="flex flex-col gap-2 whitespace-pre-line rounded-md border border-[color-mix(in_srgb,currentColor_18%,transparent)] bg-[color-mix(in_srgb,currentColor_7%,transparent)] p-3 text-xs leading-relaxed"
                            >
                                {normalized.title !== "" && (
                                    <p className="font-semibold">{normalized.title}</p>
                                )}
                                {previewParagraphs.map((paragraph, index) => (
                                    <p key={index}>{paragraph}</p>
                                ))}
                            </section>
                        )}

                        {!managed && (
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    disabled={!isDirty || titleWithoutText || saving}
                                    loading={saving}
                                    onClick={() => save(normalized)}
                                >
                                    Save login notice
                                </Button>
                                <Button
                                    disabled={!isDirty || saving}
                                    onClick={() => setDraft(saved)}
                                    variant="outline"
                                >
                                    Discard
                                </Button>
                                <Button
                                    disabled={saved.text === "" || saving}
                                    onClick={() => save(EMPTY_NOTICE)}
                                    variant="outline"
                                >
                                    Remove notice
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </CardContent>
        </Card>
    );
}
