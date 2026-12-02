# Prototype Datasets (Quarantined)

## Provenance and Status
- **Files:** `sales_data.csv`, `purchase_data.csv`, `pharmacy_sales.csv`, `pharmacy_purchases.csv`
- **Repository Provenance:** Added in initial repository commit `9fd783d` (*"Initialize VIALA with Firebase Auth, Firestore database, compact marquee, and redesigned pages"*).
- **Relocation:** Moved out of `public/datasets/` into `fixtures/datasets/` under Package 1F (`1F-R04`) so Next.js cannot serve them over public HTTP endpoints.

## Unresolved Data-Origin Uncertainties
- The original source of these CSV records has **not** been independently verified.
- **Do not classify these files as synthetic** without supporting provenance evidence.
- **Do not serve these files** through `public/`, Next.js API routes, or client bundles.
- **Do not include these CSV files** in external review archives until their provenance and confidentiality are established.
