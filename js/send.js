/* "Share": send the view-only link to a person through any app. It is never given a suggest-changes link. */
export function openSend(text, url, toast) {
  const d = document.getElementById('editor'), e = encodeURIComponent;
  const link = (label, href) => `<a class="btn ghost wide" style="margin-bottom:8px;text-decoration:none" href="${href}" target="_blank" rel="noopener">${label}</a>`;
  const button = (label, id) => `<button class="btn ghost wide" style="margin-bottom:8px" type="button" id="${id}">${label}</button>`;
  d.innerHTML = `<div class="dhead"><h2 id="edTitle">Share</h2><button class="dclose" type="button" aria-label="Close">×</button></div><div class="dbody">
    <p class="note" style="margin:0 0 12px">Anyone with this link can see the whole tree, including the names of living people. It can be passed on. Share it only with people you trust.</p>
    ${navigator.share ? button('Share with an app', 'sApp') : ''}
    ${link('WhatsApp', 'https://wa.me/?text=' + e(text + '\n' + url))}
    ${link('Email', `mailto:?subject=${e(text)}&body=${e(text + '\n' + url)}`)}
    ${link('Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + e(url))}
    <p><small>A Facebook post may be seen by people outside your family. Check who can see it before you post.</small></p>
    ${button('Copy link', 'sCopy')}</div>`;
  d.querySelector('.dclose').onclick = () => d.close();
  if (navigator.share) d.querySelector('#sApp').onclick = async () => {
    try { await navigator.share({ text, url }); d.close(); }
    catch (x) { if (x.name !== 'AbortError') toast('Sharing did not work. Copy the link instead.'); }
  };
  d.querySelector('#sCopy').onclick = async () => {
    try { await navigator.clipboard.writeText(url); d.close(); toast('Link copied.'); }
    catch (x) { prompt('Copy this link:', url); }
  };
  if (!d.open) d.showModal();
}
