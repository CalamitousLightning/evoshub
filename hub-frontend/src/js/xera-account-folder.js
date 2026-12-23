// The "Account" folder on the XERA home screen: Notifications, Verification, Transfer fee and Hashrate in one place.
// The four cards keep their ids and are still driven by xera.js and xera-readiness.js. This only opens and closes the
// folder and shows, on the closed folder, one dot per card (colour = that card's status) and a one-line summary.
const $ = (id) => document.getElementById(id);
const head = $('acctHead');
const list = $('acctList');
if (head && list) {
  const names = { notifCard: 'Notifications', kycCard: 'Verification', feeCard: 'Transfer fee', hashCard: 'Hashrate' };
  const refresh = () => {
    let attention = 0;
    head.querySelectorAll('.acct-dots i').forEach((dot) => {
      const card = $(dot.dataset.for);
      const tone = (card && card.dataset.tone) || 'neutral';
      dot.dataset.tone = tone;
      if (tone === 'warn' || tone === 'bad') attention += 1;
    });
    $('acctSum').textContent = attention ? `${attention} need${attention === 1 ? 's' : ''} your attention` : 'All clear';
    head.dataset.attention = attention ? 'yes' : 'no';
  };
  head.addEventListener('click', () => {
    const open = list.hidden;
    list.hidden = !open;
    head.setAttribute('aria-expanded', String(open));
    head.classList.toggle('is-open', open);
  });
  const watcher = new MutationObserver(refresh);
  Object.keys(names).forEach((id) => { const c = $(id); if (c) watcher.observe(c, { attributes: true, attributeFilter: ['data-tone'] }); });
  refresh();
}
