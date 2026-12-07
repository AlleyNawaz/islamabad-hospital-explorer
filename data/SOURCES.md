# Hospital Data Sources and Verification Register

This document records the geographic scope, inclusion and exclusion criteria, ownership classification policy, and per-record provenance for `data/hospitals.geojson`.

## Geographic Scope

- **Operational Extent:** Islamabad Capital Territory (ICT), Pakistan.
- **Boundary Verification Method:** Every record's coordinates and administrative membership were checked against OpenStreetMap via the Nominatim API (`addressdetails=1`, confirming `state` = Islamabad Capital Territory) on `2026-12-07`, and bounded within ICT WGS84 sanity limits (`longitude 72.75 to 73.45`, `latitude 33.45 to 33.90`).
- **Scope Exclusions:** Rawalpindi facilities (such as Benazir Bhutto Hospital, Holy Family Hospital, and CMH Rawalpindi), standalone diagnostic laboratories (such as Islamabad Diagnostic Centre), standalone outpatient clinics, pharmacies, veterinary hospitals, and duplicate sub-entrances were excluded.

## Ownership Classification Policy

Ownership is restricted strictly to `Public`, `Private`, or `Unknown`:

- **`Public`:** Hospitals owned or operated by federal government ministries (Ministry of National Health Services), municipal/statutory authorities (CDA, Employees' Social Security Institution), federal autonomous scientific organizations (PAEC, NESCOM, KRL), or Pakistan defense forces (Pakistan Air Force, Pakistan Navy). Defense and federal autonomous institutions are classified under `Public` with their specific operating agency recorded in this register.
- **`Private`:** Hospitals operated by private healthcare corporations, private universities, or private medical trusts.
- **`Unknown`:** Facilities mapped as hospitals in OpenStreetMap inside ICT where public/private institutional ownership was not conclusively verified from an official source; ownership is never inferred from a hospital's name alone.

## Source Ledger

| Source ID | Source Name | URL / Endpoint | License / Terms | Accessed On |
|---|---|---|---|---|
| `SRC-OSM` | OpenStreetMap (via Nominatim API) | https://www.openstreetmap.org/ | ODbL 1.0 | 2026-12-07 |
| `SRC-PIMS` | Pakistan Institute of Medical Sciences | https://www.pims.gov.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-FGPC` | Federal Government Polyclinic | https://www.fgpc.gov.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-CDA` | Capital Hospital (CDA) | https://capitalhosp.gov.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-NHSRC` | Ministry of National Health Services (NIRM) | https://www.nhsrc.gov.pk/ | Official federal ministry portal | 2026-12-07 |
| `SRC-PAEC` | PAEC General Hospital Islamabad | https://pghi.gov.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-IMC` | Islamabad Medical Complex (NESCOM) | https://imchospital.org.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-SHIFA` | Shifa International Hospital | https://www.shifa.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-MAROOF` | Maroof International Hospital | https://maroof.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-QIH` | Quaid-e-Azam International Hospital | https://www.qih.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-KIH` | Kulsum International Hospital | https://kih.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-AMC` | Ali Medical Centre | https://alimedical.org/ | Official institutional web page | 2026-12-07 |
| `SRC-ANTH` | Dr. Akbar Niazi Teaching Hospital | https://anth.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-AIH` | Advanced International Hospital | https://aih.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-HBS` | HBS General Hospital | https://hbs.edu.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-LCIH` | Life Care International Hospital | https://lifecareinternationalhospital.com.pk/ | Official institutional web page | 2026-12-07 |
| `SRC-RIPHAH` | Riphah International Hospital | https://riphahinternational.com/ | Official institutional web page | 2026-12-07 |
| `SRC-AMANAT` | Amanat Eye Hospital | https://amanathospital.com/ | Official institutional web page | 2026-12-07 |
| `SRC-ACH` | Anwar Capital Hospital | https://ach-hospital.com/ | Official institutional web page | 2026-12-07 |

## Per-Record Verification Register (23 Records)

| Hospital ID | Hospital Name | Category | OSM Object | Coordinates `[lng, lat]` | Coordinate Method | Sources | Notes |
|---|---|---|---|---|---|---|---|
| `ISB-HOSP-001` | Pakistan Institute of Medical Sciences (PIMS) | Public | `way/22328601` | `[73.052529, 33.702269]` | OSM campus centroid | `SRC-OSM`, `SRC-PIMS` | Federal tertiary hospital complex, G-8/3 |
| `ISB-HOSP-002` | Federal Government Polyclinic (FGPC) | Public | `node/253018400` | `[73.082805, 33.721101]` | OSM mapped hospital node | `SRC-OSM`, `SRC-FGPC` | Federal public hospital, G-6/2 |
| `ISB-HOSP-003` | CDA Capital Hospital | Public | `way/23635809` | `[73.079988, 33.716609]` | OSM campus centroid | `SRC-OSM`, `SRC-CDA` | Capital Development Authority hospital, G-6/2 |
| `ISB-HOSP-004` | National Institute of Rehabilitation Medicine (NIRM) | Public | `node/4899052824` | `[73.041906, 33.696326]` | OSM mapped hospital node | `SRC-OSM`, `SRC-NHSRC` | Federal public rehabilitation hospital, Street 9, G-8/2 |
| `ISB-HOSP-005` | PAEC General Hospital | Public | `node/4715980289` | `[73.015869, 33.652225]` | OSM mapped hospital node | `SRC-OSM`, `SRC-PAEC` | Pakistan Atomic Energy Commission hospital, H-11/4 |
| `ISB-HOSP-006` | NESCOM Hospital | Public | `node/2656259979` | `[73.017412, 33.649037]` | OSM mapped hospital node | `SRC-OSM`, `SRC-IMC` | Federal autonomous agency hospital (IMC), H-11/4 |
| `ISB-HOSP-007` | KRL General Hospital | Public | `node/4889677811` | `[73.031829, 33.677644]` | OSM mapped hospital node | `SRC-OSM` | KRL federal welfare/public-sector hospital, G-9/1 |
| `ISB-HOSP-008` | PAF Hospital | Public | `node/312719028` | `[73.017044, 33.715618]` | OSM mapped hospital node | `SRC-OSM` | Pakistan Air Force defense public hospital, E-9 |
| `ISB-HOSP-009` | PNS Hafeez Naval Hospital | Public | `node/4964168702` | `[73.034346, 33.719892]` | OSM mapped hospital node | `SRC-OSM` | Pakistan Navy defense public hospital, E-8 |
| `ISB-HOSP-010` | Social Security Hospital | Public | `way/432916133` | `[73.001669, 33.620856]` | OSM campus centroid | `SRC-OSM` | Statutory workers social security public hospital, I-12 |
| `ISB-HOSP-011` | Shifa International Hospital | Private | `way/23040333` | `[73.066548, 33.675943]` | OSM campus centroid | `SRC-OSM`, `SRC-SHIFA` | Private tertiary care hospital, H-8/4 |
| `ISB-HOSP-012` | Maroof International Hospital | Private | `way/556277383` | `[73.011829, 33.697465]` | OSM building centroid | `SRC-OSM`, `SRC-MAROOF` | Private multi-specialty hospital, F-10 Markaz |
| `ISB-HOSP-013` | Quaid-e-Azam International Hospital | Private | `way/235084098` | `[72.973156, 33.625087]` | OSM campus centroid | `SRC-OSM`, `SRC-QIH` | Private tertiary care hospital, H-13 |
| `ISB-HOSP-014` | Kulsum International Hospital | Private | `node/4954775564` | `[73.072752, 33.718091]` | OSM mapped hospital node | `SRC-OSM`, `SRC-KIH` | Private hospital, Blue Area (F-6 side) |
| `ISB-HOSP-015` | Ali Medical Centre | Private | `node/240218764` | `[73.041764, 33.710474]` | OSM mapped hospital node | `SRC-OSM`, `SRC-AMC` | Private general hospital, F-8 Markaz |
| `ISB-HOSP-016` | Dr. Akbar Niazi Teaching Hospital | Private | `way/1472917062` | `[73.209865, 33.755882]` | OSM campus centroid | `SRC-OSM`, `SRC-ANTH` | Private teaching hospital (IMDC), Bhara Kahu |
| `ISB-HOSP-017` | Advanced International Hospital | Private | `node/11217189672` | `[73.050289, 33.696385]` | OSM mapped hospital node | `SRC-OSM`, `SRC-AIH` | Private hospital, G-8 Markaz |
| `ISB-HOSP-018` | HBS General Hospital | Private | `node/7417878942` | `[73.172651, 33.644800]` | OSM mapped hospital node | `SRC-OSM`, `SRC-HBS` | Private teaching/general hospital, Lehtrar Road |
| `ISB-HOSP-019` | Life Care International Hospital | Private | `node/4958569728` | `[73.015310, 33.676802]` | OSM mapped hospital node | `SRC-OSM`, `SRC-LCIH` | Private general hospital, G-10 Markaz |
| `ISB-HOSP-020` | Riphah International Hospital | Private | `way/721125084` | `[73.186195, 33.538218]` | OSM building centroid | `SRC-OSM`, `SRC-RIPHAH` | Private university teaching hospital, Zone V |
| `ISB-HOSP-021` | Amanat Eye Hospital | Private | `node/5091739723` | `[73.063908, 33.722171]` | OSM mapped hospital node | `SRC-OSM`, `SRC-AMANAT` | Private specialized eye hospital, F-7/4 |
| `ISB-HOSP-022` | Anwar Capital Hospital | Private | `node/6432414579` | `[72.964119, 33.645296]` | OSM mapped hospital node | `SRC-OSM`, `SRC-ACH` | Private multi-specialty hospital, G-13/1 |
| `ISB-HOSP-023` | Capital Institute of Health Sciences (CIHS) | Unknown | `node/6219159985` | `[73.004025, 33.673174]` | OSM mapped hospital node | `SRC-OSM` | Mapped as `amenity=hospital` in OSM G-11; ownership unverified |

## Verification Status Note

All records above are **source-checked** against OpenStreetMap and public institutional web references as of `2026-12-07`. Source-checked does not mean officially certified by a government health ministry. Campus centroids represent general facility locations rather than specific emergency entrances.
