# Instamart alerts

GitHub Actions runs the [upstream scanner](https://github.com/jairaj26/swiggy-instamart-deals/tree/main) at the revision in [upstream.json](upstream.json). The patch adds rolling price comparisons and individual Telegram messages.

Only scheduled runs and maintainer dispatches scan products. Telegram and store settings come from repository secrets. Price history stays in a separate private repository. Worker cache files and observation artifacts are encrypted before upload.

The daily CSV counts observed variants and compares the first and last prices within each completed IST day. Single observations are listed separately. No row is generated for a day without data. Coverage varies by store availability and response rate.

Alerts exclude Christmas terms in item and category text. With at least three recent samples, prices at or above the usual price are skipped. A drop of at least 30% below usual can qualify subject to brand limits and duplicate checks.

## Upstream review

[Upstream updates](https://github.com/rxm-io/test-rxm/actions/workflows/upstream.yml) checks the original main branch daily at 08:17 IST. The scanner stays pinned until the owner explicitly approves a revision. Unchanged checks are silent. Duplicate notices are suppressed while GitHub retains the cache entry.

Review the compare link and check the test result before switching. The tests cover patch application, syntax, campaign structure and offline alert rules. They do not verify live product access, dependency safety, or the behavior of every changed file. The scanner uses this repository's workflows, so upstream workflow changes require separate review.

In Run workflow on main, choose check for a manual check or preview for a Telegram test. Choose approve and paste the exact full SHA from the notification to activate it after another test. Only the current upstream tip is eligible. If a newer revision appeared, check again. To revert, choose rollback and enter the previous SHA from upstream.json. This restores the code pin only. A failed check or stale approval leaves the live revision unchanged.

The previous low is displayed even when it matches the current offer. For the same product and pack, only a strictly lower qualifying price can trigger another alert on the same day in India. On a later day, a previously alerted price becomes eligible again if a later observation in the seven-day history shows a higher price than the last alert and the current offer is at least 30% below that observation. Missing scans and the calendar date do not reset the alert. Brand limits and exclusions still apply.
