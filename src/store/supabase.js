// Supabase 모드: 모든 폰이 같은 데이터를 보고, 서버가 폰 알림을 보내요.

import 'react-native-url-polyfill/auto';
import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config';
import { base64ToBytes, randomId, DAY } from './common';

const ms = (t) => (t ? new Date(t).getTime() : null);

const toItem = (r) => ({
  id: r.id,
  owner: r.owner,
  category: r.category,
  color: r.color,
  keeping: r.keeping,
  boxId: r.box_id,
  handover: r.handover,
  memo: r.memo,
  photoPath: r.photo_path,
  photoUrl: r.photo_path ? `${SUPABASE_URL}/storage/v1/object/public/items/${r.photo_path}` : null,
  foundOn: r.found_on,
  foundLat: r.found_lat,
  foundLng: r.found_lng,
  foundLabel: r.found_label,
  status: r.status,
  pendingClaimAt: ms(r.pending_claim_at),
  reportCount: r.report_count,
  createdAt: ms(r.created_at),
});

const toLost = (r) => ({
  id: r.id,
  category: r.category,
  color: r.color,
  anyColor: r.any_color,
  place: r.place,
  lostOn: r.lost_on,
  memo: r.memo,
  status: r.status,
  createdAt: ms(r.created_at),
});

const toClaim = (r) => ({
  id: r.id,
  itemId: r.item_id,
  claimant: r.claimant,
  photoPath: r.photo_path,
  status: r.status,
  createdAt: ms(r.created_at),
  item: r.items ? toItem(r.items) : undefined,
});

const toNotif = (r) => ({
  id: r.id,
  kind: r.kind,
  itemId: r.item_id,
  claimId: r.claim_id,
  title: r.title,
  body: r.body,
  read: r.read,
  createdAt: ms(r.created_at),
});

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

export function createSupabaseStore() {
  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  });
  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (s) => (s === 'active' ? sb.auth.startAutoRefresh() : sb.auth.stopAutoRefresh()));
  }

  let user = null;
  const toUser = (s) => (s?.user ? { id: s.user.id, email: s.user.email } : null);
  sb.auth.onAuthStateChange((_e, s) => (user = toUser(s)));
  const me = () => user?.id;

  async function upload(bucket, photo) {
    const path = `${me()}/${randomId()}.jpg`;
    check(await sb.storage.from(bucket).upload(path, base64ToBytes(photo.base64), { contentType: 'image/jpeg' }));
    return path;
  }

  return {
    mode: 'supabase',

    async getUser() {
      const { data } = await sb.auth.getSession();
      user = toUser(data.session);
      return user;
    },
    onAuthChange(cb) {
      const { data } = sb.auth.onAuthStateChange((_e, s) => cb(toUser(s)));
      return () => data.subscription.unsubscribe();
    },
    async sendCode(email) {
      check(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } }));
    },
    async verifyCode(email, code) {
      const data = check(await sb.auth.verifyOtp({ email, token: code, type: 'email' }));
      user = toUser(data.session);
      return user;
    },
    async signOut() {
      await sb.auth.signOut();
      user = null;
    },

    async fetchItems() {
      const since = new Date(Date.now() - 30 * DAY).toISOString();
      const rows = check(
        await sb.from('items').select('*').eq('status', 'open').gte('created_at', since).order('created_at', { ascending: false }).limit(500),
      );
      return rows.map(toItem);
    },
    async fetchItem(id) {
      const r = check(await sb.from('items').select('*').eq('id', id).maybeSingle());
      return r ? toItem(r) : null;
    },
    async fetchMyItems() {
      if (!me()) return [];
      return check(await sb.from('items').select('*').eq('owner', me()).order('created_at', { ascending: false })).map(toItem);
    },
    async addItem(d, photo) {
      const photoPath = photo ? await upload('items', photo) : null;
      const r = check(
        await sb
          .from('items')
          .insert({
            category: d.category,
            color: d.color,
            keeping: d.keeping,
            box_id: d.boxId,
            handover: d.handover || null,
            memo: d.memo || null,
            photo_path: photoPath,
            found_on: d.foundOn,
            found_lat: d.foundLat ?? null,
            found_lng: d.foundLng ?? null,
            found_label: d.foundLabel || null,
          })
          .select('id')
          .single(),
      );
      return r.id;
    },
    async deleteItem(item) {
      check(await sb.from('items').delete().eq('id', item.id));
      if (item.photoPath) await sb.storage.from('items').remove([item.photoPath]);
    },

    async addLost(d) {
      const r = check(
        await sb
          .from('lost')
          .insert({ category: d.category, color: d.color, any_color: !!d.anyColor, place: d.place || null, lost_on: d.lostOn || null, memo: d.memo || null })
          .select('id')
          .single(),
      );
      return r.id;
    },
    async fetchMyLost() {
      if (!me()) return [];
      return check(await sb.from('lost').select('*').eq('owner', me()).order('created_at', { ascending: false })).map(toLost);
    },
    async closeLost(id) {
      check(await sb.from('lost').update({ status: 'closed' }).eq('id', id));
    },

    async createClaim(item, photo) {
      const path = await upload('claims', photo);
      return check(await sb.rpc('create_claim', { p_item: item.id, p_photo: path }));
    },
    async fetchMyClaims() {
      if (!me()) return [];
      return check(await sb.from('claims').select('*').eq('claimant', me())).map(toClaim);
    },
    async fetchClaimsToReview() {
      if (!me()) return [];
      const rows = check(
        await sb.from('claims').select('*, items!inner(*)').eq('items.owner', me()).eq('status', 'pending').order('created_at', { ascending: false }),
      );
      return rows.map(toClaim);
    },
    async fetchClaim(id) {
      const r = check(await sb.from('claims').select('*, items(*)').eq('id', id).maybeSingle());
      if (!r) return null;
      const c = toClaim(r);
      if (c.photoPath) {
        const { data } = await sb.storage.from('claims').createSignedUrl(c.photoPath, 60 * 60);
        c.photoUrl = data?.signedUrl || null;
      }
      return c;
    },
    async decideClaim(id, approve) {
      check(await sb.rpc('decide_claim', { p_claim: id, p_approve: approve }));
    },

    async fetchNotifs() {
      if (!me()) return [];
      return check(await sb.from('notifications').select('*').eq('to_uid', me()).order('created_at', { ascending: false }).limit(100)).map(toNotif);
    },
    async markRead(id) {
      check(await sb.from('notifications').update({ read: true }).eq('id', id));
    },
    async deleteNotif(id) {
      check(await sb.from('notifications').delete().eq('id', id));
    },

    async reportItem(id, reason) {
      check(await sb.rpc('report_item', { p_item: id, p_reason: reason }));
    },

    async savePushToken(token) {
      check(await sb.rpc('save_push_token', { p_token: token }));
    },
    async forgetPushToken(token) {
      await sb.rpc('forget_push_token', { p_token: token });
    },

    // 새 물건·알림이 생기면 cb를 불러요 (실시간)
    subscribe(cb) {
      const ch = sb
        .channel('changes-' + randomId())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, cb)
        .subscribe();
      return () => sb.removeChannel(ch);
    },
  };
}
