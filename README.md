# Extensions

Browser extensions built by Notra, in a pnpm + Turborepo monorepo.

| Extension                                          | What it does                                                         |
| -------------------------------------------------- | -------------------------------------------------------------------- |
| [`apps/gsc-saved-filters`](apps/gsc-saved-filters) | Save and reuse custom regex filters in Google Search Console         |
| [`apps/notra`](apps/notra)                         | See which search and AI crawlers can reach a page and what they read |

## Setup

```sh
pnpm install
pnpm build          # builds every extension into apps/*/dist
pnpm dev            # rebuilds unpacked extensions on change
pnpm check          # oxlint + oxfmt
```

Each extension builds a `dist/chrome` and a `dist/firefox` folder plus a zip of each for the stores.

## License

[MIT](LICENSE), copyright Notra, Inc. The bundled Inter font is under the [SIL Open Font License](apps/gsc-saved-filters/src/fonts/OFL.txt).
