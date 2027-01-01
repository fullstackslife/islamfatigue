# IslamFatigue

IslamFatigue is a standalone research site at IslamFatigue.xyz. It is a catalog of radical Islamist individuals and organizations worldwide with a documented public record of spreading hate, inciting violence, or supporting designated terrorist organizations. Every public claim must meet one evidence standard.

## Stack

- Astro 5 with TypeScript, static output
- Plain CSS with logical properties for right-to-left languages
- Node scripts for public copy lint and content validation
- Docker multi-stage build: Node 22 builds, nginx serves the static files

## How to run

```sh
npm install
npm run dev
npm run build
docker build -t islamfatigue .
```

Run the public copy lint on its own:

```sh
npm run lint:copy
```

The lint also runs in `prebuild`, so `npm run build` fails if public copy has an em dash or the forbidden legacy brand word.

Run the content validator stub:

```sh
npm run validate:content
```

## Repo layout

```text
.astro/                     Astro generated types (not committed)
public/                     Static files: robots.txt, favicon.svg
scripts/
  lint-public-copy.mjs      Scans src/ and public/ for em dashes and legacy brand word
  validate-content.mjs      Stub for the Prompt 2 content validator
src/
  components/
    SiteHeader.astro        Brand and navigation to all sections
    SiteFooter.astro        Footer links
  layouts/
    Base.astro              HTML shell, head meta, header, main, footer
  pages/
    index.astro             Home
    individuals.astro       Radical individuals stub
    organizations.astro     Radical organizations stub
    ideology.astro          Ideology stub
    how-it-spreads.astro    How it spreads stub
    reports.astro           Reports stub
    submit-a-tip.astro      Tip intake stub
    about.astro             Mission
    standards.astro         Evidence standard (real text)
    corrections.astro       Correction and removal process stub
    404.astro               Not found page
  styles/
    global.css              Global styles, logical properties, RTL rule
Dockerfile                  Multi-stage build (node:22-alpine, nginx:alpine)
nginx.conf                  nginx server config for dist/
docker-compose.yml          Local container run on port 8080
astro.config.mjs            Static output, site https://islamfatigue.xyz
tsconfig.json               Astro strict TypeScript config
package.json                Scripts and dependencies
```

## Commit author rule

Every commit must be authored as:

```text
fullstackslife <207658361+fullstackslife@users.noreply.github.com>
```

Set this in the repo before the first commit:

```sh
git config user.name "fullstackslife"
git config user.email "207658361+fullstackslife@users.noreply.github.com"
```

Do not let a different global identity override the repo config. Check with `git config --list` and verify each commit with `git log --format=fuller`.
