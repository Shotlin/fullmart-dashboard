# Fullmart dashboard

Local tenant admin prototype. Use Node 24 and npm. From this directory run `npm ci`, then `npm run dev -- -p 3140`. Open http://127.0.0.1:3140.

The first API request creates data/admin.sqlite with fictional data. Changes survive reloads and restarts. Use sample details only. Each module has a separate versioned JSON record. The API rejects stale writes, so refresh after editing in another tab. Current partner counts are independent of the order date range. Order value excludes cancellations and includes open orders. Commission changes do not rewrite existing orders.

The map uses OpenStreetMap tiles and needs internet access. Coordinates work independently of tile loading. The public demo account is for fictional information only. Production identity, integrations and licence enforcement remain separate work. See [the admin plan](../docs/ADMIN.md).

Run `npm test` for store checks, `npm run build` for the production compilation, and `node tests/browser.mjs` with the dev server on port 3140 and Chrome installed. The browser test reads the local overview and routes edits to an in-memory database.

## Run Partner and Admin together

Use Node 24, Flutter 3.41.9 and Chrome. With dependencies installed, build the Partner web assets before starting Next.js. The generated public/partner folder is ignored.

```sh
cd ../fullmart-partner-app
flutter pub get
flutter build web --no-web-resources-cdn --base-href /partner/ --output ../fullmart-dashboard/public/partner
cd ../fullmart-dashboard
npm run dev -- -p 3140
```

Open [Partner](http://127.0.0.1:3140/partner/index.html) and [Applications](http://127.0.0.1:3140/#/all/applications). Use fictional details and two sample JPG or PNG images under 2 MB each. After submitting, open the row in Admin. Confirm both reviews and approve with a rate, or reject with a reason. In Partner, refresh status or reopen Check application status and select the business type. The browser remembers the latest application receipt per business type on that device. Use separate browser profiles for different applicants. Clearing local preferences removes the receipt.

The dashboard checks for changes on focus and every ten seconds while visible with no editor open. Images are re-encoded and stored as local SQLite blobs, excluded from dashboard snapshots. Anyone with access to the local dashboard can review them. No real documents, phone verification, production credentials or external access. Driver onboarding uses a separate app and is outside this connection.

After building Flutter and running `npm run build`, run `node tests/partner.mjs` for an isolated end-to-end test on port 3142. Native mobile connectivity has not been verified.

## CRM checks

After the production build, run `node tests/crm-browser.mjs` using Chrome. It launches a disposable in-memory server on 3145, verifies record navigation, creates a multi-line return, uploads an example photo, checks staff note separation and two-way vendor chat, then exercises investigation through refund recording. Use `node tests/responsive.mjs` against the dev server on 3140 for mobile checks. See [the CRM guide](../docs/ADMIN.md#customer-service-and-return-investigations) for demo limitations.

## Fullmart customer simulation

From this directory, run `FLUTTER=/Users/sayan/fvm/versions/3.50.1/flutter/bin/flutter sh scripts/customer.sh` when the customer app changes. The script uses the existing Fullmart app package cache and writes the web build to public/customer. Include that directory in the dashboard Git commit so the GitHub-connected Vercel build serves the customer app and Theme Builder preview. The Vercel build checks for the customer bundle before compiling Next. Use the Flutter executable for your machine if the path differs. Rebuild after Dart changes. The build uses the Fullmart entry point in lib/fullmart/main.dart. Open /customer/index.html?module=grocery to test the independent app. The actual Flutter home screens read published content from the same origin on web or 127.0.0.1:3140 on the local simulator. If the local API is unavailable on startup, the original module content remains usable. The admin API only accepts loopback requests.

Open /#/all/theme, /#/all/ads and /#/all/delivery. The standalone preview uses /storefront?module=grocery. Run npm test and npm run build, then node tests/studio-browser.mjs with Chrome installed and port 3145 free. The browser test uses an isolated in-memory database.

Run `node tests/theme-touch.mjs` and `node tests/home-check.mjs` against the local dev server on 3140 for a touch drag check and screenshots of all six modules.


## Admin sign-in and preview hosting

Select Demo login to fill and submit the public demo credentials automatically. Manual sign-in accepts the same account. Both the sidebar and the top-right account menu offer Log out. Local sessions expire in eight hours and store only a token digest in SQLite. Run `node tests/login.mjs` against port 3140 to check sign-in and revocation.

The preview package includes the prebuilt customer and partner web apps. The GitHub deployment uses the checked-in customer build under public/customer. The partner build is still generated separately for the optional archive. Use `python3 scripts/package-preview.py` to create a source archive with the current web assets and without local records. Extract the package before using it as the root of the dashboard repository. The owner pushes main before any deployment. Only deploy the owner-pushed origin/main revision.

Use the Next.js preset, Node 24, npm ci and npm run build. Enable Vercel's system environment variables. For the dashboard at fullmartdashboard.agnixstudio.com, set a randomly generated FULLMART_PREVIEW_SECRET of at least 32 characters in the Production environment. Set FULLMART_DEMO_HOST to fullmartdashboard.agnixstudio.com if Vercel reports a different primary production domain. For Preview deployments, set a separate FULLMART_PREVIEW_SECRET in the Preview environment and use the generated deployment or branch URL. Demo credentials are public. Keep the deployment limited to fictional data and sample documents.

On Vercel the signed session cookie is cleared on logout. A copied signed token can remain valid until expiry. SQLite is temporary per instance under /tmp and changes can disappear or differ between instances. Use persistent shared storage and revocable sessions before a production rollout.
