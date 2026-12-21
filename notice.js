const panel = document.getElementById("notice");
const heading = document.getElementById("status");
const details = document.getElementById("details");
let expiryTimer;
const evidenceLabels = {
  verified: "Verified product match",
  edition: "Possible different edition",
  catalog: "Catalog match, edition unverified",
  title: "Title match, product identity unverified"
};

function paragraph(text) {
  const item = document.createElement("p");
  item.textContent = text;
  return item;
}

function updateLibraryLink(library) {
  const link = document.createElement("a");
  link.href = "popup.html";
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = `Open CrossLock to update your ${library} library`;
  return link;
}

function render(notice) {
  clearTimeout(expiryTimer);
  details.replaceChildren();
  panel.className = "";
  heading.textContent = "CrossLock · Waiting for the store check";
  if (!notice) return;
  const { oppositeStore, cart, empty, partial, hasOffers, result } = notice;
  const context = cart ? "CrossLock cart check" : "CrossLock";
  if (cart && !hasOffers) {
    heading.textContent = context + (empty ? " · Your cart is empty" : " · No cart items could be read yet");
    return;
  }
  const library = CrossLockLibrary.stores[oppositeStore].name;
  if (!result) {
    heading.textContent = `${context} · Checking items against your ${library} library`;
    return;
  }

  const { status, results = [], truncated, expiresAt, libraryEmpty } = result;
  if (Number.isFinite(expiresAt)) {
    const expired = { ...notice, result: { status: "expired" } };
    const remaining = expiresAt - Date.now();
    if (remaining <= 0) {
      render(expired);
      return;
    }
    expiryTimer = setTimeout(() => render(expired), remaining);
  }
  const hasMatch = results.some((offer) => offer.matches.length);
  const verified = status === "synced" && results.some((offer) =>
    offer.complete && offer.matches.some((match) => match.evidence === "verified")
  );
  const incomplete = truncated || partial || results.some((offer) => !offer.complete);
  const snapshotAvailable = status === "synced" || status === "stale";
  let title = `No match in your saved ${library} snapshot`;
  if (verified) {
    panel.className = "match";
    title = `Items already in your ${library} library`;
  } else if (hasMatch) {
    panel.className = "likely";
    title = `Possible overlap with your ${library} library`;
  } else if (status === "stale") {
    title = `Inconclusive check · Your ${library} snapshot is out of date`;
  } else if (!snapshotAvailable) {
    title = `Could not check your ${library} library`;
  } else if (libraryEmpty) {
    title = `Your saved ${library} snapshot is empty`;
  } else if (incomplete) {
    title = `Partial check against your ${library} library`;
  }
  heading.textContent = `${context} · ${title}`;

  if (status === "missing") details.append(paragraph("Open CrossLock to load your library for this browser session."));
  if (status === "failed") details.append(paragraph("The library could not be loaded."));
  if (status === "unavailable") details.append(paragraph("Check unavailable. Reload the page or open CrossLock."));
  if (status === "expired") details.append(paragraph("The library snapshot has expired."));
  if (status === "stale") details.append(paragraph("The latest library update failed. Showing the previous snapshot."));
  if (snapshotAvailable && Number.isFinite(expiresAt)) {
    const loadedAt = new Date(expiresAt - CrossLockLibrary.maxSnapshotAge);
    const label = oppositeStore === "gog" ? "GOG list imported" : "Steam library synced";
    details.append(paragraph(`${label}: ${loadedAt.toLocaleString("en", { dateStyle: "medium", timeStyle: "short" })}.`));
  }
  if (cart && snapshotAvailable && !hasMatch) {
    details.append(paragraph("New purchases or games omitted from the saved copy may be missing."));
  }
  if (truncated || partial) details.append(paragraph("Some offers or cart items could not be checked."));
  if (!snapshotAvailable || status === "stale" || (cart && !hasMatch)) details.append(updateLibraryLink(library));

  const offers = document.createElement("ul");
  for (const offer of results) {
    if (cart && !offer.matches.length && offer.complete) continue;
    const row = document.createElement("li");
    const label = document.createElement("strong");
    label.textContent = offer.label || "Offer";
    const count = `${offer.checked} ${offer.checked === 1 ? "product" : "products"} checked`;
    row.append(label, paragraph(offer.complete ? count : offer.checked
      ? `${count}. Some offer contents are unknown.` : "Offer contents could not be verified."));
    if (offer.matches.length) {
      const matches = document.createElement("ul");
      for (const match of offer.matches) {
        const item = document.createElement("li");
        item.textContent = `${match.title} · ${evidenceLabels[match.evidence]}`;
        matches.append(item);
      }
      row.append(matches);
    }
    offers.append(row);
  }
  if (offers.childElementCount) details.append(offers);
}

function connect() {
  if (!chrome.runtime?.id) return;
  const port = chrome.runtime.connect({ name: "crosslock-notice" });
  port.onMessage.addListener(render);
  port.onDisconnect.addListener(() => {
    render(null);
    const error = chrome.runtime.lastError;
    if (!error) setTimeout(connect, 1000);
  });
}

if (window.parent !== window) connect();
