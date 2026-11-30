# AGENTS.md

## Project

City Fashion website built with Next.js.

- Business: Sri Lankan wholesale ladies' wear supplier for retailers
- Main goal: help buyers browse styles fast and build their wholesale order online
- Primary launch domain: `https://cityfashion.shop`
- WhatsApp number: `+94761949852`
- Address: `131 Keyzer Street, Colombo 11`

## Current repo reality

- `cityfashion.shop` is the primary public domain
- Redirect and canonical behavior for the primary domain already exists and should be preserved
- Analytics, sitemap, robots, OG image, and Twitter image routes are already part of the app shell
- Website cart, two-field checkout, order confirmation, owner email, and private admin dashboard now exist
- The first Google Sheets ops hub is live and should be treated as the working campaign database
- There is an active starter batch of `29` imported product folders
- Most new product category assignments are provisional and should not be treated as business-final
- Source product images live outside the repo in `C:\Users\sharu\Projects\family-biz\products`
- Repo-local operating memory lives in `.memory/`
- Local-only sensitive notes belong in `.memory-private/` and must never be committed

## First stop on resume

When resuming this project, read these first:

- `.memory/PROJECT.md`
- `.memory/STATE.md`
- `.memory/TODO.md`

## Product And UX Rules

- Keep the site mobile-first
- Keep the site image-heavy and product-led
- Use very simple English in UI copy
- Avoid luxury-brand language, startup wording, and long company-story sections
- Keep WhatsApp support visible and obvious across the site
- Main user flow:
  1. Browse category or new arrivals
  2. Open product
  3. Add a style to the order; quantity starts at 6 and changes one piece at a time
  4. Review and edit the cart while browsing
  5. Place the order with name and WhatsApp number
  6. Staff call to confirm delivery and payment
- Show starting price, MOQ, fabric, and size range
- Do not show stock status

## Categories

Use only these category slugs unless the business asks to expand them:

- `frocks`
- `embroidered-tops`
- `top-and-pant-sets`
- `side-open-tops`
- `lungi-sets`
- `leggings`
- `plaza-pants`
- `printed-tops`

## Product Source Folders

Raw product photos live outside the repo here:

`C:\Users\sharu\Projects\family-biz\products`

Expected structure:

```text
C:\Users\sharu\Projects\family-biz\products
  4080
    ref_model.jpeg
    IMG_7397 (1).png
    IMG_7398 (1).png
  4081
    front.jpg
    back.jpg
    red.jpg
```

Rules:

- Put each product in its own folder
- Prefer folder name = product code
- Keep only website-ready images in that folder when possible
- If extra images must stay, exclude them in overrides
- Prefer one clear cover image and set it first with `imageOrder`
- Treat the current 29-product batch as a review pass, not final product truth

## Product Metadata

Product metadata is maintained in:

`data/product-overrides.json`

Each top-level key should match the product folder name.

Supported fields:

- `title`
- `slug`
- `category`
- `startingPrice`
- `moq`
- `fabric`
- `sizeRange`
- `description`
- `colors`
- `odooProductId`
- `odooDesignKey`
- `odooSyncMode`
- `publicationStatus`
- `newArrivalApproval`
- `retailerDealApproval`
- `priceSource`
- `imageOrder`
- `sourceSubfolders`
- `excludeImages`
- `notes`

Use these docs when working with product data:

- `PRODUCT_IMPORT_GUIDE.md` for the repeatable workflow
- `PRODUCT_REVIEW_NOTES.md` for the current batch cleanup checklist
- `.memory/TODO.md` for the live operating task list

## Import Workflow

Importer script:

`scripts/import-products.mjs`

What it does:

- reads product folders from `../products`
- copies images into `public/products`
- generates `data/generated/products.generated.json`
- validates category slugs
- warns on missing folders, empty image sets, or bad overrides

Run this after product changes:

```bash
npm run sync-odoo-catalog
npm run import-products
```

Review `data/odoo/odoo-catalog.review.json` before changing mappings or approvals. The snapshot and review JSON are local-only and ignored by Git. A normal import or build must not contact Odoo, expose internal stock evidence, or publish candidate flags without an explicit override approval.

Then verify:

```bash
npm run check
npm run build
```

For local preview:

```bash
npm run dev
```

## Files That Matter Most

- `src/app/layout.tsx` for site shell, metadata, analytics, and footer
- `src/app/page.tsx` for homepage
- `src/app/category/[slug]/page.tsx` for category pages
- `src/app/products/[slug]/page.tsx` for product pages
- `src/app/order/page.tsx` and `src/components/order-page.tsx` for checkout
- `src/components/order-cart-provider.tsx` and `src/lib/order-cart.ts` for the browser cart
- `src/app/api/orders/route.ts` and `src/lib/order-service.ts` for secure order submission
- `src/app/admin/orders/**`, `src/app/api/admin/**`, and `src/lib/order-admin.ts` for the owner dashboard
- `src/lib/d1-order-repository.ts` for atomic order creation, numbering and rate limits on D1
- `src/lib/cloudflare-access.ts` and `src/lib/admin-auth.ts` for the owner sign-in check (Cloudflare Access)
- `src/lib/order-email.ts` for the owner's new-order email (Cloudflare `send_email` binding, Email Routing)
- `next.config.ts` for host redirects (www and old domains to `cityfashion.shop`)
- `src/lib/catalog.ts` and `src/lib/site.ts` for catalog and site constants
- `migrations/**` for the D1 order tables
- `wrangler.jsonc` and `open-next.config.ts` for the Cloudflare Worker
- `tests/e2e/**` and `scripts/e2e/**` for the end-to-end order tests
- `data/product-overrides.json` for business-managed product metadata
- `scripts/import-products.mjs` for import rules

## Deployment Notes

This project runs on a Cloudflare Worker (`cityfashion-website`) built with `@opennextjs/cloudflare`.

**Merging or pushing to `main` does not put the site live.** To go live, run `npm run deploy` from an up-to-date checkout of `main` on this PC (needs `npx wrangler login`).

Cloudflare Workers Builds was meant to deploy on every push to `main`, but it does not: no Cloudflare deployment followed the merges of #29 and #30 (checked 30 Nov 2026), and both changes went live only through `npm run deploy`. It is not known whether Workers Builds is switched off or failing. If it is fixed, update this note.

To check what is live:

- `npx wrangler deployments list --name cityfashion-website` shows the newest deployment and its time
- then open the changed page on `cityfashion.shop`

The Vercel check on pull requests is left over from the old hosting. Vercel does not serve `cityfashion.shop`, so a green Vercel check does not mean a change is live.

Important:

- Cloudflare can only deploy files inside the repo
- Always run `npm run import-products` before pushing
- Commit generated assets in `public/products`
- Commit generated data in `data/generated/products.generated.json`
- Worker vars live in `wrangler.jsonc`; the one secret (`ORDER_RATE_LIMIT_SALT`) only via `npx wrangler secret put`; order email uses the `ORDER_EMAIL` send_email binding (no key)
- Schema changes: add a new file in `migrations/`, then `npm run db:migrate:remote`
- Before pushing order or admin changes, run `npm test` and `npm run test:e2e` (the E2E run builds the Worker and uses only fake local values)
- GitHub: push as `sharu28` (`gh auth switch --hostname github.com --user sharu28`); `ceylonmobility` cannot see this repo

Typical publish flow:

```bash
git add .
git commit -m "Update City Fashion catalog"
git push origin main
npm run deploy
```

Deploy from the same commit that is on `main`, so the live site and the repo match.

## Memory and experiment notes

- `.memory/*` is the public-safe source of truth for ongoing project memory
- `.memory-private/*` is local-only and ignored by git
- Future Paperclip-style orchestration should consume repo memory from a separate sibling workspace
- Future `program.md`-style runs should be treated as experiments and summarized back into `.memory/EXPERIMENTS.md`
- The live ops hub sits outside the repo in Google Sheets and should be updated through the service-account path, not manual repo files

## Editing Guidance For Future Agents

- Preserve user files
- Prefer practical maintainable code over overengineering
- Keep copy short and clear
- Do not add stock-status UI
- Do not turn the site into a copy-heavy brand site
- If expanding data fields, keep the importer and generated data in sync
- If changing product rendering, keep Add to order and the cart obvious on mobile
- Do not assume provisional categories are correct without business review
