# Browser check

This check uses a local HTTP server and Playwright Chromium. From the repository root, install the locked dependency and browser once:

```sh
npm ci
npx playwright install chromium
```

Run the R56-T043 check:

```sh
node tests/course/r56-t043.mjs
```

The script exits non-zero on assertion failure or an unexpected page error, and writes its baseline, inputs, expected and actual results, and tool versions to `work/R56-T043/results.md`. The helper closes its server and browser context in a `finally` block.
