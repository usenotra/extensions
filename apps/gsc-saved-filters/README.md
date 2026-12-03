# Search Console Saved Filters

Save the regex filters you use in Google Search Console and apply them again in one click, in the Performance report, the Generative AI report and any other report with the same filter dialog.

## How it works

Open a **Page** or **Query** filter in Search Console. Under the expression field you get a panel with:

- **Saved filters** for that dimension. Click one to switch the dialog to `Custom (regex)`, pick `Matches regex` or `Doesn't match regex`, fill the expression and apply it. Alt+click fills the dialog without applying.
- **Recent** regex filters you applied by hand, so you can save the good ones later.
- **Save current expression**, which stores what's in the field with the dialog's dimension and match type.

The toolbar popup lists every saved filter, lets you add, edit, copy and delete them, and imports or exports them as JSON so a team can share one set.

Saved filters live in `storage.sync`, so they follow your browser profile across devices. Recent filters stay in `storage.local`. Nothing leaves the browser.

Search Console matches expressions with [RE2](https://github.com/google/re2/wiki/Syntax), so the popup warns about lookarounds and backreferences, and about expressions over 4,096 characters.

## Develop

```sh
pnpm --filter gsc-saved-filters dev
```

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

`pnpm build` also writes store-ready zips to `dist/`.

The dialog is driven by its English labels, which live in `src/constants.js`. Use Search Console in English, or add your language's labels there.
