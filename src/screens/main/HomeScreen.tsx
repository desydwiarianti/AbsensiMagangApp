import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Image,
  Animated, Dimensions, StatusBar, ScrollView,
  TextInput, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Modal from 'react-native-modal';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../App';

// ─── Konstanta ────────────────────────────────────────────────────────────────
const { width } = Dimensions.get('window');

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

// ─── Tipe Data ────────────────────────────────────────────────────────────────
interface Profile {
  nim            : string;
  divisi         : string;
  periode_mulai  : string;
  periode_selesai: string;
}

type TabId = 'absen' | 'riwayat';

// ─── Konstanta: Daftar Bulan ──────────────────────────────────────────────────
const BULAN_LIST = [
  'Januari','Februari','Maret','April','Mei','Juni',
  'Juli','Agustus','September','Oktober','November','Desember',
];

// ─── Komponen Utama ───────────────────────────────────────────────────────────
export default function HomeScreen() {
  const { user, logout, token } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets     = useSafeAreaInsets();

  // ── State: Tab & Absen ──────────────────────────────────────────────────────
  const [activeTab,          setActiveTab]          = useState<TabId>('absen');
  const [checked,            setChecked]            = useState(false);
  const [attendanceHistory,  setAttendanceHistory]  = useState<any[]>([]);
  const [rawAttendance,      setRawAttendance]      = useState<any[]>([]);
  const [statHadir,          setStatHadir]          = useState(0);
  const [statIzin,           setStatIzin]           = useState(0);
  const [statPersen,         setStatPersen]         = useState('0%');

  // ── State: Filter Bulan ─────────────────────────────────────────────────────
  const now = new Date();
  const [selectedMonth,    setSelectedMonth]    = useState<number>(now.getMonth());
  const [selectedYear,     setSelectedYear]     = useState<number>(now.getFullYear());
  const [showMonthPicker,  setShowMonthPicker]  = useState(false);

  // ── State: Modal Profil ─────────────────────────────────────────────────────
  const [showProfil,   setShowProfil]   = useState(false);
  const [profile,      setProfile]      = useState<Profile>({ nim: '', divisi: '', periode_mulai: '', periode_selesai: '' });
  const [editMode,     setEditMode]     = useState(false);
  const [editProfile,  setEditProfile]  = useState<Profile>({ nim: '', divisi: '', periode_mulai: '', periode_selesai: '' });

  // ── State: Lokasi ───────────────────────────────────────────────────────────
  const [homeLocation, setHomeLocation] = useState('Memuat lokasi...');
  const [homeCoord,    setHomeCoord]    = useState('');

  // ── State: Date Picker (edit profil) ───────────────────────────────────────
  const [showPickerMulai,   setShowPickerMulai]   = useState(false);
  const [showPickerSelesai, setShowPickerSelesai] = useState(false);

  // ── State: Modal Detail Kehadiran ───────────────────────────────────────────
  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [showDetail,     setShowDetail]     = useState(false);

  // ── Animasi ─────────────────────────────────────────────────────────────────
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();
  }, []);

  // ── Effect: Ambil Lokasi ────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setHomeLocation('Izin lokasi ditolak'); return; }
      try {
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const geo = await Location.reverseGeocodeAsync({ latitude: loc.coords.latitude, longitude: loc.coords.longitude });
        if (geo.length > 0) {
          const g     = geo[0];
          const parts = [g.name, g.district, g.city].filter(Boolean);
          setHomeLocation(parts.join(', ') || 'Lokasi ditemukan');
        }
        const lat = loc.coords.latitude;
        const lng = loc.coords.longitude;
        setHomeCoord(`${Math.abs(lat).toFixed(4)}${lat < 0 ? '°S' : '°N'} · ${Math.abs(lng).toFixed(4)}${lng < 0 ? '°W' : '°E'}`);
      } catch { setHomeLocation('Gagal mendapat lokasi'); }
    })();
  }, []);

  // ── Effect: Fetch Data saat Screen Dibuka ───────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      fetchAttendance();
      fetchProfile();
    }, [token])
  );

  // ── Effect: Filter & Hitung Stat saat Bulan Berubah ────────────────────────
  useEffect(() => {
    filterByMonth(rawAttendance, selectedMonth, selectedYear);
    hitungStat(rawAttendance, selectedMonth, selectedYear);
  }, [selectedMonth, selectedYear, rawAttendance]);

  const dateStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  // ── Utilitas: Hitung Hari Kerja (Senin–Jumat) ──────────────────────────────
  const hitungHariKerja = (month: number, year: number): number => {
    const totalHari = new Date(year, month + 1, 0).getDate();
    let count = 0;
    for (let d = 1; d <= totalHari; d++) {
      const day = new Date(year, month, d).getDay();
      if (day !== 0 && day !== 6) count++;
    }
    return count;
  };

  // ── Utilitas: Hitung Statistik Kehadiran ───────────────────────────────────
  const hitungStat = (data: any[], month: number, year: number) => {
    const hariMasuk = new Set<string>();
    data.forEach((item: any) => {
      const itemDate = new Date(item.created_at);
      if (item.type === 'masuk' && itemDate.getMonth() === month && itemDate.getFullYear() === year) {
        hariMasuk.add(itemDate.toDateString());
      }
    });
    const hadir    = hariMasuk.size;
    const hariKerja = hitungHariKerja(month, year);
    const persen   = hariKerja > 0 ? Math.round((hadir / hariKerja) * 100) : 0;
    setStatHadir(hadir);
    setStatIzin(0);
    setStatPersen(`${persen}%`);
  };

  // ── Utilitas: Filter Riwayat per Bulan ─────────────────────────────────────
  const filterByMonth = (data: any[], month: number, year: number) => {
    const grouped: Record<string, any> = {};
    data.forEach((item: any) => {
      const itemDate = new Date(item.created_at);
      if (itemDate.getMonth() !== month || itemDate.getFullYear() !== year) return;
      const dateKey = itemDate.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      if (!grouped[dateKey]) grouped[dateKey] = {
        date       : dateKey,
        status     : 'Hadir',
        in         : '—',
        out        : '—',
        locationIn : '',
        locationOut: '',
        photo      : '',
        photoOut   : '',
        latIn      : null,
        lngIn      : null,
        latOut     : null,
        lngOut     : null,
      };
      const t = itemDate.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      if (item.type === 'masuk') {
        grouped[dateKey].in          = t;
        grouped[dateKey].locationIn  = item.location ?? '';
        grouped[dateKey].photo       = item.photo_uri ? `http://172.20.10.2:3001${item.photo_uri}` : '';
        grouped[dateKey].latIn       = item.latitude  ?? null;
        grouped[dateKey].lngIn       = item.longitude ?? null;
      }
      if (item.type === 'pulang') {
        grouped[dateKey].out         = t;
        grouped[dateKey].locationOut = item.location ?? '';
        grouped[dateKey].photoOut    = item.photo_uri ? `http://172.20.10.2:3001${item.photo_uri}` : '';
        grouped[dateKey].latOut      = item.latitude  ?? null;
        grouped[dateKey].lngOut      = item.longitude ?? null;
      }
    });
    setAttendanceHistory(Object.values(grouped).reverse());
  };

  // ── API: Fetch Riwayat Absensi ──────────────────────────────────────────────
  const fetchAttendance = async () => {
    try {
      const res  = await fetch('http://172.20.10.2:3001/attendance', { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json();
      setRawAttendance(data);
      const grouped: Record<string, any> = {};
      data.forEach((item: any) => {
        const dateKey = new Date(item.created_at).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
        if (!grouped[dateKey]) grouped[dateKey] = { date: dateKey };
        if (item.type === 'masuk')  grouped[dateKey].in  = true;
        if (item.type === 'pulang') grouped[dateKey].out = true;
      });
      const todayKey = now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
      setChecked(!!grouped[todayKey]);
    } catch (err) { console.log(err); }
  };

  // ── API: Fetch Profil ───────────────────────────────────────────────────────
  const fetchProfile = async () => {
    try {
      const res  = await fetch('http://172.20.10.2:3001/auth/profile', { headers: { 'Authorization': `Bearer ${token}` } });
      const data = await res.json();
      const p: Profile = {
        nim            : data.nim             ?? '',
        divisi         : data.divisi          ?? '',
        periode_mulai  : data.periode_mulai   ?? '',
        periode_selesai: data.periode_selesai ?? '',
      };
      setProfile(p);
      setEditProfile(p);
    } catch (err) { console.log('fetchProfile error:', err); }
  };

  // ── API: Simpan Profil ──────────────────────────────────────────────────────
  const saveProfile = async () => {
    try {
      const res  = await fetch('http://172.20.10.2:3001/auth/profile', {
        method : 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body   : JSON.stringify(editProfile),
      });
      const data = await res.json();
      const p: Profile = {
        nim            : data.nim             ?? '',
        divisi         : data.divisi          ?? '',
        periode_mulai  : data.periode_mulai   ?? '',
        periode_selesai: data.periode_selesai ?? '',
      };
      setProfile(p);
      setEditMode(false);
      Alert.alert('Berhasil', 'Profil berhasil disimpan');
    } catch { Alert.alert('Error', 'Gagal menyimpan profil'); }
  };

  const tabs: { id: TabId; label: string }[] = [
    { id: 'absen',   label: 'Absen'   },
    { id: 'riwayat', label: 'Riwayat' },
  ];

  // ── Aksi: Logout ────────────────────────────────────────────────────────────
  const handleLogout = () => {
    Alert.alert(
      'Keluar',
      'Yakin ingin keluar dari akun?',
      [
        { text: 'Batal',  style: 'cancel'      },
        { text: 'Keluar', style: 'destructive', onPress: logout },
      ]
    );
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />
      <View style={styles.blobTop} />

      <Animated.View style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <Image source={require('../../../assets/images/LogoTPS.png')} style={styles.logo} resizeMode="contain" />
          <View style={styles.headerMid}>
            <Text style={styles.headerGreet}>Halo, 👋</Text>
            <Text style={styles.headerName} numberOfLines={1}>{user?.name ?? 'Pengguna'}</Text>
          </View>
          <TouchableOpacity style={styles.profilBtn} onPress={() => setShowProfil(true)} activeOpacity={0.75}>
            <Text style={styles.profilBtnText}>Profil</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.logoutBtn, { marginLeft: 8 }]} onPress={handleLogout} activeOpacity={0.75}>
            <Text style={styles.logoutBtnText}>Keluar</Text>
          </TouchableOpacity>
        </View>

        {/* ── Kartu Tanggal & Status ── */}
        <View style={styles.dateCard}>
          <View>
            <Text style={styles.dateCardDate}>{dateStr}</Text>
            <Text style={styles.dateCardTime}>{timeStr} WIB</Text>
          </View>
          <View style={[styles.statusPill, checked ? styles.statusPillGreen : styles.statusPillOrange]}>
            <View style={[styles.statusDot, { backgroundColor: checked ? GREEN : ORANGE }]} />
            <Text style={[styles.statusPillText, { color: checked ? GREEN : ORANGE }]}>
              {checked ? 'Sudah Absen' : 'Belum Absen'}
            </Text>
          </View>
        </View>

        {/* ── Baris Statistik ── */}
        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{statHadir}</Text>
            <Text style={styles.statLabel}>Hari Hadir</Text>
          </View>
          <View style={[styles.statCard, styles.statCardMid]}>
            <Text style={[styles.statValue, { color: RED }]}>{statIzin}</Text>
            <Text style={styles.statLabel}>Izin</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: BLUE_MID }]}>{statPersen}</Text>
            <Text style={styles.statLabel}>Kehadiran</Text>
          </View>
        </View>

        {/* ── Tab Bar ── */}
        <View style={styles.tabBar}>
          {tabs.map(t => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabItem, activeTab === t.id && styles.tabItemActive]}
              onPress={() => setActiveTab(t.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabLabel, activeTab === t.id && styles.tabLabelActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Konten Tab ── */}
        <View style={styles.tabContent}>

          {/* Tab: Absen */}
          {activeTab === 'absen' && (
            <View style={styles.absenContent}>
              <View style={styles.absenIllust}>
                <View style={styles.pinCircle}>
                  <Text style={styles.pinEmoji}>📍</Text>
                </View>
                <Text style={styles.absenLocation}>{homeLocation}</Text>
                <Text style={styles.absenCoord}>{homeCoord}</Text>
              </View>
              <View style={styles.absenRow}>
                <TouchableOpacity style={[styles.absenBtn, styles.absenBtnIn]} onPress={() => navigation.navigate('Absen')} activeOpacity={0.85}>
                  <Text style={styles.absenBtnIcon}>🟢</Text>
                  <Text style={styles.absenBtnText}>Absen Masuk</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.absenBtn, styles.absenBtnOut]} onPress={() => navigation.navigate('Absen')} activeOpacity={0.85}>
                  <Text style={styles.absenBtnIcon}>🔴</Text>
                  <Text style={styles.absenBtnText}>Absen Pulang</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={styles.izinBtn} onPress={() => navigation.navigate('Izin')} activeOpacity={0.85}>
                <Text style={styles.izinBtnIcon}>📋</Text>
                <Text style={styles.izinBtnText}>Ajukan Izin</Text>
              </TouchableOpacity>
              <Text style={styles.absenNote}>Pastikan kamu berada di area kantor saat absen</Text>
            </View>
          )}

          {/* Tab: Riwayat */}
          {activeTab === 'riwayat' && (
            <View style={{ flex: 1 }}>
              {/* Selector Bulan */}
              <TouchableOpacity style={styles.monthSelector} onPress={() => setShowMonthPicker(!showMonthPicker)} activeOpacity={0.85}>
                <Text style={styles.monthSelectorText}>{BULAN_LIST[selectedMonth]} {selectedYear}</Text>
                <Text style={styles.monthSelectorArrow}>{showMonthPicker ? '▲' : '▼'}</Text>
              </TouchableOpacity>

              {showMonthPicker && (
                <View style={styles.monthDropdown}>
                  <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled>
                    {BULAN_LIST.map((bln, idx) => (
                      <TouchableOpacity
                        key={idx}
                        style={[
                          styles.monthOption,
                          idx === selectedMonth         && styles.monthOptionActive,
                          idx === BULAN_LIST.length - 1 && { borderBottomWidth: 0 },
                        ]}
                        onPress={() => { setSelectedMonth(idx); setShowMonthPicker(false); }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.monthOptionText, idx === selectedMonth && styles.monthOptionTextActive]}>{bln}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* List Riwayat */}
              <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
                <View style={styles.riwayatContent}>
                  {attendanceHistory.length === 0 ? (
                    <Text style={{ textAlign: 'center', color: GRAY_TEXT, marginTop: 24 }}>Belum ada riwayat absensi bulan ini</Text>
                  ) : (
                    attendanceHistory.map((item, i) => (
                      <TouchableOpacity
                        key={i}
                        style={styles.riwayatRow}
                        onPress={() => { setSelectedDetail(item); setShowDetail(true); }}
                        activeOpacity={0.75}
                      >
                        <View style={styles.riwayatLeft}>
                          <View style={[styles.riwayatDot, { backgroundColor: item.status === 'Hadir' ? GREEN_SOFT : RED_SOFT }]}>
                            <View style={[styles.riwayatDotInner, { backgroundColor: item.status === 'Hadir' ? GREEN : RED }]} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.riwayatDate}>{item.date}</Text>
                            <Text style={[styles.riwayatStatus, { color: item.status === 'Hadir' ? GREEN : RED }]}>{item.status}</Text>
                            {item.locationIn ? (
                              <Text style={styles.riwayatLokasi} numberOfLines={1}>📍 {item.locationIn}</Text>
                            ) : null}
                          </View>
                        </View>
                        <View style={styles.riwayatRight}>
                          <View style={{ alignItems: 'center' }}>
                            <Text style={styles.riwayatTime}>{item.in}</Text>
                            <Text style={styles.riwayatTimeSep}>↓</Text>
                            <Text style={styles.riwayatTime}>{item.out}</Text>
                          </View>
                          {/* Dua thumbnail foto (masuk & pulang) */}
                          <View style={{ flexDirection: 'row', gap: 4 }}>
                            {item.photo ? (
                              <Image source={{ uri: item.photo }} style={styles.riwayatPhoto} />
                            ) : (
                              <View style={styles.riwayatPhotoEmpty}><Text style={{ fontSize: 12 }}>📷</Text></View>
                            )}
                            {item.photoOut ? (
                              <Image source={{ uri: item.photoOut }} style={styles.riwayatPhoto} />
                            ) : (
                              <View style={styles.riwayatPhotoEmpty}><Text style={{ fontSize: 12 }}>📷</Text></View>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    ))
                  )}
                </View>
              </ScrollView>
            </View>
          )}

        </View>

        {/* ── Modal Profil ── */}
        <Modal
          isVisible={showProfil}
          onBackdropPress={() => { setShowProfil(false); setEditMode(false); }}
          style={{ margin: 0, justifyContent: 'flex-end' }}
          avoidKeyboard
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHandle} />
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Profil Saya</Text>
                <TouchableOpacity onPress={() => { setShowProfil(false); setEditMode(false); }}>
                  <Text style={styles.modalClose}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Avatar */}
              <View style={styles.avatarWrap}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{user?.name?.charAt(0).toUpperCase() ?? '?'}</Text>
                </View>
                <Text style={styles.avatarName}>{user?.name}</Text>
                <Text style={styles.avatarEmail}>{user?.email}</Text>
              </View>

              {/* Mode Lihat Profil */}
              {!editMode ? (
                <View style={styles.profileInfo}>
                  <ProfilRow label="NIM"            value={profile.nim || '—'} />
                  <ProfilRow label="Divisi"         value={profile.divisi || '—'} />
                  <ProfilRow label="Mulai Magang"   value={profile.periode_mulai   ? new Date(profile.periode_mulai).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
                  <ProfilRow label="Selesai Magang" value={profile.periode_selesai ? new Date(profile.periode_selesai).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'} />
                  <TouchableOpacity style={styles.editBtn} onPress={() => setEditMode(true)} activeOpacity={0.85}>
                    <Text style={styles.editBtnText}>Edit Profil</Text>
                  </TouchableOpacity>
                </View>

              ) : (
                /* Mode Edit Profil */
                <ScrollView keyboardShouldPersistTaps="handled">
                  <View style={styles.profileInfo}>
                    <EditRow label="NIM"    value={editProfile.nim}    onChange={v => setEditProfile(p => ({ ...p, nim: v }))} />
                    <EditRow label="Divisi" value={editProfile.divisi} onChange={v => setEditProfile(p => ({ ...p, divisi: v }))} />

                    {/* Date Picker: Mulai Magang */}
                    <View style={profilStyles.row}>
                      <Text style={profilStyles.label}>Mulai Magang</Text>
                      <TouchableOpacity
                        style={profilStyles.dateTrigger}
                        onPress={() => { setShowPickerSelesai(false); setShowPickerMulai(true); }}
                        activeOpacity={0.8}
                      >
                        <Text style={[profilStyles.dateTriggerText, !editProfile.periode_mulai && { color: GRAY_TEXT }]}>
                          {editProfile.periode_mulai
                            ? (() => { const d = new Date(editProfile.periode_mulai); return isNaN(d.getTime()) ? editProfile.periode_mulai : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); })()
                            : 'Pilih tanggal'}
                        </Text>
                        <Text style={{ fontSize: 12 }}>📅</Text>
                      </TouchableOpacity>
                    </View>
                    {showPickerMulai && (
                      <>
                        <View style={profilStyles.pickerWrap}>
                          <DateTimePicker
                            value={editProfile.periode_mulai ? new Date(editProfile.periode_mulai + 'T00:00:00') : new Date()}
                            display={Platform.OS === 'ios' ? 'inline' : 'default'}
                            themeVariant="light"
                            textColor={DARK_TEXT}
                            accentColor={BLUE_DEEP}
                            style={{ backgroundColor: WHITE }}
                            onChange={(e: DateTimePickerEvent, d?: Date) => {
                              if (Platform.OS === 'android') setShowPickerMulai(false);
                              if (e.type === 'set' && d) {
                                const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
                                setEditProfile(p => ({ ...p, periode_mulai: iso }));
                              }
                            }}
                          />
                        </View>
                        {Platform.OS === 'ios' && (
                          <TouchableOpacity style={profilStyles.doneBtn} onPress={() => setShowPickerMulai(false)}>
                            <Text style={profilStyles.doneBtnText}>Selesai</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}

                    {/* Date Picker: Selesai Magang */}
                    <View style={profilStyles.row}>
                      <Text style={profilStyles.label}>Selesai Magang</Text>
                      <TouchableOpacity
                        style={profilStyles.dateTrigger}
                        onPress={() => { setShowPickerMulai(false); setShowPickerSelesai(true); }}
                        activeOpacity={0.8}
                      >
                        <Text style={[profilStyles.dateTriggerText, !editProfile.periode_selesai && { color: GRAY_TEXT }]}>
                          {editProfile.periode_selesai
                            ? (() => { const d = new Date(editProfile.periode_selesai); return isNaN(d.getTime()) ? editProfile.periode_selesai : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); })()
                            : 'Pilih tanggal'}
                        </Text>
                        <Text style={{ fontSize: 12 }}>📅</Text>
                      </TouchableOpacity>
                    </View>
                    {showPickerSelesai && (
                      <>
                        <View style={profilStyles.pickerWrap}>
                          <DateTimePicker
                            value={editProfile.periode_selesai ? new Date(editProfile.periode_selesai + 'T00:00:00') : new Date()}
                            mode="date"
                            display={Platform.OS === 'ios' ? 'inline' : 'default'}
                            themeVariant="light"
                            textColor={DARK_TEXT}
                            accentColor={BLUE_DEEP}
                            style={{ backgroundColor: WHITE }}
                            onChange={(e: DateTimePickerEvent, d?: Date) => {
                              if (Platform.OS === 'android') setShowPickerSelesai(false);
                              if (e.type === 'set' && d) {
                                const iso = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
                                setEditProfile(p => ({ ...p, periode_selesai: iso }));
                              }
                            }}
                          />
                        </View>
                        {Platform.OS === 'ios' && (
                          <TouchableOpacity style={profilStyles.doneBtn} onPress={() => setShowPickerSelesai(false)}>
                            <Text style={profilStyles.doneBtnText}>Selesai</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}

                    {/* Tombol Batal & Simpan */}
                    <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
                      <TouchableOpacity style={[styles.editBtn, { flex: 1, backgroundColor: GRAY_BORDER }]} onPress={() => setEditMode(false)}>
                        <Text style={[styles.editBtnText, { color: DARK_TEXT }]}>Batal</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.editBtn, { flex: 1 }]} onPress={saveProfile}>
                        <Text style={styles.editBtnText}>Simpan</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </ScrollView>
              )}
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* ── Modal Detail Kehadiran ── */}
        <Modal
          isVisible={showDetail}
          onBackdropPress={() => setShowDetail(false)}
          style={{ margin: 0, justifyContent: 'flex-end' }}
        >
          <View style={styles.modalContainer}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Detail Kehadiran</Text>
              <TouchableOpacity onPress={() => setShowDetail(false)}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            {selectedDetail && (
              <ScrollView showsVerticalScrollIndicator={false}>
                <View style={{ gap: 12 }}>

                  {/* Chip Tanggal */}
                  <View style={detailStyles.dateChip}>
                    <Text style={detailStyles.dateChipText}>📅 {selectedDetail.date}</Text>
                  </View>

                  {/* Dua Foto Berdampingan */}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={detailStyles.photoLabel}>📷 Masuk</Text>
                      {selectedDetail.photo ? (
                        <Image source={{ uri: selectedDetail.photo }} style={detailStyles.photoHalf} resizeMode="cover" />
                      ) : (
                        <View style={detailStyles.photoHalfEmpty}>
                          <Text style={{ fontSize: 24 }}>📷</Text>
                          <Text style={{ color: GRAY_TEXT, fontSize: 10, marginTop: 4 }}>Tidak ada foto</Text>
                        </View>
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={detailStyles.photoLabel}>📷 Pulang</Text>
                      {selectedDetail.photoOut ? (
                        <Image source={{ uri: selectedDetail.photoOut }} style={detailStyles.photoHalf} resizeMode="cover" />
                      ) : (
                        <View style={detailStyles.photoHalfEmpty}>
                          <Text style={{ fontSize: 24 }}>📷</Text>
                          <Text style={{ color: GRAY_TEXT, fontSize: 10, marginTop: 4 }}>Tidak ada foto</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* Info Jam Masuk */}
                  <View style={detailStyles.infoCard}>
                    <View style={[detailStyles.iconBadge, { backgroundColor: GREEN_SOFT }]}>
                      <Text style={{ fontSize: 16 }}>🟢</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={detailStyles.infoLabel}>Jam Masuk</Text>
                      <Text style={detailStyles.infoValue}>{selectedDetail.in}</Text>
                      {selectedDetail.locationIn ? (
                        <Text style={detailStyles.infoLoc} numberOfLines={2}>📍 {selectedDetail.locationIn}</Text>
                      ) : null}
                      {selectedDetail.latIn != null && selectedDetail.lngIn != null ? (
                        <Text style={detailStyles.infoCoord}>
                          {Math.abs(selectedDetail.latIn).toFixed(5)}{selectedDetail.latIn < 0 ? '°S' : '°N'}
                          {' · '}
                          {Math.abs(selectedDetail.lngIn).toFixed(5)}{selectedDetail.lngIn < 0 ? '°W' : '°E'}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {/* Info Jam Pulang */}
                  <View style={detailStyles.infoCard}>
                    <View style={[detailStyles.iconBadge, { backgroundColor: RED_SOFT }]}>
                      <Text style={{ fontSize: 16 }}>🔴</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={detailStyles.infoLabel}>Jam Pulang</Text>
                      <Text style={detailStyles.infoValue}>{selectedDetail.out}</Text>
                      {selectedDetail.locationOut ? (
                        <Text style={detailStyles.infoLoc} numberOfLines={2}>📍 {selectedDetail.locationOut}</Text>
                      ) : null}
                      {selectedDetail.latOut != null && selectedDetail.lngOut != null ? (
                        <Text style={detailStyles.infoCoord}>
                          {Math.abs(selectedDetail.latOut).toFixed(5)}{selectedDetail.latOut < 0 ? '°S' : '°N'}
                          {' · '}
                          {Math.abs(selectedDetail.lngOut).toFixed(5)}{selectedDetail.lngOut < 0 ? '°W' : '°E'}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                </View>
              </ScrollView>
            )}
          </View>
        </Modal>

      </Animated.View>
    </View>
  );
}

// ─── Komponen: Baris Profil (lihat) ──────────────────────────────────────────
function ProfilRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={profilStyles.row}>
      <Text style={profilStyles.label}>{label}</Text>
      <Text style={profilStyles.value}>{value}</Text>
    </View>
  );
}

// ─── Komponen: Baris Profil (edit) ───────────────────────────────────────────
function EditRow({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <View style={profilStyles.row}>
      <Text style={profilStyles.label}>{label}</Text>
      <TextInput
        style={profilStyles.input}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder ?? label}
        placeholderTextColor={GRAY_TEXT}
      />
    </View>
  );
}

// ─── Styles: Profil Modal ─────────────────────────────────────────────────────
const profilStyles = StyleSheet.create({
  row            : { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  label          : { width: 110, fontSize: 13, color: GRAY_TEXT, fontWeight: '500' },
  value          : { flex: 1, fontSize: 13, fontWeight: '600', color: DARK_TEXT },
  input          : { flex: 1, fontSize: 13, fontWeight: '600', color: DARK_TEXT, borderBottomWidth: 1, borderBottomColor: GRAY_BORDER, paddingVertical: 4 },
  dateTrigger    : { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: BLUE_MID, paddingVertical: 4 },
  dateTriggerText: { fontSize: 13, fontWeight: '600', color: DARK_TEXT, flexShrink: 1 },
  pickerWrap     : { backgroundColor: WHITE, borderRadius: 14, overflow: 'hidden', marginBottom: 4 },
  doneBtn        : { alignSelf: 'flex-end', marginBottom: 8, paddingHorizontal: 16, paddingVertical: 6, backgroundColor: BLUE_DEEP, borderRadius: 8 },
  doneBtnText    : { color: WHITE, fontSize: 12, fontWeight: '700' },
});

// ─── Styles: Modal Detail Kehadiran ──────────────────────────────────────────
const detailStyles = StyleSheet.create({
  dateChip      : { alignSelf: 'flex-start', backgroundColor: BLUE_SOFT, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  dateChipText  : { fontSize: 13, fontWeight: '700', color: BLUE_DEEP },
  photoLabel    : { fontSize: 11, color: GRAY_TEXT, fontWeight: '600', marginBottom: 4 },
  photoHalf     : { width: '100%', height: 130, borderRadius: 12, backgroundColor: GRAY_BG },
  photoHalfEmpty: { width: '100%', height: 130, borderRadius: 12, backgroundColor: GRAY_BG, borderWidth: 1, borderColor: GRAY_BORDER, alignItems: 'center', justifyContent: 'center' },
  infoCard      : { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: GRAY_BG, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: GRAY_BORDER },
  iconBadge     : { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  infoLabel     : { fontSize: 11, color: GRAY_TEXT, fontWeight: '500', marginBottom: 2 },
  infoValue     : { fontSize: 18, fontWeight: '800', color: DARK_TEXT, letterSpacing: -0.5 },
  infoLoc       : { fontSize: 11, color: GRAY_TEXT, marginTop: 4 },
  infoCoord     : { fontSize: 10, color: BLUE_MID, marginTop: 2, fontWeight: '500' },
});

// ─── Styles: Utama ────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root   : { flex: 1, backgroundColor: WHITE },
  blobTop: { position: 'absolute', top: -50, right: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: BLUE_SOFT, opacity: 0.45 },
  inner  : { flex: 1, paddingHorizontal: 20, paddingBottom: 16 },

  // Header
  header       : { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, marginBottom: 4 },
  logo         : { width: 38, height: 38, marginRight: 12 },
  headerMid    : { flex: 1 },
  headerGreet  : { fontSize: 12, color: GRAY_TEXT, fontWeight: '500' },
  headerName   : { fontSize: 16, fontWeight: '700', color: DARK_TEXT },
  profilBtn    : { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: BLUE_MID },
  profilBtnText: { fontSize: 12, fontWeight: '600', color: BLUE_MID },
  logoutBtn    : { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: GRAY_BORDER },
  logoutBtnText: { fontSize: 12, fontWeight: '600', color: GRAY_TEXT },

  // Kartu Tanggal
  dateCard        : { backgroundColor: BLUE_DEEP, borderRadius: 20, paddingHorizontal: 20, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  dateCardDate    : { fontSize: 13, color: 'rgba(255,255,255,0.72)', fontWeight: '500', marginBottom: 2 },
  dateCardTime    : { fontSize: 26, fontWeight: '800', color: WHITE, letterSpacing: -0.5 },
  statusPill      : { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, gap: 6 },
  statusPillGreen : { backgroundColor: GREEN_SOFT },
  statusPillOrange: { backgroundColor: ORANGE_SOFT },
  statusDot       : { width: 7, height: 7, borderRadius: 4 },
  statusPillText  : { fontSize: 12, fontWeight: '600' },

  // Statistik
  statRow    : { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statCard   : { flex: 1, backgroundColor: GRAY_BG, borderRadius: 16, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: GRAY_BORDER },
  statCardMid: { backgroundColor: RED_SOFT, borderColor: '#FBCACA' },
  statValue  : { fontSize: 22, fontWeight: '800', color: DARK_TEXT, letterSpacing: -0.5 },
  statLabel  : { fontSize: 11, color: GRAY_TEXT, fontWeight: '500', marginTop: 2 },

  // Tab
  tabBar        : { flexDirection: 'row', backgroundColor: GRAY_BG, borderRadius: 14, padding: 4, marginBottom: 14, borderWidth: 1, borderColor: GRAY_BORDER },
  tabItem       : { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  tabItemActive : { backgroundColor: WHITE, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3 },
  tabLabel      : { fontSize: 13, fontWeight: '500', color: GRAY_TEXT },
  tabLabelActive: { color: BLUE_DEEP, fontWeight: '700' },
  tabContent    : { flex: 1, backgroundColor: GRAY_BG, borderRadius: 20, borderWidth: 1, borderColor: GRAY_BORDER, padding: 18, overflow: 'hidden' },

  // Tab Absen
  absenContent    : { flex: 1, justifyContent: 'space-between' },
  absenIllust     : { alignItems: 'center', paddingTop: 8 },
  pinCircle       : { width: 72, height: 72, borderRadius: 36, backgroundColor: BLUE_SOFT, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  pinEmoji        : { fontSize: 34 },
  absenLocation   : { fontSize: 14, fontWeight: '700', color: DARK_TEXT, textAlign: 'center' },
  absenCoord      : { fontSize: 11, color: GRAY_TEXT, marginTop: 2, textAlign: 'center' },
  absenRow        : { flexDirection: 'row', gap: 10 },
  absenBtn        : { flex: 1, paddingVertical: 14, borderRadius: 14, alignItems: 'center', gap: 4 },
  absenBtnIn      : { backgroundColor: ORANGE, shadowColor: ORANGE, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
  absenBtnOut     : { backgroundColor: BLUE_DEEP, shadowColor: BLUE_DEEP, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  absenBtnDisabled: { backgroundColor: GRAY_BORDER, shadowOpacity: 0, elevation: 0 },
  absenBtnIcon    : { fontSize: 18 },
  absenBtnText    : { color: WHITE, fontSize: 14, fontWeight: '700' },
  izinBtn         : { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, borderRadius: 14, backgroundColor: BLUE_SOFT, borderWidth: 1.5, borderColor: BLUE_MID },
  izinBtnIcon     : { fontSize: 16 },
  izinBtnText     : { color: BLUE_DEEP, fontSize: 14, fontWeight: '700' },
  absenNote       : { textAlign: 'center', fontSize: 11, color: GRAY_TEXT, marginTop: 4 },

  // Tab Riwayat
  riwayatContent   : { flex: 1, gap: 8 },
  riwayatRow       : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: WHITE, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: GRAY_BORDER },
  riwayatLeft      : { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  riwayatDot       : { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  riwayatDotInner  : { width: 10, height: 10, borderRadius: 5 },
  riwayatDate      : { fontSize: 13, fontWeight: '600', color: DARK_TEXT },
  riwayatStatus    : { fontSize: 11, fontWeight: '500' },
  riwayatLokasi    : { fontSize: 10, color: GRAY_TEXT, marginTop: 2 },
  riwayatRight     : { flexDirection: 'row', alignItems: 'center', gap: 8 },
  riwayatTime      : { fontSize: 12, fontWeight: '600', color: GRAY_TEXT, minWidth: 36, textAlign: 'center' },
  riwayatTimeSep   : { fontSize: 12, color: GRAY_BORDER },
  riwayatPhoto     : { width: 36, height: 36, borderRadius: 8, overflow: 'hidden' },
  riwayatPhotoEmpty: { width: 36, height: 36, borderRadius: 8, backgroundColor: GRAY_BG, borderWidth: 1, borderColor: GRAY_BORDER, alignItems: 'center', justifyContent: 'center' },

  // Filter Bulan
  monthSelector       : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: WHITE, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: GRAY_BORDER, marginBottom: 10 },
  monthSelectorText   : { fontSize: 13, fontWeight: '700', color: DARK_TEXT },
  monthSelectorArrow  : { fontSize: 10, color: GRAY_TEXT },
  monthDropdown       : { backgroundColor: WHITE, borderRadius: 12, borderWidth: 1, borderColor: GRAY_BORDER, marginBottom: 10, overflow: 'hidden' },
  monthOption         : { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: GRAY_BORDER },
  monthOptionActive   : { backgroundColor: BLUE_SOFT },
  monthOptionText     : { fontSize: 13, color: DARK_TEXT },
  monthOptionTextActive: { color: BLUE_DEEP, fontWeight: '700' },

  // Modal
  modalContainer: { backgroundColor: WHITE, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 40 },
  modalHandle   : { width: 40, height: 4, borderRadius: 2, backgroundColor: GRAY_BORDER, alignSelf: 'center', marginBottom: 16 },
  modalHeader   : { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 },
  modalTitle    : { fontSize: 18, fontWeight: '800', color: DARK_TEXT },
  modalClose    : { fontSize: 16, color: GRAY_TEXT, fontWeight: '600' },
  avatarWrap    : { alignItems: 'center', marginBottom: 20 },
  avatar        : { width: 72, height: 72, borderRadius: 36, backgroundColor: BLUE_DEEP, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  avatarText    : { fontSize: 30, fontWeight: '800', color: WHITE },
  avatarName    : { fontSize: 16, fontWeight: '700', color: DARK_TEXT },
  avatarEmail   : { fontSize: 12, color: GRAY_TEXT, marginTop: 2 },
  profileInfo   : { backgroundColor: GRAY_BG, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: GRAY_BORDER },
  editBtn       : { backgroundColor: BLUE_DEEP, borderRadius: 12, paddingVertical: 12, alignItems: 'center', marginTop: 8 },
  editBtnText   : { color: WHITE, fontSize: 13, fontWeight: '700' },
});