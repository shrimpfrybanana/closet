/* Pieces that went back to the shop. status 'Returned' and the day in item.returnedOn ("2026-06-27") always go together.
   Files made before this status existed mark such items 'Tried' with a returnedOn day; those count as Returned. */
'use strict';
Object.assign(ZH, { 'Returned': '已退貨', 'Returned on': '退貨日期' });
// For items read from storage or a file (indexItem).
function readReturned(it) { if (it.returnedOn && it.status === 'Tried') it.status = 'Returned'; }
// For items about to be saved, whichever screen changed the status (saveItem).
function keepReturned(it) {
  if (it.status === 'Returned') it.returnedOn ||= today(); else delete it.returnedOn;
}
