#!/usr/bin/env bash
#
# Write or remove a realm's login notice: the banner the nebari-keycloak-theme
# shows on the sign-in pages. Run by the Job in this chart, or by hand.
#
# Usage:
#   apply-login-notice.sh <realm> <messages.json> <enabled: true|false> <managed: true|false>
#
# <messages.json> is a JSON object with the key nebariLoginNoticeText and,
# optionally, nebariLoginNoticeTitle. It is the shape Keycloak's realm
# localization endpoint takes. The text is plain text with a blank line between
# paragraphs; the theme does not render markup.
#
# Needs kcadm.sh, which every Keycloak image ships, and these variables:
#   KEYCLOAK_URL             e.g. http://keycloak-keycloakx-http/auth
#   KEYCLOAK_ADMIN_USER      an admin of the master realm
#   KEYCLOAK_ADMIN_PASSWORD
#
# enabled=false  Remove the notice from the realm.
# managed=true   Rewrite the notice on every run and mark the realm so the
#                Theme customization page shows it read-only.
# managed=false  Seed only: write the notice when the realm has none, and
#                leave a notice an admin has since edited alone.

set -euo pipefail

REALM="${1:?realm name}"
MESSAGES="${2:?path to messages.json}"
ENABLED="${3:?enabled: true or false}"
MANAGED="${4:?managed: true or false}"

KCADM="${KCADM:-/opt/keycloak/bin/kcadm.sh}"
TITLE_KEY="nebariLoginNoticeTitle"
TEXT_KEY="nebariLoginNoticeText"
MANAGED_ATTRIBUTE="nebari.loginNotice.managed"

# kcadm.sh keeps its session in a config file. A private one keeps this run
# from reading or leaving behind anyone else's.
KCADM_CONFIG="$(mktemp)"
trap 'rm -f "$KCADM_CONFIG"' EXIT
kc() { "$KCADM" "$@" --config "$KCADM_CONFIG"; }

kc config credentials --server "${KEYCLOAK_URL:?set KEYCLOAK_URL}" --realm master \
    --user "${KEYCLOAK_ADMIN_USER:?set KEYCLOAK_ADMIN_USER}" \
    --password "${KEYCLOAK_ADMIN_PASSWORD:?set KEYCLOAK_ADMIN_PASSWORD}" >/dev/null

# The notice is stored once per locale, so it is written to every locale the
# realm supports, plus `en`, which Keycloak falls back to.
LOCALES="$(kc get "realms/$REALM" --fields 'supportedLocales,defaultLocale' --format csv --noquotes \
    | tr ',' '\n' | sed '/^$/d')"
LOCALES="$(printf 'en\n%s\n' "$LOCALES" | sort -u)"

if [ "$MANAGED" != "true" ] && [ "$ENABLED" = "true" ] \
    && kc get "realms/$REALM/localization/en" | grep -q "\"$TEXT_KEY\""; then
    echo "$REALM: a login notice is already set and managed=false, leaving it alone"
    exit 0
fi

for locale in $LOCALES; do
    if [ "$ENABLED" = "true" ]; then
        # The title is optional. Clearing it first means a title dropped from
        # the values does not linger from an earlier run.
        kc delete "realms/$REALM/localization/$locale/$TITLE_KEY" 2>/dev/null || true
        kc create "realms/$REALM/localization/$locale" -f "$MESSAGES"
    else
        # A locale with no message answers 404, which is the state asked for.
        kc delete "realms/$REALM/localization/$locale/$TITLE_KEY" 2>/dev/null || true
        kc delete "realms/$REALM/localization/$locale/$TEXT_KEY" 2>/dev/null || true
    fi
done

kc update "realms/$REALM" -s "attributes.\"$MANAGED_ATTRIBUTE\"=$MANAGED"

echo "$REALM: login notice $([ "$ENABLED" = "true" ] && echo written || echo removed) in $(echo "$LOCALES" | wc -w | tr -d ' ') locale(s), managed=$MANAGED"
