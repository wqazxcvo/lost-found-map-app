// 체험 모드: Supabase 설정 없이 이 폰 안에만 저장해요.
// 로그인 코드는 아무 숫자나 통과하고, 다른 이메일로 다시 로그인하면 "다른 사람"이 돼요.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { catLabel } from '../catalog';
import { isDone, matches, matchBody, randomId, sortNew } from './common';

const KEY = 'lf-native-demo-v1';
const empty = () => ({ items: [], lost: [], claims: [], notifs: [], reports: [], convs: [], msgs: [], user: null });

export function createLocalStore() {
  let db = null;
  const listeners = new Set();
  const authListeners = new Set();

  async function load() {
    if (db) return db;
    try {
      db = { ...empty(), ...JSON.parse((await AsyncStorage.getItem(KEY)) || '{}') };
    } catch {
      db = empty();
    }
    return db;
  }
  async function save() {
    await AsyncStorage.setItem(KEY, JSON.stringify(db));
    listeners.forEach((f) => f());
  }
  const me = () => db.user?.id;
  const need = () => {
    if (!me()) throw new Error('로그인이 필요해요');
  };
  const photoOf = (photo) => (photo ? `data:image/jpeg;base64,${photo.base64}` : null);

  // 대화를 화면용으로 (supabase.js의 toConv와 같은 모양)
  function toConv(c) {
    const role = c.finder === me() ? 'finder' : 'asker';
    const readAt = role === 'finder' ? c.finderReadAt : c.askerReadAt;
    const item = db.items.find((i) => i.id === c.itemId) || null;
    return {
      id: c.id,
      itemId: c.itemId,
      item,
      role,
      lastText: c.lastText,
      lastAt: c.lastAt,
      unread: !!c.lastText && c.lastSender !== me() && c.lastAt > readAt,
      blocked: !!c.blockedBy,
      blockedByMe: c.blockedBy === me(),
      leftByMe: !!(role === 'finder' ? c.finderLeftAt : c.askerLeftAt),
      otherLeft: !!(role === 'finder' ? c.askerLeftAt : c.finderLeftAt),
      createdAt: c.createdAt,
    };
  }

  function notice(toUid, kind, itemId, claimId, title, body) {
    db.notifs.push({ id: randomId(), toUid, kind, itemId, claimId, title, body, read: false, createdAt: Date.now() });
  }

  return {
    mode: 'local',

    async getUser() {
      await load();
      return db.user;
    },
    onAuthChange(cb) {
      authListeners.add(cb);
      return () => authListeners.delete(cb);
    },
    async sendCode() {},
    async verifyCode(email) {
      await load();
      db.user = { id: 'demo-' + email.toLowerCase(), email: email.toLowerCase() };
      await save();
      authListeners.forEach((f) => f(db.user));
      return db.user;
    },
    async signOut() {
      await load();
      db.user = null;
      await save();
      authListeners.forEach((f) => f(null));
    },
    async deleteAccount() {
      await load();
      const uid = me();
      const myItems = new Set(db.items.filter((i) => i.owner === uid).map((i) => i.id));
      const gone = new Set(db.convs.filter((c) => myItems.has(c.itemId) || c.finder === uid || c.asker === uid).map((c) => c.id));
      db.items = db.items.filter((i) => !myItems.has(i.id));
      db.lost = db.lost.filter((l) => l.owner !== uid);
      db.claims = db.claims.filter((c) => c.claimant !== uid && !myItems.has(c.itemId));
      db.notifs = db.notifs.filter((n) => n.toUid !== uid && !myItems.has(n.itemId));
      db.reports = db.reports.filter((r) => r.reporter !== uid && !myItems.has(r.itemId));
      db.convs = db.convs.filter((c) => !gone.has(c.id));
      db.msgs = db.msgs.filter((m) => !gone.has(m.convId));
      db.user = null;
      await save();
      authListeners.forEach((f) => f(null));
    },

    async fetchItems() {
      await load();
      return db.items.filter((i) => (i.reportCount || 0) < 3 || i.owner === me()).sort(sortNew);
    },
    async fetchItem(id) {
      await load();
      return db.items.find((i) => i.id === id) || null;
    },
    async fetchMyItems() {
      await load();
      return db.items.filter((i) => i.owner === me()).sort(sortNew);
    },
    async addItem(data, photo) {
      await load();
      need();
      const it = { ...data, id: randomId(), owner: me(), photoUrl: photoOf(photo), status: 'open', pendingClaimAt: null, reportCount: 0, createdAt: Date.now() };
      db.items.push(it);
      const owners = new Set(db.lost.filter((l) => l.status === 'open' && l.owner !== me() && matches(l, it)).map((l) => l.owner));
      owners.forEach((o) => notice(o, 'match', it.id, null, '비슷한 물건이 들어왔어요', matchBody(it)));
      await save();
      return it.id;
    },
    async deleteItem(item) {
      await load();
      db.items = db.items.filter((i) => i.id !== item.id);
      db.claims = db.claims.filter((c) => c.itemId !== item.id);
      db.notifs = db.notifs.filter((n) => n.itemId !== item.id);
      const gone = new Set(db.convs.filter((c) => c.itemId === item.id).map((c) => c.id));
      db.convs = db.convs.filter((c) => !gone.has(c.id));
      db.msgs = db.msgs.filter((m) => !gone.has(m.convId));
      await save();
    },

    async addLost(data) {
      await load();
      need();
      const l = { ...data, id: randomId(), owner: me(), status: 'open', createdAt: Date.now() };
      db.lost.push(l);
      await save();
      return l.id;
    },
    async fetchMyLost() {
      await load();
      return db.lost.filter((l) => l.owner === me()).sort(sortNew);
    },
    async updateLost(id, d) {
      await load();
      const l = db.lost.find((x) => x.id === id && x.owner === me());
      if (l) Object.assign(l, d);
      await save();
    },
    async deleteLost(id) {
      await load();
      db.lost = db.lost.filter((x) => !(x.id === id && x.owner === me()));
      await save();
    },
    async setLostFound(id, found) {
      await load();
      const l = db.lost.find((x) => x.id === id);
      if (l) l.status = found ? 'closed' : 'open';
      await save();
    },

    async createClaim(item, photo) {
      await load();
      need();
      const it = db.items.find((i) => i.id === item.id);
      if (!it || it.status !== 'open') throw new Error('이미 정리된 물건이에요');
      if (it.owner === me()) throw new Error('내가 올린 물건이에요');
      const c = { id: randomId(), itemId: it.id, claimant: me(), photoUrl: photoOf(photo), status: 'pending', createdAt: Date.now() };
      db.claims.push(c);
      it.pendingClaimAt = Date.now();
      notice(it.owner, 'claim', it.id, c.id, '수령 확인 요청', `${catLabel(it)}을(를) 찾아갔다는 사진이 왔어요. 맞는지 확인해 주세요.`);
      await save();
      return c.id;
    },
    async fetchMyClaims() {
      await load();
      return db.claims.filter((c) => c.claimant === me());
    },
    async fetchClaimsToReview() {
      await load();
      const mine = new Set(db.items.filter((i) => i.owner === me()).map((i) => i.id));
      return db.claims
        .filter((c) => mine.has(c.itemId) && c.status === 'pending')
        .map((c) => ({ ...c, item: db.items.find((i) => i.id === c.itemId) }))
        .sort(sortNew);
    },
    async fetchClaim(id) {
      await load();
      const c = db.claims.find((x) => x.id === id);
      return c ? { ...c, item: db.items.find((i) => i.id === c.itemId) || null } : null;
    },
    async decideClaim(id, approve) {
      await load();
      const c = db.claims.find((x) => x.id === id);
      const it = c && db.items.find((i) => i.id === c.itemId);
      if (!c || !it || it.owner !== me() || c.status !== 'pending') return;
      if (approve) {
        c.status = 'approved';
        db.claims.filter((x) => x.itemId === it.id && x.status === 'pending').forEach((x) => (x.status = 'rejected'));
        it.status = 'done';
        db.lost.filter((l) => l.owner === c.claimant && l.status === 'open' && matches(l, it)).forEach((l) => (l.status = 'closed'));
        notice(c.claimant, 'approved', it.id, c.id, '수령 완료', `${catLabel(it)} 수령이 확인됐어요. 찾으셔서 다행이에요!`);
      } else {
        c.status = 'rejected';
        if (!db.claims.some((x) => x.itemId === it.id && x.status === 'pending')) it.pendingClaimAt = null;
        notice(c.claimant, 'rejected', it.id, c.id, '확인 요청이 거절됐어요', '올린 분이 다른 물건이라고 했어요. 물건을 다시 확인해 주세요.');
      }
      await save();
    },

    async fetchNotifs() {
      await load();
      return db.notifs.filter((n) => n.toUid === me()).sort(sortNew);
    },
    async markRead(id) {
      await load();
      const n = db.notifs.find((x) => x.id === id);
      if (n) n.read = true;
      await save();
    },
    async deleteNotif(id) {
      await load();
      db.notifs = db.notifs.filter((n) => n.id !== id);
      await save();
    },

    async reportItem(id, reason) {
      await load();
      need();
      if (db.reports.some((r) => r.itemId === id && r.reporter === me())) return;
      db.reports.push({ itemId: id, reporter: me(), reason, createdAt: Date.now() });
      const it = db.items.find((i) => i.id === id);
      if (it) it.reportCount = (it.reportCount || 0) + 1;
      await save();
    },

    // ── 개인 메시지 ──
    async startConversation(itemId) {
      await load();
      need();
      const it = db.items.find((i) => i.id === itemId);
      if (!it) throw new Error('삭제되었거나 없는 물건이에요');
      if (it.owner === me()) throw new Error('내가 올린 물건이에요');
      const old = db.convs.find((c) => c.itemId === itemId && c.asker === me());
      if (old && !old.askerLeftAt) return old.id;
      if (it.status !== 'open') throw new Error('이미 정리된 물건이에요');
      if (old) {
        db.convs = db.convs.filter((c) => c.id !== old.id);
        db.msgs = db.msgs.filter((m) => m.convId !== old.id);
      }
      const now = Date.now();
      const c = {
        id: randomId(),
        itemId,
        finder: it.owner,
        asker: me(),
        lastText: '',
        lastSender: null,
        lastAt: now,
        finderReadAt: now,
        askerReadAt: now,
        blockedBy: null,
        createdAt: now,
      };
      db.convs.push(c);
      await save();
      return c.id;
    },
    async fetchConversations() {
      await load();
      return db.convs
        .filter((c) => me() && (c.finder === me() || c.asker === me()))
        .map(toConv)
        .filter((c) => !c.leftByMe)
        .sort((a, b) => b.lastAt - a.lastAt);
    },
    async fetchConversation(id) {
      await load();
      const c = db.convs.find((x) => x.id === id && (x.finder === me() || x.asker === me()));
      return c ? toConv(c) : null;
    },
    async fetchMessages(convId) {
      await load();
      return db.msgs.filter((m) => m.convId === convId).sort((a, b) => a.createdAt - b.createdAt);
    },
    async sendMessage(convId, text, photo) {
      await load();
      need();
      const c = db.convs.find((x) => x.id === convId && (x.finder === me() || x.asker === me()));
      if (!c) throw new Error('대화를 찾을 수 없어요');
      if (c.blockedBy) throw new Error('차단된 대화라 메시지를 보낼 수 없어요');
      if (c.finderLeftAt || c.askerLeftAt) throw new Error('나간 대화라 메시지를 보낼 수 없어요');
      const it = db.items.find((i) => i.id === c.itemId);
      if (!it || isDone(it)) throw new Error('물건을 찾아가서 대화가 끝났어요');
      const body = (text || '').trim();
      if (!body && !photo) throw new Error('보낼 내용을 적어 주세요');
      const now = Date.now();
      const m = { id: randomId(), convId, sender: me(), body, photoUrl: photoOf(photo), createdAt: now };
      db.msgs.push(m);
      Object.assign(c, { lastText: body.slice(0, 80) || '사진을 보냈어요', lastSender: me(), lastAt: now }, c.finder === me() ? { finderReadAt: now } : { askerReadAt: now });
      await save();
      return m.id;
    },
    async readConversation(convId) {
      await load();
      const c = db.convs.find((x) => x.id === convId);
      if (!c) return;
      if (c.finder === me()) c.finderReadAt = Date.now();
      else if (c.asker === me()) c.askerReadAt = Date.now();
      await save();
    },
    async blockConversation(convId) {
      await load();
      const c = db.convs.find((x) => x.id === convId);
      if (c && !c.blockedBy) c.blockedBy = me();
      await save();
    },
    async leaveConversation(convId) {
      await load();
      const c = db.convs.find((x) => x.id === convId && (x.finder === me() || x.asker === me()));
      if (!c) throw new Error('대화를 찾을 수 없어요');
      if (c.finder === me()) c.finderLeftAt = c.finderLeftAt || Date.now();
      else c.askerLeftAt = c.askerLeftAt || Date.now();
      if (c.finderLeftAt && c.askerLeftAt) {
        db.convs = db.convs.filter((x) => x.id !== convId);
        db.msgs = db.msgs.filter((m) => m.convId !== convId);
      }
      await save();
    },
    subscribeConversation(convId, cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    async savePushToken() {},
    async forgetPushToken() {},

    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
