// 로그인: 한동대 이메일 → 메일로 온 숫자 코드 입력

import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useApp } from '../AppContext';
import { SCHOOL_DOMAIN } from '../config';
import { Bottom, Btn, Header, Ionicons, Note } from '../components/ui';
import { C } from '../theme';

export default function LoginScreen({ reason }) {
  const { store, nav, toast, refresh } = useApp();
  const [id, setId] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email'); // email → code
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const codeRef = useRef(null);
  const demo = store.mode === 'local';

  const clean = id.trim().toLowerCase().replace(/@.*$/, '');
  const email = `${clean}@${SCHOOL_DOMAIN}`;
  const validId = /^[a-z0-9._-]{2,}$/.test(clean);

  const sendCode = async () => {
    if (!validId) return setErr('학교 이메일 아이디를 확인해 주세요.');
    setBusy(true);
    setErr('');
    try {
      await store.sendCode(email);
      setStep('code');
      setTimeout(() => codeRef.current?.focus(), 200);
    } catch (e) {
      setErr(/rate|security|seconds/i.test(e.message) ? '잠시 후에 다시 시도해 주세요. (너무 자주 요청했어요)' : '코드를 보내지 못했어요. 잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    if (!/^\d{6,8}$/.test(code.trim())) return setErr('메일로 받은 숫자 코드를 입력해 주세요.');
    setBusy(true);
    setErr('');
    try {
      await store.verifyCode(email, code.trim());
      await refresh();
      toast('로그인했어요');
      nav.back();
    } catch {
      setErr('코드가 맞지 않거나 시간이 지났어요. 다시 확인해 주세요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="학생 인증" onBack={step === 'code' ? () => (setStep('email'), setCode(''), setErr('')) : nav.back} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={s.ico}>
          <Ionicons name={step === 'email' ? 'school-outline' : 'mail-open-outline'} size={30} color={C.brand} />
        </View>
        {step === 'email' ? (
          <>
            <Text style={s.t}>한동대 이메일로 시작해요</Text>
            <Text style={s.b}>{reason || '물건을 등록하거나 알림을 받으려면 학생 인증이 필요해요.'}</Text>
            <View style={s.emailRow}>
              <TextInput
                value={id}
                onChangeText={(t) => {
                  setId(t);
                  setErr('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                autoComplete="email"
                placeholder="학교 이메일 아이디"
                placeholderTextColor={C.muted}
                returnKeyType="next"
                onSubmitEditing={sendCode}
                style={s.emailInput}
              />
              <Text style={s.domain}>@{SCHOOL_DOMAIN}</Text>
            </View>
          </>
        ) : (
          <>
            <Text style={s.t}>메일로 받은 코드를 입력해 주세요</Text>
            <Text style={s.b}>
              <Text style={{ fontWeight: '700', color: C.ink }}>{email}</Text>
              {'\n'}로 숫자 코드를 보냈어요. 메일이 안 보이면 스팸함도 확인해 주세요.
            </Text>
            <TextInput
              ref={codeRef}
              value={code}
              onChangeText={(t) => {
                setCode(t.replace(/\D/g, ''));
                setErr('');
              }}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={8}
              placeholder="숫자 코드"
              placeholderTextColor={C.muted}
              onSubmitEditing={verify}
              style={s.code}
            />
            <Btn kind="ghost" small label="코드 다시 받기" onPress={sendCode} disabled={busy} style={{ alignSelf: 'center', marginTop: 12 }} />
          </>
        )}
        {demo ? <Note icon="flask-outline" text="체험 모드예요. 메일은 가지 않고, 숫자 6자리 아무거나 넣으면 로그인돼요." /> : null}
      </ScrollView>
      <Bottom>
        {err ? <Text style={s.err}>{err}</Text> : null}
        {step === 'email' ? (
          <Btn label="인증 코드 받기" onPress={sendCode} loading={busy} off={!validId} />
        ) : (
          <Btn label="확인" onPress={verify} loading={busy} off={code.length < 6} />
        )}
      </Bottom>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  ico: { width: 62, height: 62, borderRadius: 31, backgroundColor: C.brandWeak, alignItems: 'center', justifyContent: 'center', marginTop: 16, marginBottom: 16 },
  t: { fontSize: 21, fontWeight: '800', color: C.ink },
  b: { fontSize: 14.5, color: C.ink2, marginTop: 8, lineHeight: 21 },
  emailRow: { flexDirection: 'row', alignItems: 'center', marginTop: 22, backgroundColor: '#fff', borderRadius: 14, borderWidth: 2, borderColor: C.brand, paddingHorizontal: 14, height: 56 },
  emailInput: { flex: 1, fontSize: 16.5, color: C.ink, height: '100%' },
  domain: { fontSize: 15.5, color: C.ink2, fontWeight: '600' },
  code: { marginTop: 22, height: 60, borderRadius: 14, borderWidth: 2, borderColor: C.brand, backgroundColor: '#fff', fontSize: 26, letterSpacing: 8, textAlign: 'center', fontWeight: '800', color: C.ink },
  err: { color: C.danger, fontSize: 14, fontWeight: '600', marginBottom: 8, textAlign: 'center' },
});
