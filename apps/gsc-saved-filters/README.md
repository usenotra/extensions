# Search Console Saved Filters

Save the regex filters you use in Google Search Console and apply them again in one click, in the Performance report and the Generative AI report.

## Starter pack

On install the extension saves 19 popular SEO regex filters, each checked against a live Search Console property:

| Query                                                               | Page                                          |
| ------------------------------------------------------------------- | --------------------------------------------- |
| Questions, How-to and guides                                        | Homepage, Everything but the homepage         |
| Long-tail (5+ words), AI-style prompts (10+ words), Prompt phrasing | Blog and articles, Docs and help              |
| Head terms (1-2 words)                                              | URLs with parameters, Deep pages (3+ folders) |
| Comparisons and alternatives, Commercial intent, Free               | Pagination and archives                       |
| Year in query, Local intent                                         | Uppercase in URL                              |

Delete the ones you don't need; they stay deleted. **Restore starter filters** on the settings page brings them back, and **Brand filters** turns your brand names into a Brand and a Non-brand query filter.

Search Console matches regex without caring about case, so `notra` and `NOTRA` find the same queries. Start an expression with `(?-i)` to make it case-sensitive, as the Uppercase in URL filter does.

## Apply from the toolbar

Click the extension on any Search Console page. The popup shows the property you're on and a **Search results / Gen AI** switch, and every saved filter gets an **Apply** button. Apply loads that report with the filter already set, keeping the date range and any other filters on the page. Filters saved for any dimension offer **Page** and **Query**.

The Generative AI report only filters by page, so query filters are greyed out there.

Off Search Console, Apply opens a new tab on the last property you visited.

It works because Search Console keeps filters in the address: `page=~regex` matches, `page=_regex` doesn't match, and `query=` works the same way.

## Inside the filter dialog

Open a **Page** or **Query** filter in Search Console. Under the expression field you get a panel with:

- **Saved filters** for that dimension. Click one to switch the dialog to `Custom (regex)`, pick `Matches regex` or `Doesn't match regex`, fill the expression and apply it. Alt+click does the opposite of your click setting.
- **Recent** regex filters you applied by hand, so you can save the good ones later.
- **Save current expression**, which stores what's in the field with the dialog's dimension and match type.

## Settings page

Open it from **Settings** in the popup, or from the browser's extension details. It has:

- every saved filter, with search, add, edit, copy and delete
- **Import and export**: export writes all filters to a JSON file, import adds a file's filters and skips duplicates or replaces your whole set
- **Recent** filters, with Save buttons and Clear recent
- **Behaviour**: whether clicking a saved filter in the dialog applies it or only fills it, and whether to remember recent filters

Import lives on the settings page because the browser closes the toolbar popup as soon as a file picker opens.

## Storage and permissions

Saved filters and settings live in `storage.sync`, so they follow your browser profile across devices. Recent filters and the last property stay in `storage.local`. Nothing leaves the browser.

The extension asks for `storage` and `activeTab`. `activeTab` lets the popup read the address of the tab you clicked it on, to know the property and report.

Search Console matches expressions with [RE2](https://github.com/google/re2/wiki/Syntax), so the editor warns about lookarounds and backreferences, and about expressions over 4,096 characters.

## Develop

```sh
pnpm --filter gsc-saved-filters dev
```

- **Chrome:** `chrome://extensions` → Developer mode → Load unpacked → `dist/chrome`
- **Firefox:** `about:debugging#/runtime/this-firefox` → Load Temporary Add-on → `dist/firefox/manifest.json`

`pnpm build` also writes store-ready zips to `dist/`.

The dialog panel finds Search Console's controls by their English labels, which live in `src/constants.js`. Use Search Console in English, or add your language's labels there. Applying from the toolbar doesn't depend on the language.
