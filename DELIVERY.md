# GitHub Actions and Hostinger

## One-time connection

1. Push this Git history to a private GitHub repository. Set the default branch to master or main. Require pull requests, review of workflow changes and the verify check before merging. Restrict direct writes to deploy/staging and deploy/production to the release automation. Permit the release job to write repository contents.
2. Create GitHub environments named staging and production. Limit each environment to the default branch. Require a trusted reviewer on production and prevent self-review where available. Keep production disabled if required approvals cannot be enforced.
3. Create separate Hostinger Node.js apps, MySQL databases, AUTH_SECRET values, HTTPS AUTH_URL origins and persistent private PROOF_DIR locations. Never use demo or test settings. Configure Node 24, npm ci, npm run release:build and npm start with the hosting port. Confirm the build worker has database access and can run migrations. Keep real credentials in hPanel. Ensure private storage survives rebuilding. Test backup and restore before accepting payments.
4. With deployment disabled, run Verify and deliver on the default branch. After verify passes, create deploy/staging from that exact tested commit. Connect Hostinger's Git integration to this branch and start the initial staging build. Never connect the app directly to the default branch. Review staging and the health endpoint. After explicit production approval, create deploy/production from the same tested commit and connect the production app to that branch. The first Hostinger builds are manual. Enable automatic builds on subsequent pushes to each matching branch.
5. Set GitHub repository variables STAGING_ORIGIN and PRODUCTION_ORIGIN to distinct HTTPS origins without paths or trailing slashes. Set HOSTINGER_CD_ENABLED to true only after those safeguards are in place. The pipeline needs no hosting passwords or long-lived GitHub token.

## Normal changes

- Pull requests run clean installation, an audit blocking high and critical findings, schema migration, type checks, automated tests, production build, database health and Chrome checkout against disposable MySQL. These jobs have read-only repository permissions.
- Merging into the default branch runs verification and promotes the tested commit to deploy/staging. Inspect the resulting staging site. Only push events on main and master are eligible for automatic release.
- For production select Actions → Verify and deliver → Run workflow on the default branch and select production. After verification, approve the production environment job. It checks staging for the same application fingerprint before promoting the default branch tip. A newer commit invalidates a pending release.
- Delivery uses fast-forward pushes only. Hostinger rebuilds the branch. The workflow polls /api/health for the expected build fingerprint and database readiness. The fingerprint covers application code, assets, migrations and build configuration. Documentation-only changes share a fingerprint. Exclude the endpoint from caching. No customer information is returned.

## Release failure and recovery

A failed health check stops the workflow, but a push may already have started deployment. Inspect the Hostinger build and migration logs. Retrying an unchanged branch does not create a new push. Redeploy it in hPanel when needed. For regressions, revert the offending change through a reviewed pull request, verify staging, then approve production. Use only backward-compatible migrations while old servers are running. Never automatically reverse database migrations. Restore a verified backup under operator supervision if data recovery is needed.

On Windows, stop the app using the local Prisma DLL before regenerating the client. The GitHub runner uses a clean Linux workspace. Keep credentials and screenshots out of source control.