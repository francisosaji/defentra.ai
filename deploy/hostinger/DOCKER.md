# Defentra web releases on Hostinger VPS

This release packages the TanStack web app, including account and dashboard routes. It uses the existing Node HTTP entry point and leaves the existing scan worker and database deployment independent.

## First release

1. Verify the running Node service and Nginx vhost on the VPS. Keep the existing listener (the repository vhost points to port 3010). Verify Docker Engine and Docker Compose v2.30+ are installed and check the VPS architecture. The workflow builds an amd64 image on the GitHub Ubuntu runner.
2. Install `compose.web.yml` and `deploy-web-image.sh` from this directory under `/opt/defentra-web`, with write access to the release state for the deployment principal. Use a dedicated deployment account. Docker daemon access is highly privileged, so prefer rootless Docker or a constrained server-side deployment mechanism. Keep the runtime env file readable only by the account that runs Compose, with each setting in single-line `NAME=value` format. For a private GHCR package, configure read-only registry access on the VPS.
3. In GitHub Actions repository variables, set the browser-facing `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and the existing browser-facing `VITE_PAYMENTS_CLIENT_TOKEN` if used. Keep service-role keys, Stripe server keys, and webhook secrets in the VPS runtime env file.
4. Create the GitHub environment `hostinger-production`, restrict deployment to `main`, and configure approval if available. Set environment variables `DEFENTRA_VPS_HOST` and `DEFENTRA_VPS_USER`, and environment secrets `DEFENTRA_VPS_SSH_KEY` and `DEFENTRA_VPS_KNOWN_HOSTS`. Use a dedicated SSH key and verify the server host fingerprint from a trusted source before saving the known-hosts line. The workflow assumes SSH listens on port 22.
5. Run **Defentra web Docker release** on `main` with deployment unchecked first. Then enable deployment on a subsequent manual run to start the container on VPS loopback port 3011. Check the new web instance, including homepage, mobile navigation, login, signup, reset, signed-in dashboard, and any web-to-worker connectivity.
6. For cutover, retain the current Nginx configuration. Route app pages, API requests, and static assets to the new container together so the HTML and hashed JS/CSS come from the same release. Preserve the TLS and ACME configuration and existing trusted proxy headers. Validate the Nginx configuration with `nginx -t` before reloading, then verify through the public domain.

## Rollback

During initial cutover, restoring the prior Nginx configuration and reloading it returns traffic to the existing service. For subsequent Docker releases, run the VPS script with the previous known-good GHCR digest. The script also attempts to restore the previously healthy container automatically if a replacement fails to start or pass its health check.

## Windows checkout

From PowerShell, verify the existing checkout and its upstream before pushing:

```powershell
git -C "C:\Users\donfr\defentra-app" remote -v
git -C "C:\Users\donfr\defentra-app" status --short --branch
git -C "C:\Users\donfr\defentra-app" fetch origin
```

The expected origin is `francisosaji/defentra.ai` on GitHub. Push feature branches to that repository and merge approved changes through a pull request. The manual Docker release workflow builds from GitHub's `main` branch, so the VPS never needs a direct connection to the Windows computer.
