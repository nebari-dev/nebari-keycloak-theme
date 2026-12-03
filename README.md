<p align="center">
  <a href="https://nebari.dev">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/nebari-dev/nebari-design/main/logo-mark/horizontal/standard/Nebari-Logo-Horizontal-Lockup-White-text.png">
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/nebari-dev/nebari-design/main/logo-mark/horizontal/standard/Nebari-Logo-Horizontal-Lockup.png">
      <img alt="Nebari" src="https://raw.githubusercontent.com/nebari-dev/nebari-design/main/logo-mark/horizontal/standard/Nebari-Logo-Horizontal-Lockup.png" width="300">
    </picture>
  </a>
</p>

<h1 align="center">Nebari Keycloak Theme</h1>

<p align="center">
  <strong>Sign-in, account and admin screens for Keycloak, in the Nebari design system.</strong><br />
  One theme covers the login pages every user sees first, the self-service Account console and the Admin
  Console, so authentication looks like the rest of Nebari instead of stock Keycloak.
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="tests/screenshots/linux/nebari/full-page-dark.png">
    <source media="(prefers-color-scheme: light)" srcset="tests/screenshots/linux/nebari/full-page-light.png">
    <img src="tests/screenshots/linux/nebari/full-page-light.png" alt="The Nebari sign-in page" width="400">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/nebari-dev/nebari-keycloak-theme/actions/workflows/playwright.yml"><img
  src="https://github.com/nebari-dev/nebari-keycloak-theme/actions/workflows/playwright.yml/badge.svg" alt="Playwright CI"></a>
  <a href="https://github.com/nebari-dev/nebari-keycloak-theme/actions/workflows/publish-keycloak-image.yml"><img
  src="https://github.com/nebari-dev/nebari-keycloak-theme/actions/workflows/publish-keycloak-image.yml/badge.svg" alt="Publish"></a>
  <a href="https://github.com/nebari-dev/nebari-keycloak-theme/releases/latest"><img
  src="https://img.shields.io/github/v/release/nebari-dev/nebari-keycloak-theme?logo=github&label=release" alt="Latest release"></a>
  <a href="https://www.keycloak.org"><img src="https://img.shields.io/badge/Keycloak-26-4d4d4d?logo=keycloak&logoColor=white" alt="Keycloak 26"></a>
  <a href="https://www.keycloakify.dev"><img src="https://img.shields.io/badge/Keycloakify-11-6a5acd" alt="Keycloakify 11"></a>
</p>

<p align="center">
  <a href="docs/quick-start.md">Quick start</a> &middot;
  <a href="docs/development.md">Development</a> &middot;
  <a href="docs/architecture.md">Architecture</a> &middot;
  <a href="docs/deployment.md">Deployment</a> &middot;
  <a href="docs/customization.md">Customization</a> &middot;
  <a href="docs/theme-customization.md">Theme customization</a> &middot;
  <a href="docs/screenshots.md">Screenshots</a> &middot;
  <a href="AGENTS.md">AGENTS.md</a>
</p>

> **Status:** 2.0 is the current release, published as `quay.io/nebari/nebari-keycloak-theme`. Coming from
> 1.x? Read [Upgrading](docs/upgrading.md) first: the Collab theme is gone and the image moved from ghcr.io to
> Quay. Nebari Infrastructure Core (NIC) doesn't select this theme by default yet; selecting it is a per-realm
> setting &mdash; see [Deployment](docs/deployment.md#selecting-the-theme).

## What is in it

The theme is built with [Keycloakify](https://www.keycloakify.dev/). Each theme in
[`themes.json`](themes.json) is packaged in its own JAR, and each JAR contains three Keycloak themes under that
theme's name:

| Theme | What it covers | How it is built |
| --- | --- | --- |
| **Login** | Sign in, register, reset and update password, verify email, update profile, info and error pages | Written for this repo on the Nebari design-system components |
| **Account** | The self-service Account console | Keycloak's own console, restyled through a component shim and a token bridge |
| **Admin** | The Admin Console | Same approach as Account, plus a Nebari sidebar, data table and header |

The consoles are roughly 520 views vendored from Keycloak. Rather than rewriting them, the theme swaps the
components they import underneath them, so upstream Keycloak changes keep flowing in. How that works, and
where it stops, is in [Architecture](docs/architecture.md).

## Themes

[`themes.json`](themes.json) lists the themes to build, and each one is packaged into its own JAR:

| Theme | Login pages | For |
| --- | --- | --- |
| `nebari` | Nebari design-system components, Nebari logo and palette | Nebari's own deployments |
| `template` | Stock shadcn/ui components, no logo, neutral palette | A starting point to brand |

Each JAR is named `<theme>-keycloak-theme-for-kc-all-other-versions.jar` (Keycloak 26+) or
`<theme>-keycloak-theme-for-kc-22-to-25.jar`. The image `quay.io/nebari/nebari-keycloak-theme` (amd64 and
arm64) carries both.

Two ways to brand them without a fork:

- **Theme customization**, an Admin Console page that rebrands a realm's login pages at runtime: name, logos,
  palette, layout, font and more, previewed before publishing and portable as JSON. See
  [Theme customization](docs/theme-customization.md), which also covers adding a theme to this repo.
- **A child theme**, a Keycloak theme with `parent=nebari` in your own repository and image, for your own CSS,
  logo files and login wording. See [Child themes](docs/child-themes.md).

## Quick start

You need Node.js `^20.19` or `>=22.12` and Docker.

```bash
npm install
npm run build-keycloak-theme           # builds every theme's JARs into dist_keycloak/
docker compose up -d --build keycloak  # Keycloak 26 with every theme and a seeded dev realm
```

To build one theme only, run `npm run build-keycloak-theme -- --theme nebari`; `-- --list` prints the
available names. The `--` is needed so npm passes the flags on to the script. Building needs Java 17+ and
Maven, which Keycloakify calls to assemble the JARs.

The seeded realm selects `nebari`. To try another theme, switch the realm's themes under
**Realm settings &rarr; Themes**. Then sign in on the `nebari` realm:

| Console | URL | Sign in as |
| --- | --- | --- |
| Admin | http://localhost:8080/admin/nebari/console/ | `nebari-admin` / `nebari-admin` |
| Account | http://localhost:8080/realms/nebari/account/ | `demo` / `demo` |

For login-page work you don't need Keycloak at all &mdash; `npm run dev` serves every login page from a mock
context at http://localhost:5173/?preview=login. Add `&theme=template` to preview another theme, for example
http://localhost:5173/?preview=login-providers&theme=template. [Quick start](docs/quick-start.md) covers both loops and why
`master` still shows the stock consoles.

## Accessibility tests

Every login page and the main Admin and Account console screens are checked against WCAG 2.2 AA in each theme,
light and dark: an axe scan (contrast, labels, ARIA, landmarks) plus keyboard checks (Tab reaches every control,
focus is always visible, nothing traps focus).

```bash
npm run test:a11y            # login pages, from the dev server
npm run test:a11y:consoles   # Admin and Account consoles; needs the compose Keycloak above
npm run test:smoke:consoles  # opens every Admin screen and tab; needs the compose Keycloak above
```

A failure names the rule and the element &mdash; for contrast, the two colours and the ratio &mdash; or, for
keyboard checks, the controls by role and name. Problems already tracked are listed in
[`tests/a11y/known-violations.ts`](tests/a11y/known-violations.ts) with the issue that will fix each one.
Both run in CI on every pull request. [Development](docs/development.md#accessibility-tests) covers what each
check catches and how to read a failure.

## Project layout

| Path | What lives there |
| --- | --- |
| `src/login/` | The login theme: page router, template, pages, preview mocks, translations |
| `src/admin/`, `src/account/` | The consoles. Mostly vendored from Keycloak and gitignored; the tracked files are the ones this theme owns |
| `src/shared/` | Vendored code shared by both consoles, including the PatternFly shim every view imports through |
| `src/components/ui/` | Nebari design-system components from the `@nebari` registry. Upstream-managed &mdash; never edit |
| `src/components/patternfly/` | Adapters that present PatternFly's API and render Nebari components |
| `src/components/nebari/` | Compositions owned by this repo, such as the profile menu and password field |
| `src/themes/` | The theme catalog: each theme's logo, default palette and editor setting |
| `src/branding/` | Runtime branding: the published config, its validation, palette derivation, image upload, and the login notice's text rules |
| `examples/login-notice-helm/` | An example chart that sets a realm's login notice from Helm values |
| `custom_themes/` | Branding presets the editor offers for import, shipped inside the JAR |
| `src/theme.css` | Tokens, the cascade-layer order and login-page styles |
| `themes.json` | The themes to build; one JAR pair per theme |
| `biome.json` | Lint and format rules, and the files each one skips &mdash; see [Development](docs/development.md#lint-and-format) |
| `scripts/` | The per-theme JAR build, and upgrade guards that catch silent breakage on a Keycloak bump |
| `tests/` | Playwright tests against the dev server: screenshot baselines (one folder per suite), branding and child-theme checks, and the login accessibility suite in `tests/a11y/` |
| `tests/a11y/`, `tests/console/` | The console accessibility suites, the Admin smoke test and the doc-image capture, which need a real Keycloak; run from `playwright.consoles.config.ts` |
| `examples/child-theme/` | A complete example child theme, `acme`, with its Dockerfile |
| `docs/` | Everything below |

## Documentation

| Guide | What is in it |
| --- | --- |
| [Quick start](docs/quick-start.md) | The two dev loops, the seeded realm, and which URL to open |
| [Development](docs/development.md) | Scripts, previews, screenshot baselines, accessibility tests, upgrade guards and what CI runs |
| [Architecture](docs/architecture.md) | The three themes, the component shim, cascade layers and theme state |
| [Ownership](docs/ownership.md) | Which Keycloak files this theme forks, why, and what keeps them honest |
| [Customization](docs/customization.md) | Tokens, logo, translations, login pages and design-system components |
| [Deployment](docs/deployment.md) | JARs, the published image, and selecting the theme on a realm |
| [Upgrading](docs/upgrading.md) | What changes between major versions, and what to do about it |
| [Theme customization](docs/theme-customization.md) | The runtime branding editor, the `template` theme, and adding a theme |
| [Login notice](docs/login-notice.md) | A per-realm banner on the sign-in pages, set from the Admin Console or Helm |
| [Child themes](docs/child-themes.md) | Extending this theme from another repository: CSS, logos and login wording, without a fork |
| [Screenshots](docs/screenshots.md) | Every login page in light and dark mode, as `main` renders it |
| [Releasing](docs/releasing.md) | The publish workflow, versioning and dependency policy |
| [AGENTS.md](AGENTS.md) | Working agreement for coding agents, including mistakes already made here |

### Decision records

Real choices get a record in [`docs/adr/`](docs/adr/), numbered and append-only &mdash; to change one, add a
new record that marks the old one superseded.

| | |
| --- | --- |
| [0001](docs/adr/0001-adopt-the-nebari-design-registry.md) | Build the login pages on the `@nebari` design-system registry |
| [0002](docs/adr/0002-restyle-the-consoles-through-a-shim.md) | Restyle the consoles through a PatternFly shim, not by forking views |
| [0003](docs/adr/0003-pin-the-cascade-layer-order.md) | Pin one cascade-layer order and wrap PatternFly in its own layer |
| [0004](docs/adr/0004-keep-owned-files-few-and-guarded.md) | Keep owned files few, and guard the ones that stay owned |
| [0005](docs/adr/0005-run-the-server-ahead-of-the-console-sources.md) | Run the Keycloak server ahead of the vendored console sources |
| [0006](docs/adr/0006-support-child-themes.md) | Support Keycloak child themes as the extension path beyond runtime branding |

## License

[Apache License 2.0](LICENSE).
