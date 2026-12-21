# Set up CrossLock and check your cart

This guide covers the **CrossLock 1.3.0 candidate**, which compares supported Steam and GOG shopping carts with the opposite library. Load both libraries in the same Chrome or Vivaldi browser session.

## Browser compatibility

| Browser | CrossLock status |
| --- | --- |
| Chrome and Chromium on Windows, macOS and Linux | The same Manifest V3 package targets all three operating systems. Browser QA runs the packaged extension in Chromium on each system. |
| Vivaldi desktop | Chromium extensions can be installed from the Chrome Web Store. CrossLock storefront flows have also been checked in Vivaldi on macOS. [Vivaldi extensions](https://help.vivaldi.com/desktop/appearance-customization/extensions/) |
| Chrome on Android and iPhone | Chrome's **Add to Desktop** can send the installation to a computer. Chrome mobile does not run the extension itself. [Chrome installation guide](https://support.google.com/chrome/answer/2664769?hl=en) |
| Vivaldi on Android | Vivaldi's Android versions with extension support can install from the Chrome Web Store with **Desktop Site** enabled. CrossLock needs device testing for the popup, both storefront layouts and both carts before mobile support is listed. [Vivaldi Android extensions](https://help.vivaldi.com/android/android-tools/extensions-on-android/) |
| Safari on iPhone and iPad | A Safari Web Extension package and App Store distribution are required. The Chrome package is the current release target. [Apple Safari extensions](https://developer.apple.com/safari/extensions/) |

CrossLock runs only in a compatible browser where it is enabled. Purchases completed in the Steam or GOG mobile apps are outside the browser extension's scope.

## 1. Install CrossLock

1. Download the [1.3.0 candidate source ZIP from `main`](https://github.com/sev7enITA/crosslock/archive/refs/heads/main.zip) and extract it to a folder you plan to keep. To preview the cart feature, use that ZIP. The latest [packaged GitHub release](https://github.com/sev7enITA/crosslock/releases) is 1.1.0 and covers product and bundle pages.
2. Open `chrome://extensions` in Chrome or `vivaldi://extensions` in Vivaldi. Turn on **Developer mode** in that browser profile.
3. Choose **Load unpacked**, then select the extracted folder containing `manifest.json`.
4. Open **CrossLock** from the browser’s extensions menu. Pin it in Chrome or show its button in Vivaldi if you want it on the toolbar. [Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), [Vivaldi extension guide](https://help.vivaldi.com/desktop/appearance-customization/extensions/).
5. Read the in-product data disclosure and choose **Enable store checks** to start setup. Checks are off until you enable them.

**Updating a manual installation.** After updating the files in the loaded folder, use **Reload** on the CrossLock entry in the browser's extension manager. Then refresh any open storefront tabs and load your libraries again.

## 2. Connect Steam

1. Sign in to the Steam account you want to check. Open the [official Steam Web API Key page](https://steamcommunity.com/dev/apikey).
2. If Steam shows your user key, copy it. If Steam shows a registration form, enter the domain associated with your use, read the terms, and complete any confirmation Steam requests. Use an existing key only in accordance with Valve’s terms. [Steamworks user-key guide](https://partner.steamgames.com/doc/webapi_overview/auth#user_keys).
3. Open [Steam Account Details](https://store.steampowered.com/account/) and copy the **17-digit Steam ID** shown under your account name. If your Steam Community profile address uses `/profiles/`, the number after that path is also your SteamID64. [Steam Support](https://help.steampowered.com/en/faqs/view/2816-BE67-5B69-0FEC).
4. Open CrossLock. Paste the key into **Steam Web API Key** and the account number into **SteamID64**. Click **Sync Steam for this session** and look for the game count and **Last synced** time.
5. To avoid retyping the number, select **Remember SteamID64 on this device** before syncing. CrossLock saves it in this browser profile after a successful sync. Clear the checkbox to forget it. The API key remains required for each sync.

Enter the key only in your own CrossLock popup. Keep it out of chats, shared files, screenshots, and bug reports. If the key is exposed, manage or replace it through the official Steam page. [Steam Web API Terms of Use](https://steamcommunity.com/dev/apiterms).

## 3. Import your GOG library

1. Prepare a list of your GOG game titles. Paste one title per line into the popup or select a local TXT file with the same format.
2. Click **Import GOG library**. Confirm that the game count matches your list. A list of titles produces advisory matches. A local JSON array can add a known GOG product ID and slug to support more precise matching.
3. Update your lists after buying, refunding, or changing accounts. Load them again after 24 hours or a browser restart. If a library update fails, CrossLock can use the previous snapshot until that snapshot expires.

Example JSON file

```json
[
  { "title": "CrossCode", "id": "1252295864", "slug": "crosscode" },
  { "title": "Hollow Knight" }
]
```

## 4. Check an existing shopping cart

1. Add your games using the store’s usual controls and open its cart. Use the [Steam cart](https://store.steampowered.com/cart/) or the [GOG shopping cart](https://www.gog.com/checkout).
2. Read the **CrossLock cart check** panel above the cart items, on the store page itself. On Steam, the panel checks the GOG library. On GOG, it checks the Steam library. You can leave the extension popup closed.
3. Review any listed items before continuing to payment. **Verified product match** means that the store IDs match a CrossLock catalog entry and the opposite library includes that product. **Possible overlap** covers signals such as a matching title, a catalog link, or a potentially different edition. Check the game, edition, and included content in both stores.
4. If you remove a game or the cart changes, wait for the updated panel before continuing. Use the store’s own controls to remove items and complete purchases.

For example, if you own *CrossCode* on Steam and add it to your GOG cart, open the GOG cart and look for **Items already in your Steam library** and **CrossCode · Verified product match**. If you own it on GOG and open a Steam cart containing it, look for **Items already in your GOG library**.

### How CrossLock checks the cart

After you enable store checks, CrossLock recognizes supported carts by their page address. It reads product IDs and titles from the cart and checks again when items change. On GOG it compares the items with your saved Steam snapshot. On Steam it uses your imported GOG snapshot.

Opening or changing a cart does not sync either account. CrossLock may request public catalog details to identify a package or its bundled games. The panel shows when the Steam library was synced or the GOG list was imported. A no-match result only describes that saved snapshot. Recent purchases or omitted games can still be missing.

If a failed update leaves an older snapshot without a match, CrossLock reports an inconclusive check. If the library is missing or expired, it prompts you to load it. Use the panel link to open CrossLock and choose **Sync Steam for this session** or **Import GOG library**. After you update the library, the open cart refreshes.

### Check before adding to the cart

On a supported product, package, or bundle page, CrossLock can flag a duplicate before you add it. Review the advisory panel, then use the store’s own purchase controls when you are ready.

## Limits and preparation before buying

- **Compare the edition and the entitlement.** Games with the same title can be different releases. A bundle can combine a game you already own with new DLC or other games. Steam’s response can include previously played free games, so check the store’s license information if ownership is unclear. [Steamworks library API](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames).
- **Check the library timestamp and the status.** A stale or incomplete library can miss a recent purchase or include a refunded game. If Steam reports unavailable game details, review the account and API key first. Steam’s privacy settings control who can see your game details, and changing their visibility may expose them to others. [Steam profile privacy](https://help.steampowered.com/en/faqs/view/588C-C67D-0251-C276).
- **Treat a partial check or a missing warning as inconclusive.** CrossLock depends on the store’s page layout, cart data, available bundle contents, and its own catalog mappings. Confirm in your libraries when the panel shows incomplete coverage or the cart fails to load. Coverage is limited to the supported store pages in the browser profile where the extension is enabled.

## Data used by CrossLock

CrossLock sends your key and SteamID64 directly to Steam when you sync. It handles your GOG list on your device and keeps both libraries in extension session memory. The popup lets you clear them or turn off checks and clear the associated data. The warning is visible to you inside an extension-owned panel. Store scripts cannot read its text or match details. For the full data flow and retention rules, see the [privacy policy](../PRIVACY.md).

## Responsibility and liability

CrossLock is an independent project. Use its alerts as a shopping aid and confirm ownership, editions, and bundle contents before paying. You make the purchase decision, and the store handles the transaction and any refund.

CrossLock is provided **as is**, without warranties, under the [MIT License](../LICENSE). To the extent permitted by applicable law, the authors and copyright holders disclaim liability for losses arising from use of the extension, including duplicate purchases, missed or incorrect warnings, and interruptions. Mandatory statutory rights apply.
