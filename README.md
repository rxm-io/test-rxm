# Instamart alerts

GitHub Actions runs the [upstream scanner](https://github.com/jairaj26/swiggy-instamart-deals/tree/93b81bd33692fa4eefbef9c0732c55136bfe3898) at a pinned revision. The patch adds rolling price comparisons and individual Telegram messages.

Only scheduled runs and maintainer dispatches scan products. Telegram and store settings come from repository secrets. Price history stays in a separate private repository. Worker cache files and observation artifacts are encrypted before upload.
