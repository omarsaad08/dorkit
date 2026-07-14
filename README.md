# DorkIt

A simple local web app for browsing and searching Google dork queries.

## Run locally

From the project folder, start a local server:

```bash
python3 -m http.server 8000
```

Then open:

```text
http://127.0.0.1:8000
```

## Notes

- The app loads dorks from `google_dorks.json`.
- You can set a target domain, search filters, and favorite dorks.
