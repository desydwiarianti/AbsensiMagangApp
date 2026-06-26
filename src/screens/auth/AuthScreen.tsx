import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  Image, Alert, Animated, Dimensions, StatusBar,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── Tipe Data 
type RootStackParamList = { Home: undefined };
type NavigationProp     = NativeStackNavigationProp<RootStackParamList>;

// ─── Konstanta ────────────────────────────────────────────────────────────────
const { width, height } = Dimensions.get('window');

// ─── Palet Warna ─────────────────────────────────────────────────────────────
const BLUE_DEEP   = '#0B4F8A';
const BLUE_MID    = '#1A72C7';
const BLUE_SOFT   = '#D6E9FA';
const ORANGE      = '#FF8C00';
const ORANGE_SOFT = '#FFF1DC';
const WHITE       = '#FFFFFF';
const GRAY_TEXT   = '#8896A5';
const GRAY_BG     = '#F4F7FB';
const GRAY_BORDER = '#DDE4EE';
const DARK_TEXT   = '#12233A';

// ─── Komponen Utama ───────────────────────────────────────────────────────────
export default function AuthScreen() {
  const [mode,         setMode]         = useState<'login' | 'signup'>('login');
  const [name,         setName]         = useState('');
  const [email,        setEmail]        = useState('');
  const [password,     setPassword]     = useState('');
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const { isLoggedIn, login, signup } = useAuth();
  const navigation = useNavigation<NavigationProp>();
  const insets     = useSafeAreaInsets();

  // ── Animasi ─────────────────────────────────────────────────────────────────
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]).start();
  }, []);

  // ── Aksi: Submit Form ────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    if (mode === 'login') {
      if (!email || !password) return Alert.alert('Oops!', 'Email dan password wajib diisi.');
      await login(email, password);
    } else {
      if (!name || !email || !password) return Alert.alert('Oops!', 'Semua field wajib diisi.');
      await signup(name, email, password);
    }
  };

  // ── Aksi: Ganti Mode Login/Daftar ───────────────────────────────────────────
  const switchMode = () => {
    setMode(m => (m === 'login' ? 'signup' : 'login'));
    setName('');
    setEmail('');
    setPassword('');
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      {/* Dekorasi Latar */}
      <View style={styles.blobTopRight} />
      <View style={styles.blobBottomLeft} />

      <Animated.View
        style={[
          styles.inner,
          { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 },
          { opacity: fadeAnim, transform: [{ translateY: slideAnim }] },
        ]}
      >
        {/* ── Blok Brand ── */}
        <View style={styles.brandBlock}>
          <View style={styles.logoWrapper}>
            <Image
              source={require('../../../assets/images/LogoTPS.png')}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.appName}>MyTPS</Text>
          <Text style={styles.appTagline}>Absensi Magang</Text>
          <Text style={styles.appTagline}>PT Pelindo Terminal Petikemas Surabaya</Text>
        </View>

        {/* ── Kartu Form ── */}
        <View style={styles.card}>

          {/* Tab Login / Daftar */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
              onPress={() => mode !== 'login' && switchMode()}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabBtnText, mode === 'login' && styles.tabBtnTextActive]}>Masuk</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tabBtn, mode === 'signup' && styles.tabBtnActive]}
              onPress={() => mode !== 'signup' && switchMode()}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabBtnText, mode === 'signup' && styles.tabBtnTextActive]}>Daftar</Text>
            </TouchableOpacity>
          </View>

          {/* Field: Nama (hanya mode Daftar) */}
          {mode === 'signup' && (
            <View style={[styles.inputWrap, focusedField === 'name' && styles.inputWrapFocused]}>
              <Text style={styles.inputLabel}>Nama Lengkap</Text>
              <TextInput
                style={styles.input}
                placeholder="Contoh: Desy Dwi"
                placeholderTextColor={GRAY_TEXT}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
                returnKeyType="next"
              />
            </View>
          )}

          {/* Field: Email */}
          <View style={[styles.inputWrap, focusedField === 'email' && styles.inputWrapFocused]}>
            <Text style={styles.inputLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="desydwi@gmail.com"
              placeholderTextColor={GRAY_TEXT}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
              returnKeyType="next"
            />
          </View>

          {/* Field: Password */}
          <View style={[styles.inputWrap, focusedField === 'pass' && styles.inputWrapFocused]}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Minimal 8 karakter"
              placeholderTextColor={GRAY_TEXT}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              onFocus={() => setFocusedField('pass')}
              onBlur={() => setFocusedField(null)}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
            />
          </View>

          {/* Tombol Submit */}
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} activeOpacity={0.85}>
            <Text style={styles.submitBtnText}>
              {mode === 'login' ? 'Masuk Sekarang' : 'Buat Akun'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Footer ── */}
        <Text style={styles.footerNote}>
          Aplikasi resmi · PT Pelindo Terminal Petikemas
        </Text>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: WHITE },

  // Dekorasi Latar
  blobTopRight: {
    position: 'absolute',
    top: -60, right: -60,
    width: 220, height: 220,
    borderRadius: 110,
    backgroundColor: BLUE_SOFT,
    opacity: 0.55,
  },
  blobBottomLeft: {
    position: 'absolute',
    bottom: -80, left: -80,
    width: 260, height: 260,
    borderRadius: 130,
    backgroundColor: ORANGE_SOFT,
    opacity: 0.6,
  },

  inner: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
  },

  // Blok Brand
  brandBlock: { alignItems: 'center', paddingTop: 12 },
  logoWrapper: {
    width: 88, height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    marginBottom: 14,
  },
  logoImage  : { width: 180, height: 180 },
  appName    : { fontSize: 30, fontWeight: '800', color: BLUE_DEEP, letterSpacing: -0.5, marginBottom: 4 },
  appTagline : { fontSize: 13, color: GRAY_TEXT, textAlign: 'center', letterSpacing: 0.2 },

  // Kartu Form
  card: {
    backgroundColor: WHITE,
    borderRadius: 28,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 6,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },

  // Tab Login/Daftar
  tabRow          : { flexDirection: 'row', backgroundColor: GRAY_BG, borderRadius: 14, padding: 4, marginBottom: 24 },
  tabBtn          : { flex: 1, paddingVertical: 10, borderRadius: 11, alignItems: 'center' },
  tabBtnActive    : { backgroundColor: WHITE, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
  tabBtnText      : { fontSize: 14, fontWeight: '500', color: GRAY_TEXT },
  tabBtnTextActive: { color: BLUE_DEEP, fontWeight: '700' },

  // Input Field
  inputWrap       : { marginBottom: 16, borderWidth: 1.5, borderColor: GRAY_BORDER, borderRadius: 14, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, backgroundColor: GRAY_BG },
  inputWrapFocused: { borderColor: BLUE_MID, backgroundColor: WHITE },
  inputLabel      : { fontSize: 11, fontWeight: '600', color: GRAY_TEXT, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  input           : { fontSize: 15, color: DARK_TEXT, paddingVertical: 4 },

  // Tombol Submit
  submitBtn    : { marginTop: 8, backgroundColor: ORANGE, borderRadius: 14, paddingVertical: 16, alignItems: 'center', shadowColor: ORANGE, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.3, shadowRadius: 12, elevation: 5 },
  submitBtnText: { color: WHITE, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  // Footer
  footerNote: { textAlign: 'center', fontSize: 12, color: GRAY_TEXT, letterSpacing: 0.2, paddingBottom: 4 },
});