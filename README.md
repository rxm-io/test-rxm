# Instamart alerts

GitHub Actions runs the [upstream scanner](https://github.com/jairaj26/swiggy-instamart-deals/tree/93b81bd33692fa4eefbef9c0732c55136bfe3898) at a pinned revision. The patch adds rolling price comparisons and individual Telegram messages.

Only scheduled runs and maintainer dispatches scan products. Telegram and store settings come from repository secrets. Price history stays in a separate private repository. Worker cache files and observation artifacts are encrypted before upload.

The daily CSV counts observed variants and compares the first and last prices within each completed IST day. Single observations are listed separately. No row is generated for a day without data. Coverage varies by store availability and response rate.

Alerts exclude Christmas terms in item and category text. With at least three recent samples, prices at or above the usual price are skipped. A drop of at least 30% below usual can qualify subject to brand limits and duplicate checks.
