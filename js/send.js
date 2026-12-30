/* "Share": open the device's own share menu with the view-only link. It is never given a suggest-changes link.
   Where a browser has no share menu, the link is copied instead. */
export async function openSend(text, url, toast) {
  if (navigator.share) {
    try { return await navigator.share({ text, url }); }
    catch (x) { if (x.name === 'AbortError' || x.name === 'InvalidStateError') return; }
  }
  try { await navigator.clipboard.writeText(url); toast('Link copied.'); }
  catch (x) { prompt('Copy this link:', url); }
}
