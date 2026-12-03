# 0007 — Show a login notice from realm messages, with nothing recorded

- **Status:** ACCEPTED
- **Date:** 2026-12-02

## Context

Deployments need a notice in front of users before they sign in: who the system is for, that use is monitored.
The text has to be set per realm, from the Admin Console and from Helm values.

Two places could show it. The landing page already has Helm-configured banners, but it redirects to Keycloak
before it draws anything, and a user who opens another app by URL never loads it. Every sign-in passes through
the Keycloak login page, so the notice belongs there.

The alternatives considered:

- **Keycloak's built-in Terms and Conditions required action**, themed. It records an acceptance time per user,
  but it runs after the credentials are entered, asks only users who carry the action, and needs a script to
  cover existing users. Built on the `feat/consent-notice` branch and set aside.
- **A custom required-action or authenticator provider.** It could ask on every sign-in and record what was
  accepted. It would put a Java build into this TypeScript repository.
- **An environment variable read through `theme.properties`.** One value for every realm, and not editable in
  the Admin Console.
- **A field in the published branding config.** The notice would then travel in exported theme presets and be
  rewritten by Publish theme, and a Helm Job would have to edit a base64 JSON blob.

## Decision

Show a display-only notice on the login pages, read from two realm localization messages.

- `nebariLoginNoticeText` holds the text and `nebariLoginNoticeTitle` an optional heading. A realm with no text
  has no notice. Nothing bundles a default, so Keycloak sends the keys only when a realm or a child theme
  defines them.
- Both templates render the same `LoginNotice` component above the form on the pages a visitor starts on:
  sign in, register and reset password.
- The text goes through the normalizers in `src/branding/loginNotice.ts` and is rendered as plain text.
- The banner has a fixed tint mixed from the text color. There is no color setting.
- The Theme customization page has a Login notice card that writes the two messages. It saves separately from
  the theme draft and is not part of an exported preset.
- Helm sets the same messages through a Job running `kcadm.sh` (`examples/login-notice-helm/`). A `managed`
  flag per realm, stored as the `nebari.loginNotice.managed` realm attribute, makes the card read-only when
  Helm owns the notice.
- On a page that shows a notice the login card is 480px wide, up from 384px, in both themes, so several
  sentences read comfortably. Pages without a notice keep 384px.

## Consequences

- Nothing is accepted and nothing is recorded. A deployment that must prove who agreed needs the required
  action or a provider, and a record that supersedes this one.
- A user with a live Keycloak session is not shown the login page, so the notice is seen once per session. A
  realm that sends users straight to an external identity provider skips it.
- A realm with a notice has a wider card on the three pages that show it than on the steps after them, so
  the card changes width once during sign-in. A realm without a notice is unchanged.
- A child theme can supply the two message keys in its own `messages_<locale>.properties` without listing them
  in `messageOverrides`.
- A realm message that contains markup shows it as typed. That is deliberate.

Checked on Keycloak 26.8 in the compose stack: a realm with no messages shows no notice, the Helm script and
the Admin Console card each write and remove it, and markup in the text is shown as characters.
