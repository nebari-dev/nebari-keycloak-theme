# Login notice

A realm can show a notice on its sign-in pages, above the form, before anyone enters credentials. It is display
only: nothing is accepted and nothing is recorded. The decision behind this shape is in
[ADR 0007](adr/0007-show-a-login-notice-from-realm-messages.md).

<img src="../tests/screenshots/linux/nebari/login-notice.png" alt="The Nebari sign-in card with a tinted notice above the username field" width="420">

## What it does and does not do

| | |
| --- | --- |
| Where it shows | Sign in, register and reset password, above the form |
| When | Before credentials are entered |
| Who sees it | Every visitor to those pages, signed in or not |
| Acceptance | None. There is no checkbox or button, and no record |
| Not seen by | A user with a live Keycloak session, who skips the login page; a realm that redirects straight to an external identity provider; service accounts |
| Text | Plain text, up to 4,000 characters, with an optional title of up to 120 |
| Look | A fixed, subtle tint taken from the text color. It follows light and dark mode and has no setting |
| Card width | 480px on a page that shows the notice, 384px everywhere else |

A realm with no notice text shows nothing.

## Setting it in the Admin Console

**Configure &rarr; Theme customization** has a **Login notice** card, per realm, for an admin with
`manage-realm`:

- **Title** is optional. **Text** is the notice. Leave a blank line between paragraphs.
- **Save login notice** applies it at once. **Remove notice** clears it.
- The card saves on its own: Publish theme does not touch it, and an exported theme preset does not contain it.

The text is plain text. Markup is shown as the characters typed, not rendered. The notice is written by a realm
admin and shown on the page that collects passwords, so it gets the same treatment as other branding text:
control characters and bidirectional overrides are stripped and the length is capped.

## Setting it from Helm

[`examples/login-notice-helm/`](../examples/login-notice-helm/) is a small chart that sets the notice from
values. It renders a ConfigMap and a Job that runs `kcadm.sh`, which every Keycloak image ships.

```yaml
loginNotice:
  realms:
    nebari:
      enabled: true
      managed: true
      title: "Notice"
      text: |
        You are accessing an information system that is provided for
        authorized use only.

        Use of this system may be monitored, recorded and audited.
```

- The values are typed and checked by `values.schema.json`, so a misspelled key fails at `helm template`.
- `enabled: false` removes the realm's notice.
- `managed: true`, the default, means Helm owns the notice: the Job rewrites it whenever the values change, and
  the Admin Console card is read-only. `managed: false` seeds a realm that has no notice and leaves it alone
  after that.
- The Job needs an admin of the `master` realm, from the Secret named in `keycloak.adminSecret`.

This repository does not deploy Keycloak, so the chart is an example to copy into whatever chart does. The
script it runs, [`apply-login-notice.sh`](../examples/login-notice-helm/files/apply-login-notice.sh), also works
by hand.

## Where it is stored

The notice is two realm localization messages, `nebariLoginNoticeTitle` and `nebariLoginNoticeText`, written to
every locale the realm supports. Keycloak's own **Realm settings &rarr; Localization &rarr; Realm overrides**
shows them, and a per-locale edit there is how a notice is translated.

A child theme can supply the same two keys in its `messages_<locale>.properties`. A realm's message wins over
the child theme's.

## For theme developers

- [`src/branding/loginNotice.ts`](../src/branding/loginNotice.ts) holds the message keys, the pages the notice
  shows on, the limits and the normalizers. [`tests/login-notice.spec.ts`](../tests/login-notice.spec.ts) feeds
  them hostile input.
- [`src/login/LoginNotice.tsx`](../src/login/LoginNotice.tsx) is the banner, shared by both themes' templates.
- [`src/login/kcContextExclusions.ftl`](../src/login/kcContextExclusions.ftl) embeds the two keys in the login
  context. Nothing bundles a default, so their absence means no notice.
- [`src/admin/branding/LoginNoticeCard.tsx`](../src/admin/branding/LoginNoticeCard.tsx) is the Admin Console
  card.
- `?preview=login-notice` renders the sign-in page with a notice in the dev server.
