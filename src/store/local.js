// 체험 모드: Supabase 설정 없이 이 폰 안에만 저장해요.
// 로그인 코드는 아무 숫자나 통과하고, 다른 이메일로 다시 로그인하면 "다른 사람"이 돼요.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { catById } from '../catalog';
import { matches, matchBody, randomId, sortNew } from './common';

const KEY = 'lf-native-demo-v1';
const empty = () => ({ items: [], lost: [], claims: [], notifs: [], reports: [], user: null });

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
    async closeLost(id) {
      await load();
      const l = db.lost.find((x) => x.id === id);
      if (l) l.status = 'closed';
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
      notice(it.owner, 'claim', it.id, c.id, '수령 확인 요청', `${catById(it.category).label}을(를) 찾아갔다는 사진이 왔어요. 맞는지 확인해 주세요.`);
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
        notice(c.claimant, 'approved', it.id, c.id, '수령 완료', `${catById(it.category).label} 수령이 확인됐어요. 찾으셔서 다행이에요!`);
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

    async savePushToken() {},
    async forgetPushToken() {},

    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}
