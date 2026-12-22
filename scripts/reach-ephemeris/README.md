# Stage 4G local ephemeris build

A clean checkout builds the ordinary Reach package with `npm ci`, then
`REACH_PACKAGE=1` and `npm run build`. Leave all `VITE_REACH_*` pilot flags
and `REACH_KERNEL_INPUT` unset. The standard output is `dist`. A build with
the long ephemeris requires an isolated output directory. `REACH_PACKAGE=1` refuses
it, except for the public pack below. The standard runtime follows the V17 route and journey key.

To reproduce the isolated provider, use Python 3.12 or later, NumPy,
`jplephem==2.23` and `spiceypy==8.0.1` in a local environment. Use separate
input and output directories outside the checkout. Download the seven NAIF
SPKs from [source-lock.json](source-lock.json). Supply the eight exact
Horizons response files named `<body>-horizons.json` from the local evidence
archive or their matching SPKs. To decode the archived responses, run the
acquisition helper below. To acquire missing responses, pass `--contact` with an email or project contact URL for the required Horizons User-Agent. The helper makes one request at a time and checks the response version. A fresh query can select a newer orbit revision. The packer
rejects any input whose checksum differs from the lock. A checksum mismatch
requires review of the changed source, coverage and numerical receipts.

```powershell
python scripts/reach-ephemeris/acquire-horizons-spk.py C:/ReachLocal/sources
python scripts/reach-ephemeris/pack-kernel-coefficients.py C:/ReachLocal/sources C:/ReachLocal/kernel scripts/reach-ephemeris/source-lock.json
Get-FileHash C:/ReachLocal/kernel/positions.bin
$env:VITE_REACH_ASTRONOMICAL_PILOT = '1'
$env:VITE_REACH_LONG_EPHEMERIS = '1'
$env:REACH_KERNEL_INPUT = 'C:/ReachLocal/kernel'
npm run build -- --outDir C:/ReachLocal/stage4g-bundle
Remove-Item Env:VITE_REACH_ASTRONOMICAL_PILOT, Env:VITE_REACH_LONG_EPHEMERIS, Env:REACH_KERNEL_INPUT
```

Stage 4G's accepted pack is 83,733,696 bytes, SHA-256
`8e5f9dbc6cc90dce77348161cc5f6c79d0ef4d08164b74e486c76124af5f5c2a`.
The local repeat was byte-identical. Numerical repeatability across
different NumPy and platform builds is unverified. The archive is required
if a new Horizons query no longer returns the pinned SPK. For playback use
the isolated development host and profile, with its astronomical origin
and pilot parameter. The browser has no runtime Python or network dependency.

## Public pack

`prepare-public-pack.mjs <kernel folder> <new folder>` writes the pack for the public package: the same coefficients, with
The Reach named as producer in every track label and in `PROVENANCE.txt`, as the
[NAIF rules](https://naif.jpl.nasa.gov/naif/rules.html) ask of a modified kernel. `public-pack.json` records its hashes.
A release build accepts that pack and no other, with `REACH_PACKAGE=1`, `REACH_PUBLIC_EPHEMERIS=1`,
`VITE_REACH_LOCAL_171=1` and `REACH_KERNEL_INPUT`. NAIF cleared this use in writing on December 22, 2026, with no
restrictions or additional conditions, so its `clearance` field is `cleared`. Keep `PROVENANCE.txt` and the credits with it.

Keep raw SPKs, downloaded responses, generated index and coefficients,
and the isolated web output outside source and public assets. See
[NOTICE.md](../../NOTICE.md) for attribution. Only the public pack above is
cleared for redistribution, in the form that `public-pack.json` records.
