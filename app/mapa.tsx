import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { Pacifico_400Regular, useFonts } from '@expo-google-fonts/pacifico';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../config/firebase';
import { MAI_THEME } from '../config/theme';

let WebViewComponent: any = null;
if (Platform.OS !== 'web') {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    WebViewComponent = require('react-native-webview').WebView;
  } catch {
    WebViewComponent = null;
  }
}

interface Tesoro {
  id: string;
  titulo: string;
  codigoQr: string;
  latitud: number;
  longitud: number;
  estado: 'disponible' | 'encontrado';
}

interface TesoroConDistancia extends Tesoro {
  distanceMeters: number;
  isNearest: boolean;
}

// Coordenadas por defecto en Tafí Viejo, Tucumán
const DEFAULT_LAT = -26.7325;
const DEFAULT_LNG = -65.2594;
// 100 m de diámetro => 50 m de radio para L.circle
const ZONE_DIAMETER_METERS = 100;
const ZONE_RADIUS_METERS = ZONE_DIAMETER_METERS / 2;

function parseCoord(val: unknown): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().replace(',', '.');
    return Number(normalized);
  }
  return NaN;
}

function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function getTempFeedback(nearest: TesoroConDistancia | null) {
  if (!nearest) {
    return {
      label: 'Buscando señal...',
      detail: 'Por ahora no hay regalos activos. ¡Atentx al Instagram @maicosmetics.tuc!',
      color: MAI_THEME.textMuted,
    };
  }

  const distanceMeters = nearest.distanceMeters;
  const edgeDistance = Math.max(0, Math.round(distanceMeters - ZONE_RADIUS_METERS));

  if (distanceMeters <= ZONE_RADIUS_METERS) {
    return {
      label: '¡Caliente, caliente!',
      detail:
        distanceMeters < 15
          ? 'Estás muy cerca de un regalo sorpresa. ¡Buscá el voucher y cargá su código!'
          : `Estás adentro de una zona de ${ZONE_DIAMETER_METERS} m (~${Math.round(distanceMeters)} m al centro).`,
      color: MAI_THEME.hot,
    };
  }

  if (distanceMeters <= 250) {
    return {
      label: 'Tibio, tibio...',
      detail: `El regalo más cercano está a unos ${edgeDistance} m del borde de su zona.`,
      color: MAI_THEME.warm,
    };
  }

  return {
    label: 'Frío, frío...',
    detail: `El regalo más cercano está a unos ${edgeDistance} m de su zona.`,
    color: MAI_THEME.cold,
  };
}

function buildLeafletHtml(params: {
  userLat: number;
  userLng: number;
  tesoros: TesoroConDistancia[];
  radiusMeters: number;
  diameterMeters: number;
  recenterNonce: number;
}) {
  const { userLat, userLng, tesoros, radiusMeters, diameterMeters, recenterNonce } = params;

  const serializedTesoros = JSON.stringify(
    tesoros.map((t, idx) => ({
      id: t.id,
      numero: idx + 1,
      lat: t.latitud,
      lng: t.longitud,
      distanceMeters: Math.round(t.distanceMeters),
      isNearest: t.isNearest,
    }))
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      width: 100%;
      height: 100%;
      margin: 0;
      padding: 0;
      background: #E8F1F5;
    }
    .zone-pill {
      background: rgba(255, 255, 255, 0.95);
      color: #4A152B;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-weight: 700;
      font-size: 11px;
      padding: 5px 10px;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.14);
      white-space: nowrap;
      border: 1px solid rgba(216, 58, 118, 0.25);
      text-align: center;
    }
    .zone-pill--nearest {
      background: #FFF0F6;
      border-color: #D83A76;
      color: #8B1545;
    }
    .user-dot-wrap {
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .user-dot {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #D83A76;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(74, 21, 43, 0.45);
    }
    .leaflet-control-attribution {
      font-size: 9px !important;
      background: rgba(255, 255, 255, 0.72) !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const userLat = ${userLat};
    const userLng = ${userLng};
    const tesoros = ${serializedTesoros};
    const radiusMeters = ${radiusMeters};
    const diameterMeters = ${diameterMeters};
    const nonce = ${recenterNonce};

    const map = L.map('map', {
      zoomControl: false,
      attributionControl: true,
      minZoom: 13
    }).setView([userLat, userLng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap'
    }).addTo(map);

    const userIcon = L.divIcon({
      className: '',
      html: '<div class="user-dot-wrap"><div class="user-dot"></div></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12]
    });

    L.marker([userLat, userLng], { icon: userIcon, zIndexOffset: 600 }).addTo(map);

    const bounds = [[userLat, userLng]];

    tesoros.forEach((t, i) => {
      try {
        if (
          typeof t.lat !== 'number' ||
          typeof t.lng !== 'number' ||
          Number.isNaN(t.lat) ||
          Number.isNaN(t.lng)
        ) {
          return;
        }

        const isNearest = !!t.isNearest;

        L.circle([t.lat, t.lng], {
          radius: radiusMeters,
          color: isNearest ? '#D83A76' : '#2B6CB0',
          weight: isNearest ? 3 : 2.5,
          dashArray: isNearest ? undefined : '6, 6',
          fillColor: isNearest ? '#F472B6' : '#63B3ED',
          fillOpacity: isNearest ? 0.25 : 0.18
        }).addTo(map);

        L.circleMarker([t.lat, t.lng], {
          radius: 5,
          color: '#FFFFFF',
          weight: 2,
          fillColor: isNearest ? '#D83A76' : '#2B6CB0',
          fillOpacity: 1
        }).addTo(map);

        const labelText = (isNearest ? '★ ' : '') + 'Regalo sorpresa (' + diameterMeters + ' m)';
        const zoneLabel = L.divIcon({
          className: '',
          html: '<div class="zone-pill ' + (isNearest ? 'zone-pill--nearest' : '') + '">' + labelText + '</div>',
          iconSize: [185, 28],
          iconAnchor: [92, 36]
        });

        L.marker([t.lat, t.lng], {
          icon: zoneLabel,
          interactive: false,
          zIndexOffset: isNearest ? 500 : 100
        }).addTo(map);

        if (isNearest) {
          L.polyline([[userLat, userLng], [t.lat, t.lng]], {
            color: '#D83A76',
            weight: 3,
            dashArray: '6, 6',
            opacity: 0.85
          }).addTo(map);
        }

        bounds.push([t.lat, t.lng]);
      } catch (err) {
        console.error('Error dibujando tesoro #' + i, t, err);
      }
    });

    if (tesoros.length > 0) {
      if (nonce === 0) {
        const validBounds = L.latLngBounds(bounds);
        map.fitBounds(validBounds, { padding: [60, 60], maxZoom: 16 });
        if (map.getZoom() < 14) {
          map.setView([userLat, userLng], 15);
        }
      } else {
        map.setView([userLat, userLng], 17, { animate: true });
      }
    } else {
      map.setView([userLat, userLng], 15);
    }
  </script>
</body>
</html>`;
}

export default function MapaScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();

  const [fontsLoaded] = useFonts({
    Pacifico_400Regular,
    Montserrat_800ExtraBold,
  });

  const initialLat = params.lat ? parseCoord(params.lat) : DEFAULT_LAT;
  const initialLng = params.lng ? parseCoord(params.lng) : DEFAULT_LNG;

  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number }>({
    lat: Number.isNaN(initialLat) ? DEFAULT_LAT : initialLat,
    lng: Number.isNaN(initialLng) ? DEFAULT_LNG : initialLng,
  });
  const [tesoros, setTesoros] = useState<Tesoro[]>([]);
  const [loadingTesoros, setLoadingTesoros] = useState(true);
  const [recenterNonce, setRecenterNonce] = useState(0);
  const [webViewKey, setWebViewKey] = useState(0);

  const NativeWebViewRef = useRef<any>(null);

  useEffect(() => {
    const q = query(collection(db, 'tesoros'), where('estado', '==', 'disponible'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: Tesoro[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            titulo: data.titulo || 'Regalo MAI',
            codigoQr: data.codigoQr || '',
            latitud: parseCoord(data.latitud),
            longitud: parseCoord(data.longitud),
            estado: data.estado === 'encontrado' ? 'encontrado' : 'disponible',
          };
        });
        const validos = list.filter(
          (t) =>
            Number.isFinite(t.latitud) &&
            Number.isFinite(t.longitud) &&
            !(t.latitud === 0 && t.longitud === 0)
        );
        setTesoros(validos);
        setLoadingTesoros(false);
      },
      (err) => {
        console.error('Error escuchando tesoros disponibles:', err);
        setLoadingTesoros(false);
      }
    );

    return () => unsub();
  }, []);

  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    let cancelled = false;

    const startWatching = async () => {
      try {
        if (Platform.OS === 'web') {
          if (typeof navigator !== 'undefined' && navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                if (!cancelled) {
                  setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
                }
              },
              () => {}
            );
          }
          return;
        }

        const { status } = await Location.getForegroundPermissionsAsync();
        if (status !== 'granted') return;

        sub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 4000,
            distanceInterval: 3,
          },
          (loc) => {
            if (!cancelled) {
              setUserCoords({
                lat: loc.coords.latitude,
                lng: loc.coords.longitude,
              });
            }
          }
        );
      } catch (e) {
        console.warn('No se pudo seguir la ubicación:', e);
      }
    };

    startWatching();

    return () => {
      cancelled = true;
      if (sub) sub.remove();
    };
  }, []);

  const tesorosConDistancia = useMemo<TesoroConDistancia[]>(() => {
    if (tesoros.length === 0) return [];

    const withDist = tesoros.map((item) => ({
      ...item,
      distanceMeters: getDistanceMeters(userCoords.lat, userCoords.lng, item.latitud, item.longitud),
      isNearest: false,
    }));

    let nearestIdx = 0;
    for (let i = 1; i < withDist.length; i++) {
      if (withDist[i].distanceMeters < withDist[nearestIdx].distanceMeters) {
        nearestIdx = i;
      }
    }
    withDist[nearestIdx].isNearest = true;

    return withDist;
  }, [tesoros, userCoords.lat, userCoords.lng]);

  const nearestTesoro = useMemo(
    () => tesorosConDistancia.find((t) => t.isNearest) ?? null,
    [tesorosConDistancia]
  );

  const feedback = useMemo(() => getTempFeedback(nearestTesoro), [nearestTesoro]);

  const handleRecenter = async () => {
    setRecenterNonce((n) => n + 1);
    setWebViewKey((k) => k + 1);
    try {
      if (Platform.OS !== 'web') {
        const current = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        setUserCoords({ lat: current.coords.latitude, lng: current.coords.longitude });
      }
    } catch {
      // Mantiene las últimas coordenadas válidas
    }
  };

  const handleOpenCodeEntry = () => {
    router.push('/escaner' as any);
  };

  const mapHtml = useMemo(
    () =>
      buildLeafletHtml({
        userLat: userCoords.lat,
        userLng: userCoords.lng,
        tesoros: tesorosConDistancia,
        radiusMeters: ZONE_RADIUS_METERS,
        diameterMeters: ZONE_DIAMETER_METERS,
        recenterNonce,
      }),
    [userCoords.lat, userCoords.lng, tesorosConDistancia, recenterNonce]
  );

  if (!fontsLoaded) {
    return null;
  }

  const remainingCount = tesoros.length;
  const counterLabel =
    remainingCount === 1
      ? 'Quedan 1 regalo · ¡se agotan!'
      : `Quedan ${remainingCount} regalos · ¡se agotan!`;

  return (
    <View style={styles.screen}>
      {/* Mapa de fondo a pantalla completa */}
      <View style={styles.mapLayer}>
        {Platform.OS === 'web' ? (
          <iframe
            key={webViewKey}
            title="Mapa Tesoros MAI"
            srcDoc={mapHtml}
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        ) : WebViewComponent ? (
          <WebViewComponent
            key={webViewKey}
            ref={NativeWebViewRef}
            originWhitelist={['*']}
            source={{ html: mapHtml, baseUrl: 'https://localhost' }}
            javaScriptEnabled
            domStorageEnabled
            mixedContentMode="always"
            setSupportMultipleWindows={false}
            style={styles.webview}
          />
        ) : (
          <View style={styles.fallbackMapBox}>
            <Text style={styles.fallbackTitle}>Tesoros Mai</Text>
            <Text style={styles.fallbackBrand}>BY MAI COSMETICS</Text>
            <Text style={styles.fallbackSub}>
              Falta react-native-webview para mostrar el mapa en Android.
            </Text>
            <Text style={styles.fallbackSub}>
              Tu GPS: {userCoords.lat.toFixed(5)}, {userCoords.lng.toFixed(5)}
            </Text>
            {nearestTesoro ? (
              <Text style={styles.fallbackSub}>
                Más cercano ({ZONE_DIAMETER_METERS} m Ø): {nearestTesoro.latitud.toFixed(5)},{' '}
                {nearestTesoro.longitud.toFixed(5)}
              </Text>
            ) : null}
          </View>
        )}
      </View>

      {/* Barra superior: Logo + Contador */}
      <View style={[styles.topOverlay, { top: Math.max(insets.top + 10, 18) }]}>
        <TouchableOpacity
          style={styles.logoBadge}
          onPress={() => router.replace('/' as any)}
          activeOpacity={0.85}
        >
          <Image
            source={require('../assets/images/logo-mai.png')}
            style={styles.logoImg}
            resizeMode="cover"
          />
        </TouchableOpacity>

        <View style={styles.counterPill}>
          {loadingTesoros ? (
            <ActivityIndicator size="small" color={MAI_THEME.primary} />
          ) : (
            <Text style={styles.counterPillText}>{counterLabel}</Text>
          )}
        </View>
      </View>

      {/* Controles inferiores: Tarjeta de pista + Botón recentrar + Ingresar código */}
      <View
        style={[
          styles.bottomOverlay,
          { paddingBottom: Math.max(insets.bottom + 28, Platform.OS === 'web' ? 68 : 36) },
        ]}
      >
        <View style={styles.infoAndRecenterRow}>
          <View style={styles.clueCard}>
            <View style={styles.clueHeader}>
              <View style={[styles.statusDot, { backgroundColor: feedback.color }]} />
              <Text style={[styles.clueTitle, { color: feedback.color }]}>{feedback.label}</Text>
            </View>
            <Text style={styles.clueDetail}>{feedback.detail}</Text>
          </View>

          <TouchableOpacity
            style={styles.recenterBtn}
            onPress={handleRecenter}
            activeOpacity={0.85}
            accessibilityLabel="Centrar en mi ubicación"
          >
            <View style={styles.recenterOuter}>
              <View style={styles.recenterInner} />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.codeButton}
          onPress={handleOpenCodeEntry}
          activeOpacity={0.88}
        >
          <Text style={styles.codeButtonText}>Ingresar código</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: MAI_THEME.background,
    position: 'relative',
  },
  mapLayer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#E3EEF5',
    zIndex: 1,
  },
  webview: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
  },
  fallbackMapBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: MAI_THEME.background,
  },
  fallbackTitle: {
    fontFamily: 'Pacifico_400Regular',
    fontSize: 32,
    lineHeight: 46,
    color: '#C23B6C',
    marginBottom: 2,
  },
  fallbackBrand: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 12,
    letterSpacing: 1.6,
    color: MAI_THEME.primaryDark,
    marginBottom: 10,
  },
  fallbackSub: {
    fontSize: 14,
    color: MAI_THEME.textMuted,
    marginBottom: 4,
    textAlign: 'center',
  },
  topOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    zIndex: 1000,
    elevation: 10,
  },
  logoBadge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: MAI_THEME.surface,
    borderWidth: 2.5,
    borderColor: MAI_THEME.primary,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  counterPill: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: MAI_THEME.secondary,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  counterPillText: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 12.5,
    letterSpacing: 0.4,
    color: MAI_THEME.textMain,
  },
  bottomOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 0,
    gap: 12,
    zIndex: 1000,
    elevation: 10,
  },
  infoAndRecenterRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  clueCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(216, 58, 118, 0.18)',
    elevation: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  clueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  clueTitle: {
    fontFamily: 'Pacifico_400Regular',
    fontSize: 22,
    lineHeight: 32,
  },
  clueDetail: {
    fontSize: 13.5,
    lineHeight: 19,
    color: MAI_THEME.textMuted,
    fontWeight: '500',
  },
  recenterBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: MAI_THEME.secondary,
    elevation: 7,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
  },
  recenterOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: MAI_THEME.textMain,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recenterInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: MAI_THEME.primary,
  },
  codeButton: {
    width: '100%',
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 17,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: MAI_THEME.primaryDark,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  codeButtonText: {
    fontFamily: 'Montserrat_800ExtraBold',
    color: '#FFFFFF',
    fontSize: 15,
    letterSpacing: 1,
  },
});