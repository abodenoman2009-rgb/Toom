import React, { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

interface ChatItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [screen, setScreen] = useState<'login' | 'register' | 'verify' | 'chat'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [draft, setDraft] = useState('');
  const [status, setStatus] = useState('جاهز للمحادثة');
  const [autoSpeak, setAutoSpeak] = useState(true);

  const headers = (): Record<string, string> => ({
    'Content-Type': 'application/json',
    'X-Requested-With': 'RafiqMobile',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  });

  const handleRegister = async () => {
    setAuthNotice(null);
    const res = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email: email.trim(), password, uiLanguage: 'ar' }),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      setAuthNotice(data.error || 'تعذر التسجيل');
      return;
    }
    setScreen('verify');
  };

  const handleVerifyOtp = async () => {
    setAuthNotice(null);
    const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email: email.trim(), otp: otp.trim(), deviceName: 'Expo Mobile' }),
    });
    const data = (await res.json()) as { accessToken?: string; error?: string };
    if (!res.ok || !data.accessToken) {
      setAuthNotice(data.error || 'رمز التحقق غير صحيح');
      return;
    }
    setToken(data.accessToken);
    setScreen('chat');
  };

  const handleLogin = async () => {
    setAuthNotice(null);
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ email: email.trim(), password, deviceName: 'Expo Mobile' }),
    });
    const data = (await res.json()) as { accessToken?: string; error?: string; errorCode?: string };
    if (!res.ok || !data.accessToken) {
      if (data.errorCode === 'EMAIL_NOT_VERIFIED') {
        setScreen('verify');
      }
      setAuthNotice(data.error || 'بيانات الدخول غير صحيحة');
      return;
    }
    setToken(data.accessToken);
    setScreen('chat');
  };

  const sendMessage = async () => {
    const trimmed = draft.trim();
    if (!trimmed || !token) return;
    setDraft('');

    const userMsg: ChatItem = { id: `${Date.now()}_u`, role: 'user', content: trimmed };
    setMessages((prev) => [...prev, userMsg]);
    setStatus('يفكر في الرد...');

    try {
      const response = await fetch(`${API_BASE}/api/chat/stream`, {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify({
          conversationId,
          message: trimmed,
          modality: 'text',
          preferredLanguage: 'ar',
        }),
      });
      if (response.status === 429) {
        setStatus('وصلت الحصة المجانية اليومية للحد الأقصى.');
        return;
      }

      const raw = await response.text();
      let fullReply = '';
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data:')) continue;
        const ev = JSON.parse(line.slice(5).trim()) as {
          type: string;
          text?: string;
          conversationId?: string;
        };
        if (ev.type === 'meta' && ev.conversationId) {
          setConversationId(ev.conversationId);
        } else if (ev.type === 'delta' && ev.text) {
          fullReply += ev.text;
        }
      }

      if (fullReply) {
        setMessages((prev) => [
          ...prev,
          { id: `${Date.now()}_a`, role: 'assistant', content: fullReply },
        ]);
        if (autoSpeak) {
          Speech.stop();
          Speech.speak(fullReply, { language: 'ar-SA', rate: 1.0 });
        }
      }
      setStatus('جاهز للمحادثة');
    } catch {
      setStatus('تعذر الاتصال بالخادم');
    }
  };

  const checkMicCapability = async () => {
    const permission = await Audio.requestPermissionsAsync();
    if (!permission.granted) {
      setStatus('يرجى السماح بإذن الميكروفون');
      return;
    }
    setStatus('تم منح إذن الميكروفون. في Expo Go المجاني استخدم الإدخال النصي أو لوحة إملاء النظام + قراءة Expo Speech المجانية.');
  };

  if (screen !== 'chat') {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.authBox}>
          <Text style={styles.title}>Rafiq AI – رفيقي الذكي</Text>
          <Text style={styles.subtitle}>الخطة المجانية 100% · حساب موثق + صوت الجهاز</Text>
          {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}

          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="البريد الإلكتروني"
            placeholderTextColor="#94A3B8"
            autoCapitalize="none"
            style={styles.input}
          />

          {screen === 'verify' ? (
            <>
              <TextInput
                value={otp}
                onChangeText={setOtp}
                placeholder="رمز التحقق (6 أرقام)"
                placeholderTextColor="#94A3B8"
                keyboardType="number-pad"
                style={styles.input}
              />
              <TouchableOpacity onPress={handleVerifyOtp} style={styles.sendBtn}>
                <Text style={styles.btnText}>تفعيل الحساب</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="كلمة المرور"
                placeholderTextColor="#94A3B8"
                secureTextEntry
                style={styles.input}
              />
              <TouchableOpacity
                onPress={screen === 'login' ? handleLogin : handleRegister}
                style={styles.sendBtn}
              >
                <Text style={styles.btnText}>
                  {screen === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب مجاني'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setScreen(screen === 'login' ? 'register' : 'login')}
                style={styles.linkBtn}
              >
                <Text style={styles.linkText}>
                  {screen === 'login' ? 'حساب جديد؟ سجّل الآن' : 'لديك حساب؟ تسجيل الدخول'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>Rafiq AI – رفيقي الذكي</Text>
        <Text style={styles.status}>{status}</Text>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        {messages.map((m) => (
          <View
            key={m.id}
            style={[styles.bubble, m.role === 'user' ? styles.userBubble : styles.assistantBubble]}
          >
            <Text style={styles.bubbleText}>{m.content}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.composer}>
        <TouchableOpacity onPress={checkMicCapability} style={styles.voiceBtn}>
          <Text style={styles.btnText}>مايك</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            Speech.stop();
            setAutoSpeak((v) => !v);
          }}
          style={styles.voiceBtn}
        >
          <Text style={styles.btnText}>{autoSpeak ? 'صوت: يعمل' : 'صوت: صامت'}</Text>
        </TouchableOpacity>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="اكتب رسالتك..."
          placeholderTextColor="#94A3B8"
          style={styles.inputInline}
        />
        <TouchableOpacity onPress={sendMessage} style={styles.sendBtnInline}>
          <Text style={styles.btnText}>إرسال</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#090D16', justifyContent: 'center' },
  authBox: { padding: 24, gap: 12 },
  subtitle: { color: '#94A3B8', fontSize: 13, textAlign: 'right', marginBottom: 8 },
  notice: { color: '#FCA5A5', fontSize: 13, textAlign: 'right' },
  header: { padding: 16, borderBottomWidth: 1, borderBottomColor: '#1E293B' },
  title: { color: '#F8FAFC', fontSize: 20, fontWeight: '700', textAlign: 'right' },
  status: { color: '#818CF8', fontSize: 13, marginTop: 4, textAlign: 'right' },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10 },
  bubble: { padding: 12, borderRadius: 14, maxWidth: '85%' },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#4F46E5' },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: '#101726', borderWidth: 1, borderColor: '#1E293B' },
  bubbleText: { color: '#F8FAFC', fontSize: 15, lineHeight: 22, textAlign: 'right' },
  composer: { flexDirection: 'row', padding: 12, gap: 6, borderTopWidth: 1, borderTopColor: '#1E293B' },
  input: { backgroundColor: '#101726', color: '#F8FAFC', borderRadius: 12, paddingHorizontal: 14, minHeight: 46, textAlign: 'right', borderWidth: 1, borderColor: '#1E293B' },
  inputInline: { flex: 1, backgroundColor: '#101726', color: '#F8FAFC', borderRadius: 12, paddingHorizontal: 12, minHeight: 44, textAlign: 'right' },
  voiceBtn: { backgroundColor: '#1E293B', paddingHorizontal: 10, justifyContent: 'center', borderRadius: 12 },
  sendBtn: { backgroundColor: '#4F46E5', minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: 12 },
  sendBtnInline: { backgroundColor: '#4F46E5', paddingHorizontal: 14, justifyContent: 'center', borderRadius: 12 },
  btnText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  linkBtn: { paddingVertical: 8, alignItems: 'center' },
  linkText: { color: '#818CF8', fontSize: 13 },
});
