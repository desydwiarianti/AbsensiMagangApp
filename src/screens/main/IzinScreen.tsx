import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  StatusBar, ScrollView, TextInput, Alert, Animated, Platform,
} from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';

// ─── Konstanta ────────────────────────────────────────────────────────────────
const BASE_URL = 'http://172.20.10.2:3001';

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
const GREEN       = '#22B07D';
const GREEN_SOFT  = '#E0F7EF';
const RED_SOFT    = '#FEE9E9';
const RED         = '#E25454';
const YELLOW      = '#F59E0B';
const YELLOW_SOFT = '#FEF3C7';

// ─── Konstanta: Pilihan Jenis Izin ───────────────────────────────────────────
const JENIS_IZIN = ['Sakit', 'Keperluan Keluarga', 'Lainnya'];

// ─── Utilitas: Format Tanggal ─────────────────────────────────────────────────
const toApiDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const toDisplayDate = (d: Date) =>
  d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

// ─── Komponen Utama ───────────────────────────────────────────────────────────
export default function IzinScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const { token }  = useAuth();

  // ── Animasi ─────────────────────────────────────────────────────────────────
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  // ── State: Form Pengajuan ────────────────────────────────────────────────────
  const [jenis,      setJenis]      = useState('');
  const [tanggal,    setTanggal]    = useState<Date | null>(null);
  const [showPicker, setShowPicker] = useState(false);
  const [keterangan, setKeterangan] = useState('');
  const [loading,    setLoading]    = useState(false);

  // ── State: Riwayat Izin ──────────────────────────────────────────────────────
  const [riwayatIzin, setRiwayatIzin] = useState<any[]>([]);

  // ── Fetch Riwayat setiap Screen Dibuka ──────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      fetchIzin();
    }, [token])
  );

  // ── API: Fetch Riwayat Izin ──────────────────────────────────────────────────
  const fetchIzin = async () => {
    try {
      const res  = await fetch(`${BASE_URL}/izin`, { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json();
      setRiwayatIzin(data);
    } catch (err) {
      console.log('fetchIzin error:', err);
    }
  };

  // ── Handler: Perubahan Tanggal ───────────────────────────────────────────────
  const onDateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowPicker(false);
    if (event.type === 'set' && selected) setTanggal(selected);
  };

  // ── API: Submit Pengajuan Izin ───────────────────────────────────────────────
  const handleSubmit = async () => {
    if (!jenis) {
      Alert.alert('Perhatian', 'Pilih jenis izin terlebih dahulu');
      return;
    }
    if (!tanggal) {
      Alert.alert('Perhatian', 'Tanggal izin wajib dipilih');
      return;
    }

    setLoading(true);
    try {
      const res  = await fetch(`${BASE_URL}/izin`, {
        method : 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body   : JSON.stringify({ jenis, tanggal: toApiDate(tanggal), keterangan }),
      });
      const data = await res.json();
      if (!res.ok) {
        Alert.alert('Gagal', data.message ?? 'Terjadi kesalahan');
        return;
      }
      Alert.alert('Berhasil ✅', 'Pengajuan izin berhasil dikirim');
      setJenis('');
      setTanggal(null);
      setKeterangan('');
      fetchIzin();
    } catch {
      Alert.alert('Error', 'Tidak bisa terhubung ke server');
    } finally {
      setLoading(false);
    }
  };

  // ── Utilitas: Warna Status Badge ─────────────────────────────────────────────
  const statusColor = (status: string) => {
    if (status === 'Disetujui') return GREEN;
    if (status === 'Ditolak')   return RED;
    return YELLOW;
  };

  const statusBg = (status: string) => {
    if (status === 'Disetujui') return GREEN_SOFT;
    if (status === 'Ditolak')   return RED_SOFT;
    return YELLOW_SOFT;
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />
      <View style={styles.blobTop} />

      <Animated.View style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.75}>
            <Text style={styles.backBtnText}>← Kembali</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Pengajuan Izin</Text>
          <View style={{ width: 88 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

          {/* ── Kartu Form ── */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.cardIconWrap}>
                <Text style={styles.cardIcon}>📋</Text>
              </View>
              <Text style={styles.cardTitle}>Form Izin</Text>
            </View>

            {/* Pilih Jenis Izin */}
            <Text style={styles.fieldLabel}>Jenis Izin <Text style={{ color: RED }}>*</Text></Text>
            <View style={styles.jenisRow}>
              {JENIS_IZIN.map((j) => (
                <TouchableOpacity
                  key={j}
                  style={[styles.jenisChip, jenis === j && styles.jenisChipActive]}
                  onPress={() => setJenis(j)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.jenisChipText, jenis === j && styles.jenisChipTextActive]}>{j}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Pilih Tanggal */}
            <Text style={styles.fieldLabel}>Tanggal Izin <Text style={{ color: RED }}>*</Text></Text>
            <TouchableOpacity
              style={[styles.dateTrigger, tanggal ? styles.dateTriggerFilled : null]}
              onPress={() => setShowPicker(true)}
              activeOpacity={0.8}
            >
              <Text style={styles.dateIcon}>📅</Text>
              <Text style={[styles.dateTriggerText, !tanggal && { color: GRAY_TEXT }]}>
                {tanggal ? toDisplayDate(tanggal) : 'Pilih tanggal izin'}
              </Text>
              {tanggal && (
                <TouchableOpacity onPress={() => setTanggal(null)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Text style={styles.dateClear}>✕</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>

            {/* Date Picker (iOS: inline, Android: dialog) */}
            {showPicker && (
              <DateTimePicker
                value={tanggal ?? new Date()}
                mode="date"
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                onChange={onDateChange}
                minimumDate={new Date(2020, 0, 1)}
                maximumDate={new Date(2030, 11, 31)}
                locale="id-ID"
              />
            )}
            {/* Tombol konfirmasi iOS */}
            {showPicker && Platform.OS === 'ios' && (
              <TouchableOpacity style={styles.iosDoneBtn} onPress={() => setShowPicker(false)}>
                <Text style={styles.iosDoneBtnText}>Selesai</Text>
              </TouchableOpacity>
            )}

            {/* Keterangan */}
            <Text style={[styles.fieldLabel, { marginTop: 4 }]}>Keterangan</Text>
            <TextInput
              style={[styles.input, styles.inputMultiline]}
              value={keterangan}
              onChangeText={setKeterangan}
              placeholder="Tuliskan keterangan izin (opsional)"
              placeholderTextColor={GRAY_TEXT}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />

            {/* Tombol Submit */}
            <TouchableOpacity
              style={[styles.submitBtn, loading && { opacity: 0.7 }]}
              onPress={handleSubmit}
              activeOpacity={0.85}
              disabled={loading}
            >
              <Text style={styles.submitBtnText}>{loading ? 'Mengirim...' : 'Ajukan Izin'}</Text>
            </TouchableOpacity>
          </View>

          {/* ── Kartu Riwayat Izin ── */}
          <View style={[styles.card, { marginBottom: 0 }]}>
            <View style={styles.cardHeader}>
              <View style={styles.cardIconWrap}>
                <Text style={styles.cardIcon}>🗂️</Text>
              </View>
              <Text style={styles.cardTitle}>Riwayat Izin</Text>
            </View>

            {riwayatIzin.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada pengajuan izin</Text>
            ) : (
              riwayatIzin.map((item, i) => (
                <View key={i} style={styles.riwayatRow}>
                  <View style={styles.riwayatLeft}>
                    <Text style={styles.riwayatJenis}>{item.jenis}</Text>
                    <Text style={styles.riwayatTanggal}>
                      {new Date(item.tanggal).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                    </Text>
                    {item.keterangan ? (
                      <Text style={styles.riwayatKeterangan} numberOfLines={2}>{item.keterangan}</Text>
                    ) : null}
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: statusBg(item.status) }]}>
                    <Text style={[styles.statusText, { color: statusColor(item.status) }]}>{item.status}</Text>
                  </View>
                </View>
              ))
            )}
          </View>

        </ScrollView>
      </Animated.View>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root   : { flex: 1, backgroundColor: WHITE },
  blobTop: { position: 'absolute', top: -50, right: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: BLUE_SOFT, opacity: 0.4 },
  inner  : { flex: 1, paddingHorizontal: 18 },

  // Header
  header      : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, marginBottom: 4 },
  backBtn     : { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: GRAY_BORDER, width: 88 },
  backBtnText : { fontSize: 12, fontWeight: '600', color: GRAY_TEXT },
  headerTitle : { fontSize: 18, fontWeight: '800', color: DARK_TEXT, letterSpacing: -0.3 },

  // Kartu
  card        : { backgroundColor: GRAY_BG, borderRadius: 20, borderWidth: 1, borderColor: GRAY_BORDER, padding: 16, marginBottom: 14 },
  cardHeader  : { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  cardIconWrap: { width: 34, height: 34, borderRadius: 10, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: GRAY_BORDER },
  cardIcon    : { fontSize: 18 },
  cardTitle   : { fontSize: 15, fontWeight: '700', color: DARK_TEXT },

  // Field
  fieldLabel: { fontSize: 13, fontWeight: '600', color: DARK_TEXT, marginBottom: 8 },

  // Chip Jenis Izin
  jenisRow           : { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  jenisChip          : { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: WHITE, borderWidth: 1.5, borderColor: GRAY_BORDER },
  jenisChipActive    : { backgroundColor: BLUE_DEEP, borderColor: BLUE_DEEP },
  jenisChipText      : { fontSize: 13, fontWeight: '600', color: GRAY_TEXT },
  jenisChipTextActive: { color: WHITE },

  // Date Picker Trigger
  dateTrigger      : { flexDirection: 'row', alignItems: 'center', backgroundColor: WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_BORDER, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 16, gap: 8 },
  dateTriggerFilled: { borderColor: BLUE_MID },
  dateIcon         : { fontSize: 16 },
  dateTriggerText  : { flex: 1, fontSize: 13, fontWeight: '500', color: DARK_TEXT },
  dateClear        : { fontSize: 12, color: GRAY_TEXT, paddingLeft: 4 },

  // Tombol Konfirmasi iOS
  iosDoneBtn    : { alignSelf: 'flex-end', marginBottom: 12, paddingHorizontal: 20, paddingVertical: 8, backgroundColor: BLUE_DEEP, borderRadius: 10 },
  iosDoneBtnText: { color: WHITE, fontSize: 13, fontWeight: '700' },

  // Input Teks
  input         : { backgroundColor: WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_BORDER, paddingHorizontal: 14, paddingVertical: 11, fontSize: 13, color: DARK_TEXT, marginBottom: 16 },
  inputMultiline: { height: 100, paddingTop: 11 },

  // Tombol Submit
  submitBtn    : { backgroundColor: BLUE_DEEP, borderRadius: 14, paddingVertical: 14, alignItems: 'center', shadowColor: BLUE_DEEP, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  submitBtnText: { color: WHITE, fontSize: 14, fontWeight: '700' },

  // Empty State
  emptyText: { textAlign: 'center', fontSize: 13, color: GRAY_TEXT, paddingVertical: 16 },

  // Riwayat Izin
  riwayatRow       : { backgroundColor: WHITE, borderRadius: 14, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: GRAY_BORDER, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  riwayatLeft      : { flex: 1, marginRight: 10 },
  riwayatJenis     : { fontSize: 13, fontWeight: '700', color: DARK_TEXT, marginBottom: 2 },
  riwayatTanggal   : { fontSize: 12, color: GRAY_TEXT, marginBottom: 2 },
  riwayatKeterangan: { fontSize: 11, color: GRAY_TEXT },

  // Status Badge
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  statusText : { fontSize: 11, fontWeight: '700' },
});