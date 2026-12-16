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

Consent uses Keycloak's **Verify Profile** required action. On every sign-in Keycloak checks the user's profile
against the realm's user-profile configuration, and stops anyone whose profile doesn't pass. The policy is a
required user-profile attribute whose only allowed value is the current policy version. A user without that
value, new or existing, is stopped and asked.

Keycloak draws that step as its update-profile page. When the consent attribute is the only thing wrong with
the profile, the theme draws it as a consent screen instead: the policy text, **Decline** and **Accept**.
**Accept** stores the version on the user. **Decline** returns to the sign-in page without storing anything, so
the user is asked again next time. If other profile fields also need filling in, the ordinary form is shown,
with the policy text and an "I accept" checkbox among the fields.

### Setting it up

1. **Realm settings &rarr; Localization &rarr; Realm overrides**: add the title, the text and the checkbox label
   for each locale. The keys are yours to choose; these are the ones used below. The text is plain text: a blank
   line starts a new paragraph, and markup shows as typed.

   | Key | Example |
   | --- | --- |
   | `nebariConsentTitle` | `Acceptable use policy` |
   | `nebariConsentText` | `This system is for authorized use only. Activity may be monitored and recorded.` |
   | `nebariConsentAccept` | `I accept the acceptable use policy` |

2. **Realm settings &rarr; User profile**: add an attribute, here `acceptedUsePolicy`, set up as in the JSON
   below. The parts that matter:
   - **Required** for users only, so administrators can still create accounts without it.
   - **Permissions**: users can view and edit it. They have to be able to submit it.
   - An **options** validator with exactly one option, the current policy version, such as `2026-12`. The theme
     shows its consent screen only when there is exactly one.
   - The annotation **`nebariConsent`** set to `true`. That is how the theme recognises the attribute, whatever
     it is called.
   - The display name and the `inputHelperTextBefore` annotation pointing at the title and text messages. The
     theme reads both. Keycloak's own form shows them too, which is what the fallback form uses.

3. **Authentication &rarr; Required actions**: check that **Verify Profile** is enabled. It is by default.

The attribute in the user-profile JSON (**Realm settings &rarr; User profile &rarr; JSON editor**, or
`PUT /admin/realms/{realm}/users/profile`):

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

The localization in a realm export:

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

A realm export that lists `requiredActions` registers only the actions it lists. If yours lists any, include
`VERIFY_PROFILE`, or the realm has no Verify Profile and nobody is asked.

### Changing the policy

Update the text, then change the version in both places: the options validator and the key of
`inputOptionLabels`, for example to `2027-03`. Every stored `2026-12` is now invalid, so every user is asked at
their next sign-in. Nobody has to be assigned anything.

### What is recorded

The user's `acceptedUsePolicy` attribute holds the version they last accepted. With **Realm settings &rarr;
Events &rarr; User events** on, each acceptance is also an `UPDATE_PROFILE` event carrying
`updated_acceptedUsePolicy` and `previous_acceptedUsePolicy`, with its time. A `VERIFY_PROFILE` event records
each time a user was asked.

### Limits

- The attribute appears in the user's **Account** console like any other profile field, and an administrator
  sees it on the user. It is required and the validator accepts only the current version, so a user can't set
  anything else there.
- A user with a live Keycloak session isn't asked until they next sign in.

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
