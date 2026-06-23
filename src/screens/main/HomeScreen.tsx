import React, { useState, useRef, useEffect, useCallback } from 'react'; // ← tambah useCallback
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Animated,
  Dimensions,
  StatusBar,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Modal from 'react-native-modal';
import { useNavigation, useFocusEffect } from '@react-navigation/native'; // ← tambah useFocusEffect
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../../App';

const { width } = Dimensions.get('window');

// Palette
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

type TabId = 'absen' | 'riwayat' ;

export default function HomeScreen() {
  const { user, logout, token } = useAuth(); // ← tambah token
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<TabId>('absen');
  const [checked, setChecked] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 500,
        useNativeDriver: true
      }),
    ]).start();
  }, []);

  // ← FIX 1 & 2: useFocusEffect supaya fetch ulang tiap balik ke HomeScreen
  //              + tambah Authorization header pakai token
  useFocusEffect(
    useCallback(() => {
      fetchAttendance();
    }, [token])
  );

  const tabs: { id: TabId; label: string }[] = [
    { id: 'absen',   label: 'Absen'   },
    { id: 'riwayat', label: 'Riwayat' },
  ];

  const now = new Date();
  const dateStr = now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

  const fetchAttendance = async () => {
    try {
      const res = await fetch('http://192.168.1.116:3001/attendance', {
        headers: {
          'Authorization': `Bearer ${token}`, // ← FIX 1: tambah token
        },
      });

      const data = await res.json();

      // ← FIX 3: group by tanggal supaya masuk & pulang jadi 1 baris
      const grouped: Record<string, any> = {};
      data.forEach((item: any) => {
        const dateKey = new Date(item.created_at).toLocaleDateString('id-ID', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
        });
        if (!grouped[dateKey]) {
          grouped[dateKey] = { date: dateKey, status: 'Hadir', in: '—', out: '—' };
        }
        const timeStr = new Date(item.created_at).toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        if (item.type === 'masuk')  grouped[dateKey].in  = timeStr;
        if (item.type === 'pulang') grouped[dateKey].out = timeStr;
      });

      const formatted = Object.values(grouped).reverse();
      setAttendanceHistory(formatted);

      // ← update status "sudah absen" berdasarkan data hari ini
      const todayKey = now.toLocaleDateString('id-ID', {
        weekday: 'short', day: 'numeric', month: 'short',
      });
      setChecked(!!grouped[todayKey]);

    } catch (err) {
      console.log(err);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      {/* Decorative blob */}
      <View style={styles.blobTop} />

      <Animated.View
        style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
      >
        {/* ── HEADER ── */}
        <View style={styles.header}>
          <Image
            source={require('../../../assets/images/LogoTPS.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <View style={styles.headerMid}>
            <Text style={styles.headerGreet}>Halo, 👋</Text>
            <Text style={styles.headerName} numberOfLines={1}>{user?.name ?? 'Pengguna'}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout} activeOpacity={0.75}>
            <Text style={styles.logoutBtnText}>Keluar</Text>
          </TouchableOpacity>
        </View>

        {/* ── DATE / TIME CARD ── */}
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

        {/* ── STAT ROW ── */}
        <View style={styles.statRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>20</Text>
            <Text style={styles.statLabel}>Hari Hadir</Text>
          </View>
          <View style={[styles.statCard, styles.statCardMid]}>
            <Text style={[styles.statValue, { color: RED }]}>1</Text>
            <Text style={styles.statLabel}>Izin</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statValue, { color: BLUE_MID }]}>95%</Text>
            <Text style={styles.statLabel}>Kehadiran</Text>
          </View>
        </View>

        {/* ── TABS ── */}
        <View style={styles.tabBar}>
          {tabs.map(t => (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabItem, activeTab === t.id && styles.tabItemActive]}
              onPress={() => setActiveTab(t.id)}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabLabel, activeTab === t.id && styles.tabLabelActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── TAB CONTENT ── */}
        <View style={styles.tabContent}>

          {/* ABSEN */}
          {activeTab === 'absen' && (
            <View style={styles.absenContent}>
              <View style={styles.absenIllust}>
                {/* Simple location pin illustration */}
                <View style={styles.pinCircle}>
                <Text style={styles.pinEmoji}>📍</Text>
                </View>
                <Text style={styles.absenLocation}>Terminal Petikemas Surabaya</Text>
                <Text style={styles.absenCoord}>7°13'25"S · 112°44'02"E</Text>
              </View>

              <View style={styles.absenRow}>
                <TouchableOpacity
                  style={[styles.absenBtn, styles.absenBtnIn]}
                  onPress={() => navigation.navigate('Absen')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.absenBtnText}>Absen Masuk</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.absenBtn, styles.absenBtnOut]}
                  onPress={() => navigation.navigate('Absen')}
                  activeOpacity={0.85}
                >
                  <Text style={styles.absenBtnText}>Absen Pulang</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.absenNote}>
                Pastikan kamu berada di area kantor saat absen
              </Text>
            </View>
          )}

          {/* RIWAYAT */}
          {activeTab === 'riwayat' && (
            <View style={styles.riwayatContent}>
              {attendanceHistory.length === 0 ? (
                <Text style={{ textAlign: 'center', color: GRAY_TEXT, marginTop: 24 }}>
                  Belum ada riwayat absensi
                </Text>
              ) : (
                attendanceHistory.map((item, i) => (
                  <View key={i} style={styles.riwayatRow}>
                    <View style={styles.riwayatLeft}>
                      <View style={[
                        styles.riwayatDot,
                        { backgroundColor: item.status === 'Hadir' ? GREEN_SOFT : RED_SOFT }
                      ]}>
                        <View style={[
                          styles.riwayatDotInner,
                          { backgroundColor: item.status === 'Hadir' ? GREEN : RED }
                        ]} />
                      </View>
                      <View>
                        <Text style={styles.riwayatDate}>{item.date}</Text>
                        <Text style={[
                          styles.riwayatStatus,
                          { color: item.status === 'Hadir' ? GREEN : RED }
                        ]}>{item.status}</Text>
                      </View>
                    </View>
                    <View style={styles.riwayatRight}>
                      <Text style={styles.riwayatTime}>{item.in}</Text>
                      <Text style={styles.riwayatTimeSep}>→</Text>
                      <Text style={styles.riwayatTime}>{item.out}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WHITE,
  },
  blobTop: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: BLUE_SOFT,
    opacity: 0.45,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    marginBottom: 4,
  },
  logo: {
    width: 38,
    height: 38,
    marginRight: 12,
  },
  headerMid: {
    flex: 1,
  },
  headerGreet: {
    fontSize: 12,
    color: GRAY_TEXT,
    fontWeight: '500',
  },
  headerName: {
    fontSize: 16,
    fontWeight: '700',
    color: DARK_TEXT,
  },
  logoutBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GRAY_BORDER,
  },
  logoutBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: GRAY_TEXT,
  },

  // Date card
  dateCard: {
    backgroundColor: BLUE_DEEP,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dateCardDate: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.72)',
    fontWeight: '500',
    marginBottom: 2,
  },
  dateCardTime: {
    fontSize: 26,
    fontWeight: '800',
    color: WHITE,
    letterSpacing: -0.5,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
  },
  statusPillGreen: {
    backgroundColor: GREEN_SOFT,
  },
  statusPillOrange: {
    backgroundColor: ORANGE_SOFT,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '600',
  },

  // Stat row
  statRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: GRAY_BG,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },
  statCardMid: {
    backgroundColor: RED_SOFT,
    borderColor: '#FBCACA',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '800',
    color: DARK_TEXT,
    letterSpacing: -0.5,
  },
  statLabel: {
    fontSize: 11,
    color: GRAY_TEXT,
    fontWeight: '500',
    marginTop: 2,
  },

  // Tabs
  tabBar: {
    flexDirection: 'row',
    backgroundColor: GRAY_BG,
    borderRadius: 14,
    padding: 4,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  tabItemActive: {
    backgroundColor: WHITE,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: GRAY_TEXT,
  },
  tabLabelActive: {
    color: BLUE_DEEP,
    fontWeight: '700',
  },

  // Tab content wrapper
  tabContent: {
    flex: 1,
    backgroundColor: GRAY_BG,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
    padding: 18,
    overflow: 'hidden',
  },

  // ABSEN
  absenContent: {
    flex: 1,
    justifyContent: 'space-between',
  },
  absenIllust: {
    alignItems: 'center',
    paddingTop: 8,
  },
  pinCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: BLUE_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  pinEmoji: {
    fontSize: 34,
  },
  absenLocation: {
    fontSize: 14,
    fontWeight: '700',
    color: DARK_TEXT,
    textAlign: 'center',
  },
  absenCoord: {
    fontSize: 11,
    color: GRAY_TEXT,
    marginTop: 2,
    textAlign: 'center',
  },
  absenRow: {
    flexDirection: 'row',
    gap: 10,
  },
  absenBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  absenBtnIn: {
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  absenBtnOut: {
    backgroundColor: BLUE_DEEP,
    shadowColor: BLUE_DEEP,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  absenBtnDisabled: {
    backgroundColor: GRAY_BORDER,
    shadowOpacity: 0,
    elevation: 0,
  },
  absenBtnText: {
    color: WHITE,
    fontSize: 14,
    fontWeight: '700',
  },
  absenNote: {
    textAlign: 'center',
    fontSize: 11,
    color: GRAY_TEXT,
    marginTop: 4,
  },

  // RIWAYAT
  riwayatContent: {
    flex: 1,
    gap: 8,
  },
  riwayatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },
  riwayatLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  riwayatDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  riwayatDotInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  riwayatDate: {
    fontSize: 13,
    fontWeight: '600',
    color: DARK_TEXT,
  },
  riwayatStatus: {
    fontSize: 11,
    fontWeight: '500',
  },
  riwayatRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  riwayatTime: {
    fontSize: 12,
    fontWeight: '600',
    color: GRAY_TEXT,
    minWidth: 36,
    textAlign: 'center',
  },
  riwayatTimeSep: {
    fontSize: 12,
    color: GRAY_BORDER,
  },
});
