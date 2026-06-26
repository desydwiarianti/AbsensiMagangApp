import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  StatusBar,
  ScrollView,
  ActivityIndicator,
  Alert,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';

// ─── Konstanta ───────────────────────────────────────────────────────────────
const BASE_URL      = 'http://172.20.10.2:3001';
const TPS_LAT       = -7.197778;
const TPS_LNG       = 112.710278;
const RADIUS_METER  = 3000;

// ─── Utilitas: Hitung Jarak (Haversine) ──────────────────────────────────────
function hitungJarak(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R    = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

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
const GREEN       = '#22B07D';
const GREEN_SOFT  = '#E0F7EF';
const RED_SOFT    = '#FEE9E9';
const RED         = '#E25454';

// ─── Tipe Data ────────────────────────────────────────────────────────────────
type AbsenType   = 'masuk' | 'pulang';
type AbsenStatus = 'idle' | 'loading' | 'success' | 'error';

interface AbsenRecord {
  id       : string;
  type     : AbsenType;
  timestamp: Date;
  location : string;
  coords   : { lat: number; lng: number } | null;
  photoUri : string | null;
}

// ─── Utilitas: Format Tampilan ────────────────────────────────────────────────
function formatTime(d: Date) {
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function formatDate(d: Date) {
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}
function formatShort(d: Date) {
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }) + ' · ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}
function coordStr(lat: number, lng: number) {
  const latD = Math.abs(lat).toFixed(4) + (lat < 0 ? '°S' : '°N');
  const lngD = Math.abs(lng).toFixed(4) + (lng < 0 ? '°W' : '°E');
  return `${latD} · ${lngD}`;
}

// ─── Komponen Utama ───────────────────────────────────────────────────────────
export default function AbsenScreen() {
  const insets     = useSafeAreaInsets();
  const navigation = useNavigation();
  const { token }  = useAuth();

  // ── State: Jam ──────────────────────────────────────────────────────────────
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── State: GPS ──────────────────────────────────────────────────────────────
  const [location,     setLocation]     = useState<Location.LocationObject | null>(null);
  const [locationName, setLocationName] = useState<string>('Memuat lokasi...');
  const [gpsStatus,    setGpsStatus]    = useState<'loading' | 'ok' | 'error'>('loading');
  const [jarakMeter,   setJarakMeter]   = useState<number | null>(null);
  const [dalamRadius,  setDalamRadius]  = useState(false);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationName('Izin lokasi ditolak');
        setGpsStatus('error');
        return;
      }
      try {
        const loc   = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const jarak = hitungJarak(loc.coords.latitude, loc.coords.longitude, TPS_LAT, TPS_LNG);

        setLocation(loc);
        setGpsStatus('ok');
        setJarakMeter(Math.round(jarak));
        setDalamRadius(jarak <= RADIUS_METER);

        const geo = await Location.reverseGeocodeAsync({
          latitude : loc.coords.latitude,
          longitude: loc.coords.longitude,
        });

        if (geo.length > 0) {
          const g     = geo[0];
          const parts = [g.name, g.district, g.city].filter(Boolean);
          setLocationName(parts.join(', ') || 'Lokasi ditemukan');
        } else {
          setLocationName('Lokasi ditemukan');
        }
      } catch {
        setLocationName('Gagal mendapat lokasi');
        setGpsStatus('error');
      }
    })();
  }, []);

  // ── State: Kamera ───────────────────────────────────────────────────────────
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [showCamera, setShowCamera] = useState(false);
  const [photoUri,   setPhotoUri]   = useState<string | null>(null);
  const [facing,     setFacing]     = useState<'front' | 'back'>('front');
  const cameraRef = useRef<CameraView>(null);

  // ── State: Absensi ──────────────────────────────────────────────────────────
  const [absenMasuk,   setAbsenMasuk]   = useState<AbsenRecord | null>(null);
  const [absenPulang,  setAbsenPulang]  = useState<AbsenRecord | null>(null);
  const [statusMasuk,  setStatusMasuk]  = useState<AbsenStatus>('idle');
  const [statusPulang, setStatusPulang] = useState<AbsenStatus>('idle');

  // ── Fetch Status Absen Hari Ini (setiap screen dibuka) ─────────────────────
  useFocusEffect(
    useCallback(() => {
      fetchTodayAttendance();
    }, [token])
  );

  async function fetchTodayAttendance() {
    if (!token) return;
    try {
      const res  = await fetch(`${BASE_URL}/attendance`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      const today = new Date().toDateString();

      data.forEach((item: any) => {
        const itemDate = new Date(item.created_at).toDateString();
        if (itemDate !== today) return;

        console.log('item:', JSON.stringify(item));

        const record: AbsenRecord = {
          id       : item.id?.toString(),
          type     : item.type,
          timestamp: new Date(item.created_at),
          location : item.location ?? 'Lokasi tidak tersedia',
          coords   : item.latitude ? { lat: item.latitude, lng: item.longitude } : null,
          photoUri : item.photo_uri ? `${BASE_URL}${item.photo_uri}` : null,
        };

        if (item.type === 'masuk')  setAbsenMasuk(record);
        if (item.type === 'pulang') setAbsenPulang(record);
      });
    } catch (err) {
      console.log('fetchTodayAttendance error:', err);
    }
  }

  // ── Riwayat: Gabung & Urutkan ───────────────────────────────────────────────
  const allRiwayat = [
    ...(absenMasuk  ? [absenMasuk]  : []),
    ...(absenPulang ? [absenPulang] : []),
  ].sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  // ── Animasi ─────────────────────────────────────────────────────────────────
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(24)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 500, useNativeDriver: true }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // ── Aksi: Buka Kamera ───────────────────────────────────────────────────────
  async function openCamera() {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert('Izin Kamera', 'Izin kamera diperlukan untuk absen.');
        return;
      }
    }
    setPhotoUri(null);
    setShowCamera(true);
  }

  // ── Aksi: Ambil Foto ────────────────────────────────────────────────────────
  async function takePhoto() {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.6, base64: false });
      setPhotoUri(photo?.uri ?? null);
      setShowCamera(false);
    } catch {
      Alert.alert('Kamera', 'Gagal mengambil foto.');
      setShowCamera(false);
    }
  }

  // ── Aksi: Submit Absen ──────────────────────────────────────────────────────
  async function handleAbsen(type: AbsenType) {
    const setStatus = type === 'masuk' ? setStatusMasuk : setStatusPulang;

    if (!location) {
      Alert.alert('GPS', 'Lokasi belum tersedia. Coba lagi.');
      return;
    }
    if (!dalamRadius) {
      Alert.alert(
        'Di Luar Area',
        `Kamu berada ${jarakMeter}m dari kantor TPS. Absen hanya bisa dilakukan dalam radius ${RADIUS_METER}m.`
      );
      return;
    }
    if (!photoUri) {
      Alert.alert('Foto', 'Silakan ambil foto selfie terlebih dahulu.');
      return;
    }
    if (!token) {
      Alert.alert('Error', 'Sesi login tidak ditemukan. Silakan login ulang.');
      return;
    }

    setStatus('loading');

    try {
      // Kirim data absen + foto via FormData
      const formData = new FormData();
      formData.append('type',      type);
      formData.append('location',  locationName);
      formData.append('latitude',  String(location.coords.latitude));
      formData.append('longitude', String(location.coords.longitude));

      const filename = photoUri.split('/').pop() ?? 'photo.jpg';
      const ext      = filename.split('.').pop()?.toLowerCase() ?? 'jpg';
      const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';
      formData.append('photo', { uri: photoUri, name: filename, type: mimeType } as any);

      const res  = await fetch(`${BASE_URL}/attendance`, {
        method : 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body   : formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus('error');
        Alert.alert('Gagal', data.message ?? 'Terjadi kesalahan saat absen.');
        return;
      }

      const record: AbsenRecord = {
        id       : data.id?.toString() ?? Date.now().toString(),
        type,
        timestamp: new Date(data.created_at ?? Date.now()),
        location : locationName,
        coords   : { lat: location.coords.latitude, lng: location.coords.longitude },
        photoUri,
      };

      if (type === 'masuk') {
        setAbsenMasuk(record);
        setStatusMasuk('success');
      } else {
        setAbsenPulang(record);
        setStatusPulang('success');
      }

      Alert.alert('Berhasil! ✅', `Absen ${type === 'masuk' ? 'masuk' : 'pulang'} tercatat pukul ${formatTime(record.timestamp)}`);

    } catch {
      setStatus('error');
      Alert.alert('Error', 'Tidak bisa terhubung ke server. Cek koneksi internet.');
    }
  }

  // ─── Render: Overlay Kamera ───────────────────────────────────────────────
  if (showCamera) {
    return (
      <View style={styles.cameraContainer}>
        <StatusBar barStyle="light-content" backgroundColor="#000" />
        <CameraView ref={cameraRef} style={StyleSheet.absoluteFill} facing={facing} />

        <View style={styles.cameraOverlay}>
          <View style={styles.cameraFrameTop} />
          <View style={styles.cameraFrameRow}>
            <View style={styles.cameraFrameSide} />
            <View style={styles.cameraFrame}>
              <View style={[styles.cameraCorner, styles.cornerTL]} />
              <View style={[styles.cameraCorner, styles.cornerTR]} />
              <View style={[styles.cameraCorner, styles.cornerBL]} />
              <View style={[styles.cameraCorner, styles.cornerBR]} />
            </View>
            <View style={styles.cameraFrameSide} />
          </View>
          <View style={styles.cameraFrameBottom}>
            <Text style={styles.cameraHint}>Posisikan wajah di dalam bingkai</Text>
          </View>
        </View>

        <View style={[styles.cameraControls, { paddingBottom: insets.bottom + 24 }]}>
          <TouchableOpacity style={styles.camCancelBtn} onPress={() => setShowCamera(false)}>
            <Text style={styles.camCancelText}>Batal</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.captureBtn} onPress={takePhoto}>
            <View style={styles.captureBtnInner} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.camFlipBtn} onPress={() => setFacing(f => f === 'front' ? 'back' : 'front')}>
            <Text style={styles.camFlipText}>Balik</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // ─── Render: Layar Utama ──────────────────────────────────────────────────
  const sudahMasuk  = absenMasuk  !== null;
  const sudahPulang = absenPulang !== null;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={WHITE} />

      <View style={styles.blobTop} />
      <View style={styles.blobBottom} />

      <Animated.View style={[styles.inner, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.75}>
            <Text style={styles.backBtnText}>← Kembali</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Absensi</Text>
          <View style={{ width: 72 }} />
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>

          {/* ── Kartu Jam ── */}
          <View style={styles.clockCard}>
            <Text style={styles.clockDate}>{formatDate(now)}</Text>
            <Text style={styles.clockTime}>{formatTime(now)}</Text>
            <Text style={styles.clockWib}>WIB</Text>
          </View>

          {/* ── Kartu GPS ── */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <Text style={styles.sectionIcon}>📍</Text>
              </View>
              <Text style={styles.sectionTitle}>Lokasi GPS</Text>
              <View style={[
                styles.gpsBadge,
                gpsStatus === 'ok'    ? styles.gpsBadgeGreen :
                gpsStatus === 'error' ? styles.gpsBadgeRed   :
                styles.gpsBadgeGray,
              ]}>
                {gpsStatus === 'loading' && (
                  <ActivityIndicator size="small" color={GRAY_TEXT} style={{ marginRight: 4 }} />
                )}
                <Text style={[
                  styles.gpsBadgeText,
                  gpsStatus === 'ok'    ? { color: GREEN }    :
                  gpsStatus === 'error' ? { color: RED }      :
                  { color: GRAY_TEXT },
                ]}>
                  {gpsStatus === 'ok' ? 'Terkunci' : gpsStatus === 'error' ? 'Gagal' : 'Memuat...'}
                </Text>
              </View>
            </View>

            <Animated.View style={[styles.gpsBody, gpsStatus === 'ok' && { transform: [{ scale: pulseAnim }] }]}>
              <View style={[styles.gpsPinCircle, gpsStatus === 'ok' && styles.gpsPinCircleGreen]}>
                <Text style={styles.gpsPinText}>📡</Text>
              </View>
            </Animated.View>

            <Text style={styles.locationName}>{locationName}</Text>
            {location && (
              <Text style={styles.locationCoord}>
                {coordStr(location.coords.latitude, location.coords.longitude)}
              </Text>
            )}
            {location && (
              <View style={styles.accuracyRow}>
                <View style={styles.accuracyDot} />
                <Text style={styles.accuracyText}>Akurasi ±{Math.round(location.coords.accuracy ?? 0)}m</Text>
              </View>
            )}
            <View style={styles.accuracyRow}>
              <View style={[styles.accuracyDot, { backgroundColor: dalamRadius ? GREEN : RED }]} />
              <Text style={[styles.accuracyText, { color: dalamRadius ? GREEN : RED }]}>
                {jarakMeter !== null
                  ? dalamRadius
                    ? `Dalam area kantor (${jarakMeter}m dari TPS)`
                    : `Di luar area kantor (${jarakMeter}m dari TPS)`
                  : 'Menghitung jarak...'}
              </Text>
            </View>
          </View>

          {/* ── Kartu Kamera ── */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <Text style={styles.sectionIcon}>📷</Text>
              </View>
              <Text style={styles.sectionTitle}>Foto Selfie</Text>
              {photoUri && (
                <View style={styles.gpsBadge}>
                  <View style={[styles.statusDot, { backgroundColor: GREEN }]} />
                  <Text style={[styles.gpsBadgeText, { color: GREEN }]}>Siap</Text>
                </View>
              )}
            </View>

            <TouchableOpacity style={styles.cameraPreviewBox} onPress={openCamera} activeOpacity={0.85}>
              {photoUri ? (
                <View style={{ flex: 1 }}>
                  <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  <View style={styles.photoOverlay}>
                    <Text style={styles.photoOverlayText}>Ketuk untuk mengambil ulang</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.cameraPlaceholder}>
                  <Text style={styles.cameraPlaceholderIcon}>📸</Text>
                  <Text style={styles.cameraPlaceholderText}>Ketuk untuk membuka kamera</Text>
                  <Text style={styles.cameraPlaceholderSub}>Diperlukan untuk verifikasi absen</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* ── Kartu Rekam Absensi ── */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <Text style={styles.sectionIcon}>✍️</Text>
              </View>
              <Text style={styles.sectionTitle}>Rekam Absensi</Text>
            </View>

            <View style={styles.absenRequirements}>
              <Requirement label="GPS Aktif"          met={gpsStatus === 'ok'} />
              <Requirement label="Dalam Area Kantor"  met={dalamRadius} />
              <Requirement label="Foto Selfie"        met={photoUri !== null} />
            </View>

            <View style={styles.absenBtnRow}>
              {/* Tombol Absen Masuk */}
              <TouchableOpacity
                style={[
                  styles.absenBtn,
                  styles.absenBtnIn,
                  (sudahMasuk || statusMasuk === 'loading') && styles.absenBtnDone,
                ]}
                onPress={() => !sudahMasuk && handleAbsen('masuk')}
                activeOpacity={sudahMasuk ? 1 : 0.85}
                disabled={sudahMasuk || statusMasuk === 'loading'}
              >
                {statusMasuk === 'loading' ? (
                  <ActivityIndicator color={WHITE} />
                ) : (
                  <>
                    <Text style={styles.absenBtnIcon}>{sudahMasuk ? '✓' : '🟢'}</Text>
                    <Text style={styles.absenBtnLabel}>Absen Masuk</Text>
                    {sudahMasuk && absenMasuk && (
                      <Text style={styles.absenBtnTime}>{formatTime(absenMasuk.timestamp)}</Text>
                    )}
                  </>
                )}
              </TouchableOpacity>

              {/* Tombol Absen Pulang */}
              <TouchableOpacity
                style={[
                  styles.absenBtn,
                  styles.absenBtnOut,
                  (!sudahMasuk || sudahPulang || statusPulang === 'loading') && styles.absenBtnDisabled,
                ]}
                onPress={() => sudahMasuk && !sudahPulang && handleAbsen('pulang')}
                activeOpacity={(!sudahMasuk || sudahPulang) ? 1 : 0.85}
                disabled={!sudahMasuk || sudahPulang || statusPulang === 'loading'}
              >
                {statusPulang === 'loading' ? (
                  <ActivityIndicator color={WHITE} />
                ) : (
                  <>
                    <Text style={styles.absenBtnIcon}>{sudahPulang ? '✓' : '🔴'}</Text>
                    <Text style={[styles.absenBtnLabel, !sudahMasuk && { color: GRAY_TEXT }]}>
                      Absen Pulang
                    </Text>
                    {sudahPulang && absenPulang && (
                      <Text style={styles.absenBtnTime}>{formatTime(absenPulang.timestamp)}</Text>
                    )}
                  </>
                )}
              </TouchableOpacity>
            </View>

            <Text style={styles.absenNote}>
              {!sudahMasuk
                ? 'Absen masuk terlebih dahulu sebelum absen pulang'
                : sudahPulang
                ? 'Absensi hari ini sudah lengkap 🎉'
                : 'Absen masuk berhasil. Jangan lupa absen pulang!'}
            </Text>
          </View>

          {/* ── Kartu Riwayat Absen ── */}
          <View style={[styles.sectionCard, { marginBottom: 0 }]}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconWrap}>
                <Text style={styles.sectionIcon}>🗂️</Text>
              </View>
              <Text style={styles.sectionTitle}>Riwayat Absen</Text>
            </View>

            {allRiwayat.length === 0 ? (
              <Text style={styles.emptyText}>Belum ada riwayat absensi</Text>
            ) : (
              allRiwayat.map((item) => (
                <View key={item.id} style={styles.riwayatRow}>
                  <View style={[
                    styles.riwayatTypeBadge,
                    item.type === 'masuk' ? styles.riwayatBadgeMasuk : styles.riwayatBadgePulang,
                  ]}>
                    <Text style={[
                      styles.riwayatTypeTxt,
                      { color: item.type === 'masuk' ? GREEN : BLUE_MID },
                    ]}>
                      {item.type === 'masuk' ? 'Masuk' : 'Pulang'}
                    </Text>
                  </View>
                  <View style={styles.riwayatMid}>
                    <Text style={styles.riwayatTimestamp}>{formatShort(item.timestamp)}</Text>
                    <Text style={styles.riwayatLocation} numberOfLines={1}>{item.location}</Text>
                  </View>
                  {item.photoUri ? (
                    <Image source={{ uri: item.photoUri }} style={styles.riwayatPhotoThumb} />
                  ) : (
                    <View style={[styles.riwayatPhotoThumb, { backgroundColor: GRAY_BG, alignItems: 'center', justifyContent: 'center' }]}>
                      <Text style={{ fontSize: 14 }}>—</Text>
                    </View>
                  )}
                </View>
              ))
            )}
          </View>

        </ScrollView>
      </Animated.View>
    </View>
  );
}

// ─── Komponen: Requirement Item ───────────────────────────────────────────────
function Requirement({ label, met }: { label: string; met: boolean }) {
  return (
    <View style={reqStyles.row}>
      <View style={[reqStyles.dot, { backgroundColor: met ? GREEN : GRAY_BORDER }]} />
      <Text style={[reqStyles.label,  { color: met ? DARK_TEXT : GRAY_TEXT }]}>{label}</Text>
      <Text style={[reqStyles.status, { color: met ? GREEN     : GRAY_TEXT }]}>{met ? 'Siap' : 'Belum'}</Text>
    </View>
  );
}

const reqStyles = StyleSheet.create({
  row   : { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  dot   : { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  label : { flex: 1, fontSize: 13, fontWeight: '500' },
  status: { fontSize: 12, fontWeight: '600' },
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WHITE,
  },
  blobTop: {
    position: 'absolute',
    top: -60, right: -60,
    width: 220, height: 220,
    borderRadius: 110,
    backgroundColor: BLUE_SOFT,
    opacity: 0.4,
  },
  blobBottom: {
    position: 'absolute',
    bottom: -80, left: -60,
    width: 200, height: 200,
    borderRadius: 100,
    backgroundColor: ORANGE_SOFT,
    opacity: 0.5,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 18,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    marginBottom: 4,
  },
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: GRAY_BORDER,
    width: 96,
  },
  backBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: GRAY_TEXT,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: DARK_TEXT,
    letterSpacing: -0.3,
  },

  // Kartu Jam
  clockCard: {
    backgroundColor: BLUE_DEEP,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingVertical: 20,
    marginBottom: 14,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  clockDate: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    fontWeight: '500',
    marginBottom: 6,
    textAlign: 'center',
  },
  clockTime: {
    fontSize: 48,
    fontWeight: '900',
    color: WHITE,
    letterSpacing: -1.5,
  },
  clockWib: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.55)',
    fontWeight: '600',
    marginTop: 2,
    letterSpacing: 2,
  },

  // Kartu Seksi (umum)
  sectionCard: {
    backgroundColor: GRAY_BG,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
    padding: 16,
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 8,
  },
  sectionIconWrap: {
    width: 34, height: 34,
    borderRadius: 10,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },
  sectionIcon:  { fontSize: 18 },
  sectionTitle: { flex: 1, fontSize: 15, fontWeight: '700', color: DARK_TEXT },

  // Badge GPS
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: WHITE,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
    gap: 4,
  },
  gpsBadgeGreen: { backgroundColor: GREEN_SOFT, borderColor: GREEN },
  gpsBadgeRed:   { backgroundColor: RED_SOFT,   borderColor: RED   },
  gpsBadgeGray:  { backgroundColor: WHITE,       borderColor: GRAY_BORDER },
  gpsBadgeText:  { fontSize: 11, fontWeight: '600' },
  statusDot:     { width: 7, height: 7, borderRadius: 4 },

  // GPS Body
  gpsBody: {
    alignItems: 'center',
    marginBottom: 10,
  },
  gpsPinCircle: {
    width: 64, height: 64,
    borderRadius: 32,
    backgroundColor: BLUE_SOFT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gpsPinCircleGreen: { backgroundColor: GREEN_SOFT },
  gpsPinText:        { fontSize: 30 },
  locationName: {
    fontSize: 14,
    fontWeight: '700',
    color: DARK_TEXT,
    textAlign: 'center',
    marginBottom: 2,
  },
  locationCoord: {
    fontSize: 11,
    color: GRAY_TEXT,
    textAlign: 'center',
    marginBottom: 8,
  },
  accuracyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  accuracyDot:  { width: 6, height: 6, borderRadius: 3, backgroundColor: GREEN },
  accuracyText: { fontSize: 11, color: GREEN, fontWeight: '500' },

  // Kamera
  cameraPreviewBox: {
    height: 140,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: GRAY_BORDER,
    borderStyle: 'dashed',
  },
  cameraPlaceholder: {
    flex: 1,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  cameraPlaceholderIcon: { fontSize: 36 },
  cameraPlaceholderText: { fontSize: 13, fontWeight: '600', color: DARK_TEXT },
  cameraPlaceholderSub:  { fontSize: 11, color: GRAY_TEXT },
  photoOverlay: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingVertical: 6,
    alignItems: 'center',
  },
  photoOverlayText: { fontSize: 11, color: WHITE, fontWeight: '500' },

  // Tombol Absen
  absenRequirements: {
    backgroundColor: WHITE,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
  },
  absenBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 10,
  },
  absenBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 2,
  },
  absenBtnIn: {
    backgroundColor: ORANGE,
    shadowColor: ORANGE,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  absenBtnOut: {
    backgroundColor: BLUE_DEEP,
    shadowColor: BLUE_DEEP,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 5,
  },
  absenBtnDone:     { backgroundColor: GREEN,        shadowColor: GREEN },
  absenBtnDisabled: { backgroundColor: GRAY_BORDER,  shadowOpacity: 0, elevation: 0 },
  absenBtnIcon:     { fontSize: 18 },
  absenBtnLabel:    { color: WHITE, fontSize: 13, fontWeight: '700' },
  absenBtnTime:     { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '500' },
  absenNote: {
    textAlign: 'center',
    fontSize: 11,
    color: GRAY_TEXT,
    lineHeight: 16,
  },

  // Riwayat
  emptyText: {
    textAlign: 'center',
    fontSize: 13,
    color: GRAY_TEXT,
    paddingVertical: 16,
  },
  riwayatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: WHITE,
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: GRAY_BORDER,
    gap: 10,
  },
  riwayatTypeBadge:  { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  riwayatBadgeMasuk: { backgroundColor: GREEN_SOFT },
  riwayatBadgePulang:{ backgroundColor: BLUE_SOFT  },
  riwayatTypeTxt:    { fontSize: 12, fontWeight: '700' },
  riwayatMid:        { flex: 1 },
  riwayatTimestamp:  { fontSize: 13, fontWeight: '600', color: DARK_TEXT },
  riwayatLocation:   { fontSize: 11, color: GRAY_TEXT, marginTop: 1 },
  riwayatPhotoThumb: { width: 36, height: 36, borderRadius: 10, overflow: 'hidden' },

  // Overlay Kamera
  cameraContainer: { flex: 1, backgroundColor: '#000' },
  cameraOverlay:   { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  cameraFrameTop:  { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  cameraFrameRow:  { flexDirection: 'row' },
  cameraFrameSide: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  cameraFrame: {
    width: width * 0.65,
    height: width * 0.65,
    position: 'relative',
  },
  cameraFrameBottom: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    paddingTop: 16,
  },
  cameraHint: { color: WHITE, fontSize: 13, fontWeight: '500', opacity: 0.8 },
  cameraCorner: {
    position: 'absolute',
    width: 22, height: 22,
    borderColor: WHITE,
    borderWidth: 3,
  },
  cornerTL: { top: 0,    left: 0,   borderRightWidth: 0,  borderBottomWidth: 0 },
  cornerTR: { top: 0,    right: 0,  borderLeftWidth: 0,   borderBottomWidth: 0 },
  cornerBL: { bottom: 0, left: 0,   borderRightWidth: 0,  borderTopWidth: 0    },
  cornerBR: { bottom: 0, right: 0,  borderLeftWidth: 0,   borderTopWidth: 0    },

  // Kontrol Kamera
  cameraControls: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 40,
    paddingTop: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  captureBtn: {
    width: 72, height: 72,
    borderRadius: 36,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  captureBtnInner: { width: 56, height: 56, borderRadius: 28, backgroundColor: WHITE },
  camCancelBtn:    { paddingVertical: 10, paddingHorizontal: 14 },
  camCancelText:   { color: WHITE, fontSize: 15, fontWeight: '600' },
  camFlipBtn:      { paddingVertical: 10, paddingHorizontal: 14 },
  camFlipText:     { color: WHITE, fontSize: 15, fontWeight: '600' },
});