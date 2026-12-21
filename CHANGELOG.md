# Changelog

## 1.3.0 (2026-12-21)

- Added duplicate-purchase alerts to supported Steam and GOG carts, including signed-in GOG checkout pages. Alerts appear above the cart items in an isolated CrossLock panel.
- Added library timestamps and an update link when a cart check is inconclusive. The open cart rechecks its items after a successful Steam sync or GOG import.
- Changed GOG setup to a local title list or TXT/JSON import. JSON can include product IDs and slugs. Steam uses the user's Web API key and SteamID64 for each sync.
- Added the option to remember SteamID64 on the device. CrossLock keeps the API key transient and expires the library snapshots after 24 hours or the end of the browser session.
- Expanded browser checks to cover both carts, bundles, private alerts, consent, expiry, and credential handling.

### Verified on signed-in stores

On Vivaldi for macOS, importing a real GOG library sample flagged *Prey* (2017) as a verified product match in the already-open Steam cart. Syncing Steam flagged *Alien: Isolation* as a possible overlap in the already-open GOG cart. The catalog matches the work and leaves the edition unverified. Neither check required a cart reload.

## 1.1.0 (2026-12-20)

- Added verified Steam and GOG product ID pairs, advisory catalog links, and checks for available bundle contents.

## 1.0.1 (2026-12-20)

- Fixed the four priority findings in the [original assessment](ASSESSMENT.md).
