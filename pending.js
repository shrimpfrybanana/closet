/* Save and Cancel for changes made with one tap, such as a status, a mark on the chart or an answer to a question.
   The tap only shows the choice. Nothing in the closet changes until Save in the bar at the bottom of the screen, and
   Cancel puts the screen back. Forms with their own Save button don't use this.

   stage(key, { value, text, apply, undo, done }):
     key    the same key again replaces the earlier choice
     value  what was chosen, for staged(key)
     text   what the bar says
     apply  saves it
     undo   shows the saved state again
     done   optional, runs once everything is saved, with what the last apply returned
   A full-screen photo has changes of its own, apart from those of the page under it.
   Controls that stage a change carry data-stage. Any other tap that leaves the page asks first. */
'use strict';
const Pending = { page: new Map(), viewer: new Map(), busy: false };
const pendingNow = () => Pending[$('#viewer').classList.contains('hidden') ? 'page' : 'viewer'];
const staged = key => pendingNow().get(key)?.value;
function stage(key, change) { if (Pending.busy) return; pendingNow().delete(key); pendingNow().set(key, change); drawSaveBar(); }
function unstage(key) { if (Pending.busy) return; pendingNow().delete(key); drawSaveBar(); }

function drawSaveBar() {
  const list = [...pendingNow().values()], n = list.length;
  $('#saveBar').classList.toggle('hidden', !n); document.documentElement.classList.toggle('unsaved', !!n);
  if (n) $('#saveText').textContent = n > 1 ? t('{n} changes', { n }) : list[0].text;
  $$('#saveBar button').forEach(b => { b.disabled = Pending.busy; });
}
// Forgets the changes without touching the screen, for when the page is replaced or closed.
function dropPending(where) { if (Pending.busy) return; Pending[where].clear(); drawSaveBar(); }
function cancelPending() {
  if (Pending.busy) return;
  const list = [...pendingNow().values()]; pendingNow().clear(); list.forEach(c => c.undo?.()); drawSaveBar();
}
// True when everything was saved. What couldn't be saved stays in the bar.
async function savePending(finish = true) {
  const m = pendingNow(); if (Pending.busy) return false;
  let result, done; Pending.busy = true; drawSaveBar();
  try {
    for (const [key, c] of [...m]) { result = await c.apply() || result; done = c.done || done; m.delete(key); }
  } catch (e) {
    console.error(e); toast(t("Couldn't save. Try again.")); return false;
  } finally { Pending.busy = false; drawSaveBar(); }
  if (finish) done?.(result);
  return true;
}
const leavePending = () => {
  if (Pending.busy) return false;
  if (pendingNow().size) { if (!confirm(t('Leave without saving? Your changes will be lost.'))) return false; cancelPending(); }
  return true;
};
// Reopens the item where it was scrolled to, or opens another one from the top.
function refreshItem(it, id) {
  const card = $('#sheet .sheet-card'), top = card.scrollTop;
  showItem(id || it.id); if (!id || id === it.id) card.scrollTop = top;
}

const STAYS = '#saveBar,#scanner,[data-stage],[data-photo],[data-units],[data-show-private],#eyeBtn,a[target=_blank]';
document.addEventListener('click', e => {
  if (!pendingNow().size || e.target.closest(STAYS)) return;
  if (!e.target.closest('button,a,[data-id]') && e.target.id !== 'sheet') return;
  if (!leavePending()) { e.preventDefault(); e.stopPropagation(); }
}, true);
