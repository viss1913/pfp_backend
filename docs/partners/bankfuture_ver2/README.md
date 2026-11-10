# BankFuture Ver2

International broker tenant on PFP Immers. **Base currency: USD.** Report: **Finam Report v2**. Frontend folder: `Desktop/BankFuture_ver2` (copy of Front PFP ver 3 — client + agent cabinets).

**Isolation:** tenant `projectId=11` only. Does not modify Rostech (`projectId=22`), Finam prod, or other white-labels. Constructor/Telegram skip is env-gated (`DISABLE_CONSTRUCTOR_BOTS`) and off by default in code.

## Tenant (Immers)

| Field | Value |
|------|--------|
| `id` | **11** |
| `name` | BankFuture Ver2 |
| `slug` | `bankfuture-ver2` |
| `public_key` | `pk_21255e0c1b57b175cd570113` |
| `settings.baseCurrency` | `USD` |
| `system_settings.report_finam` | `2` |

API: `https://pfp-api.bank-future.com/api`  
Header: `X-Project-Key: pk_21255e0c1b57b175cd570113`

## USD product types (no tickers)

**Bonds:** US Treasuries, US Investment Grade Corporates, US High Yield Corporates, USD Cash / Money Market  

**Equities by sector:** Energy, AI & Semiconductors, Technology, Healthcare, Financials, Consumer, Industrials  

## Model portfolios

Classes: `INVESTMENT`, `PASSIVE_INCOME`, `FIN_RESERVE`, `OTHER`, `PENSION`  
Risk levels: `CONSERVATIVE` → `AGGRESSIVE`  

Code: `src/catalogs/bankFutureVer2UsdCatalog.js`  
Create + seed: `scripts/create_bankfuture_ver2_project.js`

## Env on Immers

- `FINAM_REPORT_PROJECT_IDS` includes `11`
- `FINAM_REPORT_VERSION_PROJECT_IDS` includes `11`
- `PROJECT_CATALOG_ONLY_PROJECT_IDS` includes `11` (no RUB system catalog fallback)

## Frontend

```powershell
cd "$env:USERPROFILE\Desktop\BankFuture_ver2"
npm install
# .env:
# VITE_API_BASE_URL=https://pfp-api.bank-future.com/api
# VITE_PROJECT_KEY=pk_21255e0c1b57b175cd570113
npm run dev
```
