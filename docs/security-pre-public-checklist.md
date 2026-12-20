# Pre-Public Security & Secret-Rotation Checklist

Complete these manual checks before opening the `z-chat-ai` repository publicly or promoting beyond private alpha. **Do not** run destructive git history rewrites automatically while topic or RC branches are active.

## 1. Rotate Any Historical `.env.prod` Credentials

Commit `6b81ff0` untracked `.env.prod`, but earlier commits in git history (`6b81ff0^`) still contain historical placeholder/smoke `.env.prod` values.

- [ ] Confirm **no** production `POSTGRES_PASSWORD`, `APP_SECRET`, `CRON_SECRET`, `OPENAI_API_KEY`, or `SENTRY_DSN` matches any value committed prior to `6b81ff0`.
- [ ] Mint fresh `APP_SECRET` (`openssl rand -hex 32`) and `CRON_SECRET` (`openssl rand -hex 32`) for production deployments.
- [ ] Re-mint operator/alpha HMAC bearer tokens (`uv run python -m app.cli.mint_token <user-uuid>`) after rotating `APP_SECRET`.
- [ ] Verify `.env` and `.env.prod` remain gitignored and absent from `git status` / `git ls-files`.

## 2. Optional: Scrub `.env.prod` From Git History Before Making Repo Public

If the repository will be published as public open source, coordinate a branch freeze and run:

```bash
# Requires git-filter-repo (https://github.com/newren/git-filter-repo)
git filter-repo --invert-paths --path .env.prod
git push --force --all
git push --force --tags
```

Notify all contributors to re-clone after a history rewrite.
