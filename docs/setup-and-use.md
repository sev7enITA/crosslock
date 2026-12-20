# Set up CrossLock and check your cart

This guide covers the **CrossLock 1.3.0 candidate**, which compares supported Steam and GOG shopping carts with the opposite library. Load both libraries in the same Chrome or Vivaldi browser session.

## 1. Install CrossLock

1. Extract the supplied **1.3.0 candidate ZIP** to a folder you plan to keep. The latest [packaged GitHub release](https://github.com/sev7enITA/crosslock/releases) is 1.1.0 and covers product and bundle pages.
2. Open `chrome://extensions` in Chrome or `vivaldi://extensions` in Vivaldi. Turn on **Developer mode**.
3. Choose **Load unpacked**, then select the extracted folder containing `manifest.json`.
4. Open **CrossLock** from the browser’s extensions menu. Pin it in Chrome or show its button in Vivaldi if you want it on the toolbar. [Chrome installation guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked), [Vivaldi extension guide](https://help.vivaldi.com/desktop/appearance-customization/extensions/).
5. Read the in-product data disclosure and choose **Enable store checks** to start setup. Checks are off until you enable them.

## 2. Connect Steam

1. Sign in to the Steam account you want to check. Open the [official Steam Web API Key page](https://steamcommunity.com/dev/apikey).
2. If Steam shows your user key, copy it. If Steam shows a registration form, enter the domain associated with your use, read the terms, and complete any confirmation Steam requests. For local use, the Steam Community suggests trying `localhost` if the form accepts it. [Steamworks user-key guide](https://partner.steamgames.com/doc/webapi_overview/auth#user_keys), [Steam Community discussion](https://steamcommunity.com/discussions/forum/7/3203747342913178526/).
3. Open [Steam Account Details](https://store.steampowered.com/account/) and copy the **17-digit Steam ID** shown under your account name. If your Steam Community profile address uses `/profiles/`, the number after that path is also your SteamID64. [Steam Support](https://help.steampowered.com/en/faqs/view/2816-BE67-5B69-0FEC).
4. Open CrossLock. Paste the key into **Steam Web API Key** and the account number into **SteamID64**. Click **Sync Steam for this session** and look for the game count and **Last synced** time.

Enter the key only in your own CrossLock popup. Keep it out of chats, shared files, screenshots, and bug reports. If the key is exposed, manage or replace it through the official Steam page. [Steam Web API Terms of Use](https://steamcommunity.com/dev/apiterms).

## 3. Import your GOG library

1. Prepare a list of your GOG game titles. Paste one title per line into the popup or select a local TXT file with the same format.
2. Click **Import GOG library**. Confirm that the game count matches your list. A list of titles produces advisory matches. A local JSON array can add a known GOG product ID and slug to support more precise matching.
3. Update your lists after buying, refunding, or changing accounts. Load them again after restarting the browser. If a library update fails, CrossLock can use the previous session snapshot and shows its age.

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

### Check before adding to the cart

On a supported product, package, or bundle page, CrossLock can flag a duplicate before you add it. A verified product match temporarily locks that offer’s purchase control. Review the offer and select its confirmation checkbox if you want to proceed. In the shopping cart, CrossLock displays warnings and leaves the store’s payment controls available.

## Limits and preparation before buying

- **Compare the edition and the entitlement.** Games with the same title can be different releases. A bundle can combine a game you already own with new DLC or other games. Steam’s response can include previously played free games, so check the store’s license information if ownership is unclear. [Steamworks library API](https://partner.steamgames.com/doc/webapi/iplayerservice#GetOwnedGames).
- **Check the library timestamp and the status.** A stale or incomplete library can miss a recent purchase or include a refunded game. If Steam reports unavailable game details, review the account and API key first. Steam’s privacy settings control who can see your game details, and changing their visibility may expose them to others. [Steam profile privacy](https://help.steampowered.com/en/faqs/view/588C-C67D-0251-C276).
- **Treat a partial check or a missing warning as inconclusive.** CrossLock depends on the store’s page layout, cart data, available bundle contents, and its own catalog mappings. Confirm in your libraries when the panel shows incomplete coverage or the cart fails to load. Coverage is limited to the supported store pages in the browser profile where the extension is enabled.

## Data used by CrossLock

CrossLock sends your key and SteamID64 directly to Steam when you sync. It handles your GOG list on your device and keeps both libraries in extension session memory. The popup lets you clear them or turn off checks and clear the associated data. Store pages can read the warning rendered in their page. For the full data flow and retention rules, see the [privacy policy](../PRIVACY.md).

## Responsibility and liability

CrossLock is an independent project. Use its alerts as a shopping aid and confirm ownership, editions, and bundle contents before paying. You make the purchase decision, and the store handles the transaction and any refund.

CrossLock is provided **as is**, without warranties, under the [MIT License](../LICENSE). To the extent permitted by applicable law, the authors and copyright holders disclaim liability for losses arising from use of the extension, including duplicate purchases, missed or incorrect warnings, and interruptions. Mandatory statutory rights apply.
