# Architecture

## Three Keycloak themes per JAR

The repo ships the themes listed in [`themes.json`](../themes.json), `nebari` and `template`.
[`scripts/build-keycloak-themes.mjs`](../scripts/build-keycloak-themes.mjs) runs one `vite build`, then
`keycloakify build` once per theme with `KEYCLOAKIFY_THEME_NAME` set, which
[`vite.config.ts`](../vite.config.ts) passes as `themeName`. So each JAR contains three Keycloak themes under
one theme's name, and the script fails the build if a JAR contains more than one. The three themes are built
very differently, because the problem is different for each:

| Theme | Size of the problem | Approach |
| --- | --- | --- |
| Login | A dozen pages, rendered by Keycloak from a context object | Written from scratch in `src/login/` on design-system components |
| Account | A full React app Keycloak ships | Keep Keycloak's app; swap the components underneath it |
| Admin | ~520 views, also a full React app | Same as Account, plus a Nebari sidebar, data table and header |

The login theme is ordinary code this repo owns. The consoles are the interesting part: rewriting 520 views
would mean owning 520 files that Keycloak keeps changing, forever. So the theme leaves the views alone and
changes what they are made of.

## The login theme

[`src/login/KcPage.tsx`](../src/login/KcPage.tsx) routes on the page Keycloak asks for. Nine pages have custom
implementations in [`src/login/pages/`](../src/login/pages/) &mdash; sign in, register, info, error, reset
password, update password, verify email, update profile and terms and conditions. Update profile also has a
consent screen, drawn in its place when the realm's consent attribute is the only field to fill in; see
[Terms and consent](consent.md). Every other page falls through to Keycloakify's default implementation, so a
page this theme hasn't written still works, just unstyled.

Each theme has its own set of those nine pages, chosen once by
[`src/login/uiSets.ts`](../src/login/uiSets.ts) from the theme name Keycloak reports:

| Set | Pages and shell | Components |
| --- | --- | --- |
| `nebari` | [`src/login/pages/`](../src/login/pages/), [`src/login/Template.tsx`](../src/login/Template.tsx) | The `@nebari` registry (Base UI) in `src/components/ui/`, plus [`PasswordField`](../src/components/nebari/PasswordField.tsx) for the reveal toggle |
| `template` | [`src/login/template/pages/`](../src/login/template/pages/), [`src/login/template/Template.tsx`](../src/login/template/Template.tsx) | Stock shadcn/ui (Radix) in `src/components/shadcn/` |

The two component libraries' APIs differ, so the sets can't share page code. Every member is loaded lazily, so a
realm only downloads the set it uses. The shell owns the card, logo and messages, and applies a realm's
[runtime branding](#runtime-branding).

[`src/main.tsx`](../src/main.tsx) is the entry point. In production Keycloak injects the context; in the dev
server the `?preview=` mock stands in for it, and `?theme=<name>` picks a theme from `themes.json`.

## Theme name

The theme is decided at runtime from the theme Keycloak is rendering. `src/main.tsx` stamps
`kcContext.themeName` on `<html>` as `data-brand` and `kcContext.themeType` as `data-kc-theme-type`, so CSS
and tests can tell which theme and which page type they are looking at. When a
[child theme](child-themes.md) sets `brand` in its `theme.properties`, that name is stamped instead, and the
child's `styles` are loaded after this theme's CSS ([`src/themes/childTheme.ts`](../src/themes/childTheme.ts)). Each theme's logo, default palette
and editor switch are defined in [`src/themes/themeCatalog.ts`](../src/themes/themeCatalog.ts), which the
login pages and both console mastheads read. A realm can override the logo and palette at runtime; see
[Theme customization](theme-customization.md).

## Runtime branding

A realm's Theme customization config is stored in its localization messages, so it reaches the login pages
through Keycloak's own message resolution with no request of its own. The login shell validates it with
`normalizeBrandingConfig` and applies it as inline CSS custom properties (`--primary`, `--card`, ...), which the
design-system components already read, plus a few data attributes for the advanced settings. On the `nebari`
theme this is gated on `[data-branded]`, so an unbranded realm renders exactly as without it. The consoles read
the same messages for their masthead logo. The details, and the constraints anyone changing it must keep, are in
[Theme customization](theme-customization.md).

## The consoles: swapping components underneath

Every console view imports PatternFly the same way, through one module:
[`src/shared/@patternfly/react-core/index.tsx`](../src/shared/@patternfly/react-core/index.tsx). Keycloakify
generates that file as a one-line `export * from "@patternfly/react-core"`. This theme owns it and adds a few
exports after the wildcard. In ES modules an explicit export wins over a re-exported one, so those names now
resolve to Nebari components &mdash; in every view, without editing any of them.

```mermaid
flowchart LR
    V["~520 console views<br/>(vendored, untouched)"] --> S["PatternFly shim<br/>src/shared/@patternfly/react-core"]
    S -->|"Button, TextInput, TextArea,<br/>Switch, Checkbox, Label, MenuToggle"| A["Adapters<br/>src/components/patternfly"]
    S -->|"everything else"| P["PatternFly<br/>restyled by src/admin/index.css"]
    A --> U["Nebari components<br/>src/components/ui"]
```

That gives three tiers, and each has one rule:

| Tier | Path | Rule |
| --- | --- | --- |
| Design-system components | `src/components/ui/` | **Never edit.** Installed from the `@nebari` registry, which overwrites them on upgrade |
| Adapters | `src/components/patternfly/` | Present PatternFly's API exactly, render a Nebari component. Change look through `className` and the Base UI `render` prop |
| Everything else | stays PatternFly | Restyled to the same tokens by [`src/admin/index.css`](../src/admin/index.css) |

Some components stay on PatternFly deliberately &mdash; specialised table bodies, `Radio`, `Select`, `Modal`,
toast alerts and `variant="control"` buttons, which are built to sit flush against an input group. The
reasoning for each is in [`src/components/patternfly/README.md`](../src/components/patternfly/README.md).

### Things the adapters have to get exactly right

The views were written against PatternFly, so an adapter that differs from PatternFly in any observable way
breaks every view that relies on it. Three cases have mattered:

- **Refs.** Forms spread `{...register("field")}` from react-hook-form onto these controls, and that carries a
  callback ref. React 18 won't pass `ref` through a plain function component, so each adapter forwards it
  explicitly. Without that, fields render and save blank.
- **Change events.** PatternFly's `onChange` is `(event, value)`. Base UI's `onCheckedChange` passes an
  `eventDetails` wrapper instead of an event, so the adapters build a change event from
  `eventDetails.event`. Before that fix, react-hook-form stored the whole wrapper object as a checkbox's value.
- **Prop precedence.** PatternFly lets `readOnlyVariant` win over `readOnly`. The adapter matches, so an
  explicit `readOnly={false}` can't re-enable a field the console marked immutable.

## Cascade layers

The single most load-bearing line of styling setup is at the top of [`src/theme.css`](../src/theme.css):

```css
@layer theme, base, patternfly, components, utilities;
```

PatternFly ships its CSS unlayered, and **unlayered CSS beats every cascade layer, regardless of selector
specificity.** So PatternFly's global reset (`* { padding: 0 }`) was beating every Tailwind utility and
stripping design-system components of their padding, font size and layout.

The `patternflyCssLayer` plugin in [`vite.config.ts`](../vite.config.ts) wraps each PatternFly stylesheet in a
`patternfly` layer at build time. Where that layer sits is the whole point:

- **above `base`**, so Tailwind's reset doesn't strip PatternFly's own padding and borders
- **below `utilities`**, so a utility class on a design-system component still beats PatternFly's reset

The plugin repeats the order statement at the top of every PatternFly file, because a layer's position is fixed
the first time the browser sees its name, and PatternFly's CSS can load before `theme.css` does.

**Before adding CSS, decide which layer it belongs in.** Two mistakes have already been made here:

- **Unlayered rules beat design-system components too.** Bare element selectors written for the login pages
  (`a`, `input[type="text"]`) leaked into the consoles and overrode component styling. They are now scoped with
  `:where(.nebari-login-wrapper)`, which confines them without adding specificity. Watch the specificity when
  you scope: wrapping `:not([data-slot])` in `:where()` matters, because a bare `:not()` counts as an attribute
  selector and was enough to turn the social sign-in buttons purple.
- **`src/admin/index.css` is unlayered by default.** A rule there outranks every named layer however weak its
  selector &mdash; one pinned an error icon onto every valid field by beating Tailwind's `hidden` utility. Put
  rules there inside a layer unless they genuinely need to win.

## Theme state

Light, dark or system is one preference, stored in `localStorage` under `nebari-admin-theme` and shared by the
login pages and both consoles. It has to be mirrored onto two theming systems &mdash; Nebari's tokens key off
`.dark` and `[data-theme]`, PatternFly's off `.pf-v5-theme-dark` &mdash; and applied early enough to avoid a
flash of the wrong theme.

Three pieces do that, in order:

| When | What | File |
| --- | --- | --- |
| Before the page paints | Reads the stored preference, sets both classes and the background | `public/keycloak-theme/{admin,account}/early-color-scheme.js` |
| Before React mounts | Same, plus cross-tab sync and the realm's Dark Mode setting | `src/{admin,account}/colorScheme.ts` |
| While the app runs | Owns `.dark`; mirrors it onto PatternFly | `useThemePreference`, then `useNebariTheme` |

**`.dark` has exactly one owner, `useThemePreference`.** `useNebariTheme` only mirrors the resolved state onto
PatternFly, `[data-theme]` and `color-scheme`. It must be mounted once per document, so each console calls it
in its header and passes the mode down.

If a realm turns Dark Mode off (**Realm settings &rarr; Themes**), the header doesn't mount the hook at all and
`colorScheme.ts` holds the page in light mode.

The pre-paint scripts and `colorScheme.ts` must change together. The upstream `colorScheme.ts` in
`@keycloakify/keycloak-admin-ui` says so in its opening comment: change how dark mode works and you must
update the early script too.

## Known gaps

- **`src/account/nebari-account.css`** is an older restyling of PatternFly with hardcoded hex values rather
  than tokens. The Account console won't be fully consistent until it is converted.
- **Two ways to style login fields.** The update-profile page, and registration when the realm has User Profile
  enabled, render fields through Keycloakify's `UserProfileFormFields`, which takes CSS class names rather than
  components. So the `.nebari-*` field classes have to be kept visually in step with the components by hand.
- **React 18 versus the registry.** Registry components take `ref` as a plain prop, the React 19 convention.
  Where a DOM node is needed &mdash; menu triggers, tooltips &mdash; the theme renders one through the `render`
  prop, and the PatternFly tooltip is still used for that reason.
- **The consoles are only tested for accessibility.** CI scans the main Admin and Account screens against a
  real Keycloak, but nothing checks that a console screen still works. See
  [Development](development.md#what-ci-checks).
