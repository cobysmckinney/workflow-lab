# From personalized pages to one print request

![Proof cover from the synthetic test order](proof/cover.png)

[Cover PDF](proof/cover.pdf) · [12-page interior PDF](proof/interior.pdf) · [Recorded run](proof/receipt.json) · [Test cases](test.mjs)

A printer can accept a job and lose the response on its way back. If the shop treats that timeout as a rejection and tries again, a customer could receive two books.

This offline demo reserves a store, order and line item in SQLite before the printer call. If the response is lost, the order stays on hold for reconciliation. The original files, reference and print status can be checked before anyone authorizes another attempt.

## What happened in the test

| Input | Observed outcome |
|---|---|
| Pages arrive as 1, 10, 11, 12, 2 … 9 | One cover, then an interior assembled from 1 to 12 |
| A page number is missing or repeated | The files fail validation before any print request |
| Twelve deliveries for the same item arrive together | One call to the simulated printer |
| The customer orders two different designs | Separate line items get separate jobs |
| The quantity changes after submission | The change goes to review |
| The printer times out, then the worker restarts | The reservation persists and blocks a blind retry |
| A shipment notice arrives twice | The second notice makes no change |

## Try it

Use Node 22.16 or newer. From this folder run

```sh
npm ci --ignore-scripts
npm test
npm run demo
```

Open `out/cover.pdf`, `out/interior.pdf` and `out/receipt.json`. Count the petals to check the page order. The original art and name are synthetic. The demo builds its files locally, with no external calls.

## Before connecting a shop

[Customily can produce one file per page](https://help.customily.com/articles/5419388498-multi-file-templates). [Lulu's Print API expects one cover PDF and one interior PDF](https://help.api.lulu.com/en/support/solutions/articles/64000254607-what-files-are-required-for-lulu-print-api-production-). Check the actual export format and template mapping first. The example accepts trusted one-page PDFs and uses illustrative dimensions and standard PDF fonts. The sample is for checking assembly only.

A live integration also needs verified event origins, a production store for jobs and files, restricted file access, reconciliation, expiry and deletion rules, shipping updates, error alerts and a sandbox test against the selected product's page count, trim, bleed, spine, embedded fonts and print requirements. The simulated printer does not submit an order or create a charge.

Built and tested with OpenAI Codex.
