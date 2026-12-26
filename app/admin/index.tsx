import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { db } from '../../config/firebase';
import { MAI_THEME } from '../../config/theme';

interface Tesoro {
  id: string;
  titulo: string;
  codigoQr: string;
  latitud: number;
  longitud: number;
  estado: 'disponible' | 'encontrado';
  codigoCanje?: string;
}

const DEFAULT_LAT = '-26.7325';
const DEFAULT_LNG = '-65.2594';

function AdminControlMap({
  tesoros,
  focusLat,
  focusLng,
  mapKey,
}: {
  tesoros: Tesoro[];
  focusLat: number;
  focusLng: number;
  mapKey: number;
}) {
  const containerId = useMemo(() => `mai-admin-control-map-${mapKey}`, [mapKey]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;

    let mapInstance: any = null;
    let cancelled = false;

    const initAdminMap = async () => {
      const L = await import('leaflet');
      if (cancelled) return;

      if (!document.getElementById('leaflet-css-link')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css-link';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }

      const el = document.getElementById(containerId);
      if (!el) return;

      const initialLat = tesoros.length > 0 ? tesoros[0].latitud : focusLat;
      const initialLng = tesoros.length > 0 ? tesoros[0].longitud : focusLng;

      mapInstance = L.map(el).setView([initialLat, initialLng], 15);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19,
      }).addTo(mapInstance);

      const boundsPoints: [number, number][] = [];

      for (const item of tesoros) {
        if (Number.isNaN(item.latitud) || Number.isNaN(item.longitud)) continue;
        const isAvail = item.estado === 'disponible';
        const markerColor = isAvail ? MAI_THEME.primary : '#757575';

        boundsPoints.push([item.latitud, item.longitud]);

        L.circleMarker([item.latitud, item.longitud], {
          radius: 10,
          fillColor: markerColor,
          color: '#FFFFFF',
          weight: 2.5,
          opacity: 1,
          fillOpacity: isAvail ? 0.95 : 0.65,
        })
          .addTo(mapInstance)
          .bindPopup(
            `<strong>${item.titulo}</strong><br/>Estado: ${
              isAvail ? 'DISPONIBLE' : 'ENCONTRADO'
            }<br/>Código: ${item.codigoQr}${
              item.codigoCanje ? `<br/>Canje: ${item.codigoCanje}` : ''
            }`
          );
      }

      if (boundsPoints.length > 1) {
        mapInstance.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 16 });
      } else if (boundsPoints.length === 1) {
        mapInstance.setView(boundsPoints[0], 16);
      } else {
        mapInstance.setView([focusLat, focusLng], 15);
      }
    };

    initAdminMap();

    return () => {
      cancelled = true;
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [containerId, tesoros, focusLat, focusLng]);

  if (Platform.OS !== 'web') {
    return (
      <View style={styles.nativeMapBox}>
        <Text style={styles.nativeMapTitle}>Mapa de control ({tesoros.length} puntos)</Text>
        <Text style={styles.nativeMapSub}>
          Disponibles: {tesoros.filter((t) => t.estado === 'disponible').length} · Encontrados:{' '}
          {tesoros.filter((t) => t.estado === 'encontrado').length}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.webMapContainer}>
      <div id={containerId} style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

export default function AdminScreen() {
  const router = useRouter();
  const [tesoros, setTesoros] = useState<Tesoro[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [locLoading, setLocLoading] = useState(false);

  const [titulo, setTitulo] = useState('');
  const [codigoVoucher, setCodigoVoucher] = useState('');
  const [latitud, setLatitud] = useState(DEFAULT_LAT);
  const [longitud, setLongitud] = useState(DEFAULT_LNG);
  const [coordsSource, setCoordsSource] = useState<'default' | 'gps' | 'manual'>('default');
  const [mapKey, setMapKey] = useState(0);

  const notify = (title: string, msg: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${msg}`);
    } else {
      Alert.alert(title, msg);
    }
  };

  useEffect(() => {
    const q = query(collection(db, 'tesoros'), orderBy('creadoEn', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Tesoro[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            titulo: data.titulo || 'Premio MAI',
            codigoQr: data.codigoQr || '',
            latitud: Number(data.latitud) || 0,
            longitud: Number(data.longitud) || 0,
            estado: data.estado === 'encontrado' ? 'encontrado' : 'disponible',
            codigoCanje: data.codigoCanje,
          };
        });
        setTesoros(items);
        setLoadingList(false);
        setMapKey((k) => k + 1);
      },
      (error) => {
        console.error('Error escuchando tesoros:', error);
        setLoadingList(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const handleUseCurrentLocation = async () => {
    setLocLoading(true);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setLatitud(pos.coords.latitude.toFixed(6));
            setLongitud(pos.coords.longitude.toFixed(6));
            setCoordsSource('gps');
            setLocLoading(false);
          },
          (err) => {
            setLocLoading(false);
            notify(
              'GPS',
              `No se pudo obtener tu ubicación (${err.code}: ${err.message}). Podés escribirla o revisar permisos.`
            );
          },
          { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
        );
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocLoading(false);
        notify('GPS', 'Permiso de ubicación denegado.');
        return;
      }

      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setLatitud(pos.coords.latitude.toFixed(6));
      setLongitud(pos.coords.longitude.toFixed(6));
      setCoordsSource('gps');
      setLocLoading(false);
    } catch {
      setLocLoading(false);
      notify('GPS', 'Error al leer la ubicación.');
    }
  };

  const handleCreateTesoro = async () => {
    const cleanTitulo = titulo.trim();
    const cleanCode = codigoVoucher.trim().toUpperCase();
    const numLat = parseFloat(latitud.replace(',', '.'));
    const numLng = parseFloat(longitud.replace(',', '.'));

    if (!cleanTitulo || !cleanCode) {
      notify('Campos incompletos', 'Completá el nombre del premio y el código del voucher.');
      return;
    }

    if (Number.isNaN(numLat) || Number.isNaN(numLng)) {
      notify('Coordenadas inválidas', 'Verificá que la latitud y longitud sean números válidos.');
      return;
    }

    setSaving(true);
    try {
      // Se mantiene el campo `codigoQr` en Firestore para compatibilidad con el flujo de canje actual.
      await addDoc(collection(db, 'tesoros'), {
        titulo: cleanTitulo,
        codigoQr: cleanCode,
        latitud: numLat,
        longitud: numLng,
        estado: 'disponible',
        creadoEn: serverTimestamp(),
      });

      setTitulo('');
      setCodigoVoucher('');
      setCoordsSource('default');
      setSaving(false);
      notify('¡Guardado!', `El tesoro "${cleanTitulo}" ya está activo para los jugadores.`);
    } catch (error) {
      console.error('Error guardando tesoro:', error);
      setSaving(false);
      notify('Error', 'No se pudo guardar en Firestore. Revisá las reglas o tu conexión.');
    }
  };

  const handleToggleEstado = async (item: Tesoro) => {
    const nextEstado = item.estado === 'disponible' ? 'encontrado' : 'disponible';
    try {
      await updateDoc(doc(db, 'tesoros', item.id), {
        estado: nextEstado,
      });
    } catch (error) {
      console.error('Error actualizando estado:', error);
    }
  };

  const handleDeleteTesoro = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'tesoros', id));
    } catch (error) {
      console.error('Error eliminando tesoro:', error);
    }
  };

  const disponiblesCount = tesoros.filter((t) => t.estado === 'disponible').length;
  const encontradosCount = tesoros.filter((t) => t.estado === 'encontrado').length;

  const parsedFocusLat = parseFloat(latitud) || parseFloat(DEFAULT_LAT);
  const parsedFocusLng = parseFloat(longitud) || parseFloat(DEFAULT_LNG);

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} style={styles.root}>
      <View style={styles.wrapper}>
        {/* Encabezado */}
        <View style={styles.topBar}>
          <TouchableOpacity style={styles.backChip} onPress={() => router.replace('/' as any)}>
            <Text style={styles.backChipText}>← Inicio</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Panel MAI · Tesoros</Text>
          <View style={styles.counterBadge}>
            <Text style={styles.counterText}>
              {disponiblesCount} disp. · {encontradosCount} enc.
            </Text>
          </View>
        </View>

        {/* Mapa de control en tiempo real */}
        <View style={styles.card}>
          <View style={styles.mapHeaderRow}>
            <Text style={styles.cardTitleNoMargin}>Mapa de control en vivo</Text>
            <View style={styles.legendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: MAI_THEME.primary }]} />
                <Text style={styles.legendText}>Disponible</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#757575' }]} />
                <Text style={styles.legendText}>Encontrado</Text>
              </View>
            </View>
          </View>

          <AdminControlMap
            tesoros={tesoros}
            focusLat={parsedFocusLat}
            focusLng={parsedFocusLng}
            mapKey={mapKey}
          />
        </View>

        {/* Formulario para esconder un nuevo tesoro */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Esconder nuevo producto / descuento</Text>

          <Text style={styles.label}>Premio o descuento</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej: Gloss Labial o 20% OFF"
            placeholderTextColor="#B08596"
            value={titulo}
            onChangeText={setTitulo}
          />

          <Text style={styles.label}>Código del voucher escondido</Text>
          <TextInput
            style={styles.input}
            placeholder="Ej: MAI-VOUCHER-01"
            placeholderTextColor="#B08596"
            autoCapitalize="characters"
            autoCorrect={false}
            value={codigoVoucher}
            onChangeText={setCodigoVoucher}
          />

          <View style={styles.gpsHeaderRow}>
            <Text style={styles.label}>Ubicación del escondite</Text>
            <TouchableOpacity
              style={styles.gpsBtn}
              onPress={handleUseCurrentLocation}
              disabled={locLoading}
            >
              <Text style={styles.gpsBtnText}>
                {locLoading ? 'Buscando GPS...' : '📍 Usar mi ubicación actual'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.coordsRow}>
            <View style={styles.coordBox}>
              <Text style={styles.miniLabel}>Latitud</Text>
              <TextInput
                style={styles.input}
                value={latitud}
                onChangeText={(v) => {
                  setLatitud(v);
                  setCoordsSource('manual');
                }}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.coordBox}>
              <Text style={styles.miniLabel}>Longitud</Text>
              <TextInput
                style={styles.input}
                value={longitud}
                onChangeText={(v) => {
                  setLongitud(v);
                  setCoordsSource('manual');
                }}
                keyboardType="numeric"
              />
            </View>
          </View>

          <Text style={styles.miniLabel}>
            Origen de coordenadas:{' '}
            {coordsSource === 'gps'
              ? 'GPS actualizado'
              : coordsSource === 'manual'
                ? 'Manual'
                : 'Por defecto (revisá antes de guardar)'}
          </Text>

          <TouchableOpacity
            style={[styles.saveBtn, saving && { opacity: 0.75 }]}
            onPress={handleCreateTesoro}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>Guardar ubicación del tesoro</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Listado y control de tesoros */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Control de tesoros ({tesoros.length})</Text>

          {loadingList ? (
            <ActivityIndicator color={MAI_THEME.primary} style={{ marginVertical: 20 }} />
          ) : tesoros.length === 0 ? (
            <Text style={styles.emptyText}>
              Todavía no cargaste ningún tesoro. Usá el formulario de arriba para esconder el primero.
            </Text>
          ) : (
            tesoros.map((item) => {
              const isAvail = item.estado === 'disponible';
              return (
                <View key={item.id} style={styles.itemRow}>
                  <View style={styles.itemInfo}>
                    <View style={styles.itemTopLine}>
                      <Text style={styles.itemTitle}>{item.titulo}</Text>
                      <View
                        style={[
                          styles.statusTag,
                          { backgroundColor: isAvail ? '#E8F5E9' : '#ECEFF1' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            { color: isAvail ? MAI_THEME.success : '#546E7A' },
                          ]}
                        >
                          {isAvail ? 'DISPONIBLE' : 'ENCONTRADO'}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.itemMeta}>Código: {item.codigoQr}</Text>
                    <Text style={styles.itemMeta}>
                      GPS: {item.latitud.toFixed(5)}, {item.longitud.toFixed(5)}
                    </Text>
                    {item.codigoCanje ? (
                      <Text style={styles.canjeText}>Canje: {item.codigoCanje}</Text>
                    ) : null}
                  </View>

                  <View style={styles.itemActions}>
                    <TouchableOpacity
                      style={styles.smallBtn}
                      onPress={() => handleToggleEstado(item)}
                    >
                      <Text style={styles.smallBtnText}>
                        {isAvail ? 'Marcar listo' : 'Reactivar'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.smallBtn, styles.deleteBtn]}
                      onPress={() => handleDeleteTesoro(item.id)}
                    >
                      <Text style={[styles.smallBtnText, { color: '#C62828' }]}>Borrar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    backgroundColor: MAI_THEME.background,
    ...(Platform.OS === 'web' ? ({ minHeight: '100vh' } as any) : {}),
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 16,
  },
  wrapper: {
    width: '100%',
    maxWidth: 560,
    gap: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  backChip: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MAI_THEME.secondary,
  },
  backChipText: {
    color: MAI_THEME.textMain,
    fontWeight: '700',
    fontSize: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  counterBadge: {
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  counterText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 11,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 6px 18px rgba(74, 21, 43, 0.08)' } as any)
      : { elevation: 3 }),
  },
  mapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MAI_THEME.textMain,
    marginBottom: 14,
  },
  cardTitleNoMargin: {
    fontSize: 18,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontWeight: '700',
    color: MAI_THEME.textMuted,
  },
  webMapContainer: {
    width: '100%',
    height: 260,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3C6D6',
  },
  nativeMapBox: {
    width: '100%',
    height: 150,
    borderRadius: 16,
    backgroundColor: '#FCE4EC',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 6,
  },
  nativeMapTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  nativeMapSub: {
    fontSize: 13,
    fontWeight: '600',
    color: MAI_THEME.textMuted,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: MAI_THEME.textMain,
    marginBottom: 6,
    marginTop: 6,
  },
  miniLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: MAI_THEME.textMuted,
    marginBottom: 4,
    marginTop: 4,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#F3C6D6',
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 14,
    fontSize: 15,
    color: MAI_THEME.textMain,
    backgroundColor: '#FFF9FB',
  },
  gpsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    marginBottom: 4,
    flexWrap: 'wrap',
    gap: 8,
  },
  gpsBtn: {
    backgroundColor: '#FCE4EC',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  gpsBtnText: {
    color: MAI_THEME.primaryDark,
    fontWeight: '700',
    fontSize: 12,
  },
  coordsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  coordBox: {
    flex: 1,
  },
  saveBtn: {
    marginTop: 18,
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  emptyText: {
    fontSize: 14,
    color: MAI_THEME.textMuted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  itemRow: {
    borderTopWidth: 1,
    borderTopColor: '#F6E3EA',
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemInfo: {
    flex: 1,
    gap: 3,
  },
  itemTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  statusTag: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  statusTagText: {
    fontSize: 11,
    fontWeight: '800',
  },
  itemMeta: {
    fontSize: 12,
    color: MAI_THEME.textMuted,
  },
  canjeText: {
    fontSize: 12,
    fontWeight: '700',
    color: MAI_THEME.primary,
    marginTop: 2,
  },
  itemActions: {
    justifyContent: 'center',
    gap: 6,
  },
  smallBtn: {
    backgroundColor: '#FCE4EC',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  smallBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: MAI_THEME.textMain,
  },
  deleteBtn: {
    backgroundColor: '#FFEBEE',
  },
});