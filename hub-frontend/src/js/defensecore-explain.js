// Plain-language notes for DefenseCore cards: what the record means, the usual reason, and what (if anything) to do.
// Display only. The server decides what is logged and what an admin may see; addresses and page paths stay hidden.
// Keys are the card titles lower-cased with punctuation removed.
const E = {
  'unauthorized access': {
    short: 'Someone used a protected XERA page without a valid sign-in.',
    what: 'A request reached a protected XERA page or action with no valid login: the session was missing, expired or not sent.',
    why: 'Usually a tab left open after the session ended, or a bot or scanner knocking on the site. One or two is normal.',
    todo: 'Nothing for a single event. If many appear within a few minutes, someone is probing: ask Nameless to check the visitor address and block it. The address and page are kept off this screen on purpose.',
    anon: 'Not signed in',
  },
  'admin sign in': {
    short: 'An admin signed in successfully.',
    what: 'The right password was entered and an admin session started (it lasts 12 hours).',
    why: 'Normal. Each sign-in is recorded so you can spot one you do not recognise.',
    todo: 'Check the name and time. If you did not sign in at that time, change that admin password and tell Nameless.',
  },
  'failed admin sign in': {
    short: 'A wrong password or unknown account was used on admin sign-in.',
    what: 'Someone tried to sign in to the admin area and failed.',
    why: 'A typo, or someone guessing passwords. Five failures in 15 minutes lock the sign-in.',
    todo: 'A few failures from you is fine. Many for an admin who did not try them means the account is being targeted: change that password.',
  },
  'sign in refused not an admin': {
    short: 'A real account with the right password tried admin sign-in but has no admin access.',
    what: 'The password was correct, but the account is not an admin, so it was refused.',
    why: 'A customer who found the admin page, or an admin whose access was removed.',
    todo: 'If you know the person, no action. If not, treat it as probing: the account itself may be compromised.',
  },
  'sign in blocked after repeated failures': {
    short: 'Admin sign-in was locked after five failed tries.',
    what: 'Five failed sign-ins in 15 minutes triggered a temporary block.',
    why: 'Password guessing, or an admin who forgot their password.',
    todo: 'If it was not you or your team, someone is attacking the sign-in. Tell Nameless and change the admin password.',
  },
  'blocked change attempt': {
    short: 'An admin tried a change their role does not allow.',
    what: 'The server refused a change because the admin has view-only access or no access to that product.',
    why: 'A view-only admin pressed a manage button, or a role was set up too narrowly.',
    todo: 'If it is a one-off, no action. Many in a row lock the account for 15 minutes. Check whether the person should have more access.',
  },
  'repeated blocked changes': {
    short: 'An admin hit the access limit many times.',
    what: 'Five or more refused changes in 10 minutes.',
    why: 'Someone is trying things their role does not allow.',
    todo: 'Ask the person what they were doing. If they have no reason, suspend their access in the Control centre.',
  },
  'temporary access lock': {
    short: 'An admin was locked out for 15 minutes after repeated refused changes.',
    what: 'Ten refused changes in 10 minutes locked that admin from making changes.',
    why: 'Repeated attempts beyond their role.',
    todo: 'Wait for the lock to end, or have the Owner review that admin\u2019s access.',
  },
  'account deletion bad password': {
    short: 'The wrong password was used to confirm deleting an XERA account.',
    what: 'Someone started deleting an account and entered a wrong password.',
    why: 'A typo, or someone using another person\u2019s open session.',
    todo: 'One is fine. Several for the same account: tell that user to change their password.',
  },
  'account deletion requested': {
    short: 'A user asked to delete their XERA account.',
    what: 'The user confirmed account deletion. It runs after the waiting period.',
    why: 'The user chose to leave.',
    todo: 'Nothing. They can cancel during the waiting period.',
  },
  'account deletion cancelled': {
    short: 'A user cancelled their account deletion.',
    what: 'The user changed their mind and stopped the deletion.',
    why: 'Normal.',
    todo: 'Nothing.',
  },
  'agreement accept rejected': {
    short: 'A miner agreement acceptance was refused.',
    what: 'The server refused to record an agreement acceptance, for example a wrong version or content.',
    why: 'An old page left open, or a request that was edited.',
    todo: 'One is fine. Repeats from one account suggest tampering.',
  },
  'miner agreement accepted': {
    short: 'A user accepted the miner agreement.',
    what: 'The acceptance was saved with the agreement version.',
    why: 'Normal.',
    todo: 'Nothing.',
  },
  'allocation exceeded': {
    short: 'A claim was refused because the mining allocation limit was reached.',
    what: 'The request would have gone past the allocation cap, so it was refused.',
    why: 'The cap is nearly used up, or someone is trying to claim more than allowed.',
    todo: 'Check the allocation figures. Repeats from one account need a look.',
  },
  'duplicate claim attempt': {
    short: 'The same claim was sent twice.',
    what: 'A claim that was already recorded was submitted again and refused.',
    why: 'A double tap or a retry on a slow connection. Rarely an attempt to be paid twice.',
    todo: 'One is harmless. Many from one account is worth reviewing.',
  },
  'manual wallet withdraw bad password': {
    short: 'The wrong password was used to confirm a manual wallet withdrawal.',
    what: 'Someone tried to confirm a wallet withdrawal and the password was wrong.',
    why: 'A typo, or someone on another person\u2019s open session.',
    todo: 'Several for one account: contact that user and have them change their password.',
  },
  'name changed': {
    short: 'A user changed their display name.',
    what: 'The name change was saved.',
    why: 'Normal.',
    todo: 'Nothing.',
  },
  'name change refused': {
    short: 'A name change was refused.',
    what: 'The change broke a name rule, or the account\u2019s money was locked.',
    why: 'A name that is not allowed, or an account under review.',
    todo: 'Nothing for a single event.',
  },
  'p2p refused': {
    short: 'A user-to-user transfer was refused.',
    what: 'The server refused a transfer: a rule failed or the account\u2019s money was locked.',
    why: 'Not enough balance, a limit, or an account under review.',
    todo: 'One is routine. Repeated refusals from one account are worth a look.',
  },
  'p2p vpn detected': {
    short: 'A transfer was made from a VPN or proxy connection.',
    what: 'The sender\u2019s connection looked like a VPN or proxy.',
    why: 'Privacy tools, or hiding where the person really is.',
    todo: 'Review the transfer if the amount is large or the account is new.',
  },
  'role assigned': { short: 'An admin role was given or changed.', what: 'The Owner set a role for a person.', why: 'Normal Control centre work. Only the Owner can do this.', todo: 'Check that you recognise the person and the role.' },
  'role granted': { short: 'A role was granted.', what: 'The Owner granted access.', why: 'Normal Control centre work.', todo: 'Check the person and the role.' },
  'role revoked': { short: 'A role was removed.', what: 'The Owner removed someone\u2019s access.', why: 'Normal.', todo: 'Nothing.' },
  'access changed': { short: 'Someone\u2019s access was changed.', what: 'Permissions were updated.', why: 'Normal Control centre work.', todo: 'Check it was you.' },
  'request approved': { short: 'An approval request was approved.', what: 'A critical action was approved by the Owner.', why: 'Normal.', todo: 'Nothing.' },
  'request rejected': { short: 'An approval request was rejected.', what: 'A critical action was turned down.', why: 'Normal.', todo: 'Nothing.' },
}
const GENERIC = {
  info: { what: 'A routine record. It is here so you can see what happened and when.', why: 'Normal activity.', todo: 'Nothing, unless the time or the person looks wrong.' },
  notice: { what: 'Something worth knowing about, such as an access or approval change.', why: 'Usually normal admin work.', todo: 'Check that you recognise it.' },
  warning: { what: 'Something was refused or looked unusual.', why: 'Often a mistake or an expired session, sometimes probing.', todo: 'Ignore a single one. Look closer if it repeats.' },
  high: { what: 'Repeated or serious behaviour that was caught.', why: 'Likely guessing or misuse.', todo: 'Review it today and tell Nameless if you cannot explain it.' },
  critical: { what: 'A serious security problem.', why: 'Possible attack or breach.', todo: 'Act now: tell Nameless and check the affected accounts.' },
}
export const keyOf = (title) => String(title || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
export function explain(title, level) {
  const known = E[keyOf(title)]
  if (known) return { ...known, known: true }
  const g = GENERIC[level] || GENERIC.info
  return { ...g, short: g.what, known: false }
}
