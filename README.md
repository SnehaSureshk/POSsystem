# POSDEMO — Frontend-only POS demo

Standalone Angular frontend for **client testing**. Uses **in-memory / localStorage dummy data** — no backend required. The full-stack project under `SourceCode/` is **not modified**.

## Demo login

| Field    | Value           |
|----------|-----------------|
| Email    | `admin@demo.com` |
| Password | `Admin@123`      |

Any non-empty email/password also signs in as the demo admin (for quick testing).

## Run locally

```bash
cd POSDEMO
npm install
npm start
```

Open `http://localhost:4200/`

## Build for hosting

```bash
npm run build:demo
```

Output folder (Angular 20):

```text
dist/pos/browser/
```

### GitHub Pages

1. Create a new GitHub repository and push **only** the `POSDEMO` folder contents (or this whole folder as the repo root).
2. For a project site (`https://USERNAME.github.io/REPO_NAME/`):

   ```bash
   npx ng build --configuration production --base-href /REPO_NAME/
   ```

3. Copy `dist/pos/browser/index.html` to `dist/pos/browser/404.html` (SPA deep-link fix).
4. Deploy the `dist/pos/browser` folder to the `gh-pages` branch (or use GitHub Actions / `peaceiris/actions-gh-pages`).

### Netlify / Vercel

- Build command: `npm run build:demo`
- Publish directory: `dist/pos/browser`
- Add SPA redirect: all routes → `index.html`

Example `public/_redirects` (Netlify):

```text
/*    /index.html   200
```

## What works offline

- Login, dashboard, POS sales, products, customers, suppliers
- Sales/purchase orders, inventory, categories, brands, tax, units
- Most screens load with seed or empty data; create/edit/delete persist in **browser localStorage**
- Refresh keeps your demo data until you clear site data

## Reset demo data

In the browser console:

```js
localStorage.removeItem('posdemo_mock_db_v1');
location.reload();
```
