# Deploy Defentra on Hostinger Node + Cloudflare

Public site: **https://defentra.ai**

**Chosen compute:** Hostinger **Node.js** hosting (replace the old files). Not `public_html` PHP, not Supabase as the website.  
**Supabase** = Auth + Postgres only (`vwbycoedyvmmzczcktcc`).  
**Cloudflare** = DNS + proxy in front of Hostinger.  
**Stripe** live keys stay on the Node process.

Yes — **proxy through Cloudflare**. That is wise (DDoS, cache, Universal SSL). Do **not** use Flexible SSL (that caused/keeps **526**). Use **Full (strict)** after Hostinger has its own certificate on the origin.

```bash
npm install
npm run build:node
npm start
```

`npm start` runs `node .output/server/index.mjs` (PORT from Hostinger, usually 3000).

## A. Hostinger Node.js app (hPanel)

1. hPanel → **Websites** → **Node.js** (or Advanced → Node.js).
2. Node **20** (or 22). Application root = the project folder (not `public_html` alone).
3. Start command: `npm start`  
   Or application file: `.output/server/index.mjs`
4. **Upload the new Defentra files** over the old ones (File Manager, FTP, or Git). Do not leave the old Lovable build in place.
5. Keep secrets in `/home/defentra/.config/defentra/env` (`chmod 600`), **outside** `htdocs`. systemd `EnvironmentFile` points there. Never put `.env` in the web root. Hostinger → Node.js → **Environment variables** must include at least:

   - `NODE_ENV=production`
   - `PORT` (Hostinger sets this — do not fight it; the app already reads `process.env.PORT`)
   - `SITE_URL=https://defentra.ai`
   - `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`
   - `VITE_PAYMENTS_CLIENT_TOKEN`, `STRIPE_LIVE_API_KEY`, `STRIPE_WEBHOOK_ENV=live`, `STRIPE_DIRECT=1`
   - `PAYMENTS_LIVE_WEBHOOK_SECRET`

6. In the Node.js terminal / SSH:

   ```bash
   npm install
   npm run build:node
   ```

   Then **Restart** the Node app. `VITE_*` are baked in at build time — rebuild after any Vite env change.

7. In Hostinger, **add domain** `defentra.ai` (and `www`) to this Node app and enable **SSL** (Let’s Encrypt) on Hostinger’s side. That origin cert is what Cloudflare Full (strict) needs.

## B. Cloudflare proxy (after Hostinger SSL is green)

1. Cloudflare → DNS  
   - `A` `@` → Hostinger origin IPv4, **proxied** (orange cloud)  
   - `A` `www` → same  
   - Or `CNAME` `@` / `www` → the Hostinger hostname if they gave you one  
2. SSL/TLS → **Full (strict)** (not Flexible, not Full).  
3. SSL/TLS → Edge Certificates → Universal SSL on.  
4. If you still see **526**: Hostinger SSL is missing or expired; fix origin cert first, or briefly grey-cloud until Hostinger SSL is issued, then orange-cloud again.

Grey-cloud only while Hostinger is issuing the certificate. Then turn the proxy back on.

## C. Supabase

SQL Editor → paste and run `supabase/bootstrap-all.sql` (creates credits, scans, 100 signup credits, Stripe pack keys, grant for `rockpayofficial@gmail.com`).

Authentication → URL configuration:

- Site URL: `https://defentra.ai`
- Redirect URLs: `https://defentra.ai/**`, `http://localhost:8080/**`

## D. Stripe webhook (already created)

```
https://defentra.ai/api/public/payments/webhook?env=live
```

Signing secret is `PAYMENTS_LIVE_WEBHOOK_SECRET` in `.env`. It will deliver once `https://defentra.ai` stops returning 526.

## E. VPS / SSH (optional)

If this account is a VPS rather than hPanel Node.js, use nginx + certbot + PM2:

```bash
sudo cp deploy/hostinger/nginx.conf /etc/nginx/sites-available/defentra.ai
sudo ln -sf /etc/nginx/sites-available/defentra.ai /etc/nginx/sites-enabled/defentra.ai
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d defentra.ai -d www.defentra.ai
cp deploy/hostinger/ecosystem.config.cjs ./ecosystem.config.cjs
pm2 start ecosystem.config.cjs && pm2 save
```

## Check

```bash
curl -sS https://defentra.ai/api/public/health
```

Expect `"ok": true`.
