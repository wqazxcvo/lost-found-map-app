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
  catEtc: r.cat_etc || '',
  color: r.color,
  colorEtc: r.color_etc || '',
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
  catEtc: r.cat_etc || '',
  color: r.color,
  colorEtc: r.color_etc || '',
  anyColor: r.any_color,
  place: r.place,
  lostLat: r.lost_lat ?? null,
  lostLng: r.lost_lng ?? null,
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

// 대화: 내가 주운 분(finder)인지 찾는 분(asker)인지에 따라 읽음·상대 이름이 달라져요
const toConv = (r, me) => {
  const role = r.finder === me ? 'finder' : 'asker';
  const readAt = ms(role === 'finder' ? r.finder_read_at : r.asker_read_at);
  return {
    id: r.id,
    itemId: r.item_id,
    item: r.items ? toItem(r.items) : null,
    role,
    lastText: r.last_text || '',
    lastAt: ms(r.last_at),
    unread: !!r.last_text && r.last_sender !== me && ms(r.last_at) > readAt,
    blocked: !!r.blocked_by,
    blockedByMe: r.blocked_by === me,
    leftByMe: !!(role === 'finder' ? r.finder_left_at : r.asker_left_at),
    otherLeft: !!(role === 'finder' ? r.asker_left_at : r.finder_left_at),
    createdAt: ms(r.created_at),
  };
};

const toMsg = (r) => ({ id: r.id, convId: r.conv_id, sender: r.sender, body: r.body || '', photoPath: r.photo_path, createdAt: ms(r.created_at) });

function check({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// 새로 생긴 칸(기타 직접 입력, 잃어버린 곳 핀)을 넣어 저장해요.
// 서버에 아직 그 칸이 없으면(업데이트 SQL을 안 돌렸으면) 그 칸만 빼고 다시 저장해요.
async function insertWithExtras(sb, table, row, extras) {
  const clean = Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== null && v !== '' && v !== undefined));
  let res = await sb
    .from(table)
    .insert({ ...row, ...clean })
    .select('id')
    .single();
  if (res.error && Object.keys(clean).length && /column|schema cache/i.test(res.error.message)) {
    console.warn('서버에 새 칸이 아직 없어요. supabase/update-2026-12-05.sql 을 실행해 주세요.', res.error.message);
    res = await sb.from(table).insert(row).select('id').single();
  }
  return check(res);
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
    // 회원 탈퇴: 사진 파일을 먼저 지우고(실패해도 계속), 계정을 지우면 글·대화·알림이 같이 지워져요
    async deleteAccount() {
      const paths = check(await sb.rpc('my_photo_paths')) || {};
      for (const bucket of ['items', 'claims', 'messages']) {
        const list = paths[bucket] || [];
        if (list.length)
          await sb.storage
            .from(bucket)
            .remove(list)
            .catch(() => {});
      }
      check(await sb.rpc('delete_account'));
      await sb.auth.signOut({ scope: 'local' }).catch(() => {});
      user = null;
    },

    async fetchItems() {
      const since = new Date(Date.now() - 30 * DAY).toISOString();
      const rows = check(await sb.from('items').select('*').in('status', ['open', 'done']).gte('created_at', since).order('created_at', { ascending: false }).limit(500));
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
      const r = await insertWithExtras(
        sb,
        'items',
        {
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
        },
        { cat_etc: d.catEtc, color_etc: d.colorEtc },
      );
      return r.id;
    },
    async deleteItem(item) {
      check(await sb.from('items').delete().eq('id', item.id));
      if (item.photoPath) await sb.storage.from('items').remove([item.photoPath]);
    },

    async addLost(d) {
      const r = await insertWithExtras(
        sb,
        'lost',
        { category: d.category, color: d.color, any_color: !!d.anyColor, place: d.place || null, lost_on: d.lostOn || null, memo: d.memo || null },
        { cat_etc: d.catEtc, color_etc: d.colorEtc, lost_lat: d.lostLat, lost_lng: d.lostLng },
      );
      return r.id;
    },
    async fetchMyLost() {
      if (!me()) return [];
      return check(await sb.from('lost').select('*').eq('owner', me()).order('created_at', { ascending: false })).map(toLost);
    },
    async updateLost(id, d) {
      check(
        await sb
          .from('lost')
          .update({
            category: d.category,
            cat_etc: d.catEtc || null,
            color: d.color,
            color_etc: d.colorEtc || null,
            any_color: !!d.anyColor,
            place: d.place || null,
            lost_lat: d.lostLat ?? null,
            lost_lng: d.lostLng ?? null,
            lost_on: d.lostOn || null,
            memo: d.memo || null,
          })
          .eq('id', id),
      );
    },
    async deleteLost(id) {
      check(await sb.from('lost').delete().eq('id', id));
    },
    // 찾았어요 스위치: 켜면 알림을 끄고(closed), 끄면 다시 알림을 받아요(open)
    async setLostFound(id, found) {
      check(
        await sb
          .from('lost')
          .update({ status: found ? 'closed' : 'open' })
          .eq('id', id),
      );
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
      const rows = check(await sb.from('claims').select('*, items!inner(*)').eq('items.owner', me()).eq('status', 'pending').order('created_at', { ascending: false }));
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

    // ── 개인 메시지 ──
    async startConversation(itemId) {
      return check(await sb.rpc('start_conversation', { p_item: itemId }));
    },
    async fetchConversations() {
      if (!me()) return [];
      const rows = check(await sb.from('conversations').select('*, items(*)').order('last_at', { ascending: false }).limit(200));
      return rows.map((r) => toConv(r, me())).filter((c) => !c.leftByMe);
    },
    async fetchConversation(id) {
      const r = check(await sb.from('conversations').select('*, items(*)').eq('id', id).maybeSingle());
      return r ? toConv(r, me()) : null;
    },
    async fetchMessages(convId) {
      const rows = check(await sb.from('messages').select('*').eq('conv_id', convId).order('created_at', { ascending: true }).limit(500)).map(toMsg);
      const paths = rows.filter((m) => m.photoPath).map((m) => m.photoPath);
      if (paths.length) {
        const { data } = await sb.storage.from('messages').createSignedUrls(paths, 60 * 60);
        const url = Object.fromEntries((data || []).map((d) => [d.path, d.signedUrl]));
        rows.forEach((m) => m.photoPath && (m.photoUrl = url[m.photoPath] || null));
      }
      return rows;
    },
    async sendMessage(convId, text, photo) {
      const path = photo ? await upload('messages', photo) : null;
      return check(await sb.rpc('send_message', { p_conv: convId, p_body: text || null, p_photo: path }));
    },
    async readConversation(convId) {
      await sb.rpc('read_conversation', { p_conv: convId });
    },
    async blockConversation(convId, reason) {
      check(await sb.rpc('block_conversation', { p_conv: convId, p_reason: reason || null }));
    },
    // 대화 나가기: 내 목록에서 사라지고, 상대는 더 보낼 수 없어요 (둘 다 나가면 완전히 지워져요)
    async leaveConversation(convId) {
      check(await sb.rpc('leave_conversation', { p_conv: convId }));
    },
    // 이 대화에 새 메시지가 오면 cb를 불러요 (실시간)
    subscribeConversation(convId, cb) {
      const ch = sb
        .channel('conv-' + convId + '-' + randomId())
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `conv_id=eq.${convId}` }, cb)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversations', filter: `id=eq.${convId}` }, cb)
        .subscribe();
      return () => sb.removeChannel(ch);
    },

    // 새 물건·알림이 생기면 cb를 불러요 (실시간)
    subscribe(cb) {
      const ch = sb
        .channel('changes-' + randomId())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, cb)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'conversations' }, cb)
        .subscribe();
      return () => sb.removeChannel(ch);
    },
  };
}
