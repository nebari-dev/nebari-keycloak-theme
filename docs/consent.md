# Terms and consent

A realm can ask users to accept a usage policy before they reach any application. The theme styles two ways
to do it. Both are Keycloak's own required actions, so neither needs an extension, and both are set up entirely
in realm configuration. Both run after the user's credentials are checked and before the session starts.

| | Consent (Verify Profile) | Terms and Conditions |
| --- | --- | --- |
| Who is asked | Every user without the current policy version, existing users included | Only users the action is assigned to |
| After a policy change | Change the version; everyone is asked again at their next sign-in | Assign the action to everyone again |
| What is recorded on the user | The accepted version | The time of acceptance |
| Audit trail | `UPDATE_PROFILE` events with the previous and new version, when user events are on | None beyond the attribute |
| Policy text | Plain text | Simple HTML, sanitized |
| Decline | Back to the sign-in page; nothing stored | Sign-in fails; the action stays pending |

Use **consent** when everyone has to accept, including users who existed before the policy, or when the policy
will change. Use **Terms and Conditions** when new users accepting once is enough.

Neither shows anything *before* the user signs in. Keycloak has no built-in step that does; a notice on the
sign-in page itself is a separate feature.

## Consent

### How it works

Two pieces do the work, and it helps to keep them apart:

- **Keycloak decides who is asked, and stores the answer.** The policy is a user-profile attribute, here
  `acceptedUsePolicy`, that is *required* and accepts only one value: the current policy version, such as
  `2026-12`. Keycloak's **Verify Profile** required action checks every user's profile at every sign-in. A user
  without that exact value fails the check, whether they are new, existing, or accepted an older version, and
  Keycloak stops them on its "update your profile" step until the profile passes.
- **The theme only changes how that step looks.** When the consent attribute is the *only* thing wrong with the
  profile, the theme draws the step as a consent screen instead of a profile form.

```mermaid
flowchart TD
    A["User signs in<br/>(password, SSO, ...)"] --> B{"Keycloak: Verify Profile<br/>does the profile pass?"}
    B -->|"yes: acceptedUsePolicy is<br/>the current version"| OK["Signed in"]
    B -->|no| C{"Theme: is the consent attribute<br/>the only field that fails?"}
    C -->|yes| D["Consent screen<br/>policy text, Decline, Accept"]
    C -->|"no: other fields missing too"| E["Keycloak's profile form,<br/>with the policy text and<br/>an accept checkbox among the fields"]
    D -->|Decline| R["Back to the sign-in page<br/>nothing stored,<br/>asked again next time"]
    D -->|Accept| S["Keycloak stores the version on the user<br/>and logs an UPDATE_PROFILE event"]
    E -->|"Submit, box ticked"| S
    S --> OK
```

The consent screen, as a user meets it:

<img src="images/consent/consent-screen.png" alt="The consent screen: the title Acceptable use policy, the policy text in a panel, and Decline and Accept buttons" width="432">

Because the question comes from Keycloak, changing the policy is a matter of changing the version: every stored
answer stops matching, and everyone is asked again at their next sign-in. Nobody has to be assigned anything.

### Turning it on

Everything is realm configuration, in the Admin console or a realm import. Nothing is installed besides the
theme.

**1. The attribute.** **Realm settings &rarr; User profile &rarr; Create attribute**. The name is yours; the
theme finds the attribute by its `nebariConsent` annotation, not by its name.

![The User profile attribute list, with acceptedUsePolicy highlighted](images/consent/user-profile.png)

In **General settings** and **Permission**:

- **Display name**: `${nebariConsentTitle}`, the title message from step 2.
- **Required field** on, **Required for: Only users**. Everyone who signs in is asked, administrators included;
  "only users" means an administrator creating an account in the console doesn't have to fill it in for them.
- **Who can edit / view**: both **User** and **Admin**. The user has to be allowed to submit it.

![General settings and Permission of the attribute: Required field on, required for only users, users and admins can edit and view](images/consent/attribute-settings.png)

In **Validations** and **Annotations**:

- An **options** validator with exactly one option: the current version. The theme shows its consent screen only
  when there is exactly one.
- The annotations `nebariConsent` = `true`, `inputType` = `multiselect-checkboxes`, `inputHelperTextBefore` =
  `${nebariConsentText}`, and `inputOptionLabels`, which maps the version to `${nebariConsentAccept}`. The last
  three are what Keycloak's own profile form uses when it shows the policy among other fields.

![Validations: an options validator allowing 2026-12. Annotations: nebariConsent, inputType, inputHelperTextBefore and inputOptionLabels](images/consent/attribute-validation.png)

The console can't edit an annotation whose value is an object, so `inputOptionLabels` shows as
`[object Object]`. Saving the form keeps the real value; set or change it in the **JSON editor** tab. The whole
attribute, for the JSON editor or `PUT /admin/realms/{realm}/users/profile`:

```json
{
  "name": "acceptedUsePolicy",
  "displayName": "${nebariConsentTitle}",
  "validations": {
    "options": { "options": ["2026-12"] }
  },
  "annotations": {
    "nebariConsent": "true",
    "inputType": "multiselect-checkboxes",
    "inputHelperTextBefore": "${nebariConsentText}",
    "inputOptionLabels": { "2026-12": "${nebariConsentAccept}" }
  },
  "required": { "roles": ["user"] },
  "permissions": { "view": ["admin", "user"], "edit": ["admin", "user"] },
  "multivalued": false
}
```

**2. The messages.** **Realm settings &rarr; Localization &rarr; Realm overrides**, for each locale. The keys
are yours to choose, as long as the attribute points at them. The text is plain text: a blank line starts a new
paragraph, and markup shows as typed.

| Key | Used for | Example |
| --- | --- | --- |
| `nebariConsentTitle` | The screen's title | `Acceptable use policy` |
| `nebariConsentText` | The policy text | `This system is for authorized use only. Activity may be monitored and recorded.` |
| `nebariConsentAccept` | The checkbox label on Keycloak's own form | `I accept the acceptable use policy` |

![Realm overrides with the three nebariConsent messages](images/consent/localization.png)

In a realm import:

```json
{
  "localizationTexts": {
    "en": {
      "nebariConsentTitle": "Acceptable use policy",
      "nebariConsentText": "This system is for authorized use only.\n\nActivity may be monitored and recorded.",
      "nebariConsentAccept": "I accept the acceptable use policy"
    }
  }
}
```

**3. Verify Profile.** **Authentication &rarr; Required actions**: **Verify Profile** must be enabled. It is by
default.

![The Required actions list, with Verify Profile enabled and highlighted](images/consent/required-actions.png)

A realm import that lists `requiredActions` registers only the actions it lists. If yours lists any, include
`VERIFY_PROFILE`, or the realm has no Verify Profile and nobody is asked.

**4. Optional: the audit trail.** **Realm settings &rarr; Events &rarr; User events settings**: turn on **Save
events**. If the realm saves only some event types, add `UPDATE_PROFILE` and `VERIFY_PROFILE` to them.

### Changing the policy, or turning it off

| To | Do |
| --- | --- |
| Ask everyone again, after the policy changes | Update the text, then change the version in both places: the options validator and the key in `inputOptionLabels` (JSON editor), for example to `2027-03` |
| Stop asking, keeping what was recorded | On the attribute, turn **Required field** off and save |
| Remove it | Delete the attribute and the three messages. The versions already stored stay on the users, hidden unless the user profile's **Unmanaged attributes** setting shows them |

Don't turn off **Verify Profile** to stop consent. It also stops Keycloak checking the rest of the profile.

### What is recorded

The version the user last accepted is on the user, under the attribute. An administrator sees it on the user's
**Details** tab:

![A user's details, with Acceptable use policy ticked: I accept the acceptable use policy](images/consent/user.png)

With user events saved, each acceptance is an `UPDATE_PROFILE` event with the time, carrying
`updated_acceptedUsePolicy` and, after a policy change, `previous_acceptedUsePolicy`. A `VERIFY_PROFILE` event
records each time a user was asked. They are on **Events**, or on the user's own **Events** tab:

![The user's events, with the UPDATE_PROFILE event expanded: updated_acceptedUsePolicy is 2026-12](images/consent/events.png)

### How the screen is built

For whoever maintains the theme:

- Keycloak serves Verify Profile as `login-update-profile.ftl`, with the failing fields already marked.
  `getConsentRequest` in [`src/login/consent.ts`](../src/login/consent.ts) returns a consent request only when
  the attribute annotated `nebariConsent: "true"` is the only field marked, and its options validator allows
  exactly one value. [`KcPage.tsx`](../src/login/KcPage.tsx) then renders
  [`Consent`](../src/login/pages/Consent.tsx) instead of the profile form.
- **Accept** submits `acceptedUsePolicy=<version>`. Keycloak validates the whole profile on submit and treats a
  field missing from the form as emptied, so the screen also sends the user's other editable fields back
  unchanged, as hidden inputs. Read-only fields are left out, as Keycloak's own form leaves them out.
- **Decline** is a link to Keycloak's restart-login URL.
- The title, text and label are realm messages named in the attribute (`${nebariConsentTitle}` and so on).
  Keycloakify passes such messages to the page by itself, so the theme's FreeMarker template is unchanged.
- The text is rendered as text, never HTML, with control and bidirectional-override characters removed.

### Limits

- The attribute appears in the user's **Account** console like any other profile field. It is required and the
  validator accepts only the current version, so a user can't set anything else there.
- A user with a live Keycloak session isn't asked until they next sign in.
- Sign-ins that can't show a page are refused until the user has accepted. A script that gets a token with a
  user's password (the password grant) gets `invalid_grant`, "Account is not fully set up".

## Terms and Conditions

Keycloak's **Terms and Conditions** required action. **Accept** records the time on the user, in the
`terms_and_conditions` attribute, and continues to the application. **Decline** ends the sign-in, and the
action stays pending, so the page comes back at the next attempt.

1. **Authentication &rarr; Required actions**: enable **Terms and Conditions**. Turn on **Set as default
   action** to give it to every new user.
2. Existing users get it from **Users &rarr; _user_ &rarr; Required user actions**, or through the Admin API.
3. **Realm settings &rarr; Localization &rarr; Realm overrides**: set `termsTitle` and `termsText` for each
   locale. Keycloak ships `termsText` empty, and the page leaves the text panel out when it is. The text may
   use simple HTML (paragraphs, lists, links). It goes through Keycloak's own sanitizer, as on Keycloak's own
   page, and anything else is stripped.

The same settings in a realm export:

```json
{
  "localizationTexts": {
    "en": {
      "termsTitle": "Acceptable use policy",
      "termsText": "<p>This system is for authorized use only.</p>"
    }
  },
  "requiredActions": [
    {
      "alias": "TERMS_AND_CONDITIONS",
      "name": "Terms and Conditions",
      "providerId": "TERMS_AND_CONDITIONS",
      "enabled": true,
      "defaultAction": true,
      "priority": 20,
      "config": {}
    }
  ]
}
```

That export lists `requiredActions`, so it registers only Terms and Conditions; add the realm's other actions
to the list, Verify Profile included.

Keycloak asks each user once. Nothing re-prompts when the text changes: to ask everyone again after a policy
change, assign the action to them again.

Self-registration has a separate checkbox: the **Terms and conditions** step of the registration flow, under
**Authentication &rarr; Flows &rarr; registration**, which is off by default. It shows the same `termsTitle` and
`termsText` on the sign-up form, and the theme styles it too, but it records nothing on the user.

## Previews

In the dev server, `?preview=consent` and `?preview=terms` render both pages with sample text. See
[Quick start](quick-start.md#the-dev-server-login-pages).
