import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts, Pacifico_400Regular } from '@expo-google-fonts/pacifico';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import { MAI_THEME } from '../config/theme';

export default function PermisoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(false);

  const [fontsLoaded] = useFonts({
    Pacifico_400Regular,
    Montserrat_800ExtraBold,
  });

  if (!fontsLoaded) {
    return null;
  }

  const showNotice = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleRequestLocation = async () => {
    setLoading(true);
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            setLoading(false);
            router.push({
              pathname: '/mapa' as any,
              params: {
                lat: String(position.coords.latitude),
                lng: String(position.coords.longitude),
              },
            });
          },
          (error) => {
            setLoading(false);
            showNotice(
              'Ubicación no disponible',
              'Activá el permiso de ubicación en tu navegador o celular para ver los tesoros cercanos.'
            );
            console.warn('Geolocation error:', error);
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 }
        );
        return;
      }

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLoading(false);
        showNotice(
          'Permiso denegado',
          'Necesitamos acceso a tu ubicación para mostrarte qué tan cerca estás de un regalo.'
        );
        return;
      }

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setLoading(false);
      router.push({
        pathname: '/mapa' as any,
        params: {
          lat: String(current.coords.latitude),
          lng: String(current.coords.longitude),
        },
      });
    } catch (err) {
      setLoading(false);
      showNotice('Error', 'No pudimos obtener tu ubicación en este momento.');
      console.error(err);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={[
        styles.scrollContainer,
        {
          paddingTop: Math.max(insets.top + 16, 24),
          paddingBottom: Math.max(insets.bottom + 24, Platform.OS === 'web' ? 88 : 32),
        },
      ]}
      style={styles.rootScroll}
    >
      <View style={styles.container}>
        {/* Barra superior con volver */}
        <View style={styles.headerRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.back()}
            activeOpacity={0.8}
          >
            <Text style={styles.backBtnText}>‹</Text>
          </TouchableOpacity>

          <View style={styles.topLogoWrapper}>
            <Image
              source={require('../assets/images/logo-mai.png')}
              style={styles.topLogo}
              resizeMode="cover"
            />
          </View>

          <View style={{ width: 42 }} />
        </View>

        {/* Círculo central de radar con logo MAI bien centrado */}
        <View style={styles.radarSection}>
          <View style={styles.radarOuter}>
            <View style={styles.radarMiddle}>
              <View style={styles.radarInner}>
                <Image
                  source={require('../assets/images/logo-mai.png')}
                  style={styles.centerLogo}
                  resizeMode="cover"
                />
              </View>
            </View>
          </View>
        </View>

        {/* Título y descripción */}
        <View style={styles.textBlock}>
          <Text style={styles.kicker}>BY MAI COSMETICS</Text>
          <Text style={styles.title}>Necesitamos tu ubicación</Text>
          <Text style={styles.subtitle}>
            Así te mostramos la zona del regalo más cercano (en un radio de 100 m) y te avisamos si
            estás frío, tibio o caliente.
          </Text>

          {/* Leyenda Frío / Tibio / Caliente */}
          <View style={styles.tempLegend}>
            <View style={styles.tempItem}>
              <View style={[styles.dot, { backgroundColor: MAI_THEME.cold }]} />
              <Text style={styles.tempLabel}>Frío</Text>
            </View>
            <View style={styles.tempItem}>
              <View style={[styles.dot, { backgroundColor: MAI_THEME.warm }]} />
              <Text style={styles.tempLabel}>Tibio</Text>
            </View>
            <View style={styles.tempItem}>
              <View style={[styles.dot, { backgroundColor: MAI_THEME.hot }]} />
              <Text style={styles.tempLabel}>Caliente</Text>
            </View>
          </View>
        </View>

        {/* Acciones */}
        <View style={styles.actionsBlock}>
          <TouchableOpacity
            style={[styles.primaryBtn, loading && { opacity: 0.75 }]}
            onPress={handleRequestLocation}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryBtnText}>📍  Compartir ubicación</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => router.replace('/' as any)}
            activeOpacity={0.7}
          >
            <Text style={styles.secondaryBtnText}>Ahora no</Text>
          </TouchableOpacity>

          <Text style={styles.hintText}>
            Tu celular o navegador te va a pedir permiso: tocá Permitir.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rootScroll: {
    flex: 1,
    width: '100%',
    backgroundColor: MAI_THEME.background,
    ...(Platform.OS === 'web' ? ({ minHeight: '100vh' } as any) : {}),
  },
  scrollContainer: {
    flexGrow: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    flex: 1,
    backgroundColor: MAI_THEME.background,
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: MAI_THEME.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MAI_THEME.secondary,
  },
  backBtnText: {
    fontSize: 26,
    lineHeight: 28,
    color: MAI_THEME.textMain,
    fontWeight: '700',
  },
  topLogoWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: MAI_THEME.primary,
    overflow: 'hidden',
    backgroundColor: MAI_THEME.surface,
  },
  topLogo: {
    width: '100%',
    height: '100%',
  },
  radarSection: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  radarOuter: {
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(216, 58, 118, 0.09)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarMiddle: {
    width: 162,
    height: 162,
    borderRadius: 81,
    backgroundColor: 'rgba(216, 58, 118, 0.17)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radarInner: {
    width: 116,
    height: 116,
    borderRadius: 58,
    backgroundColor: MAI_THEME.surface,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 8px 20px rgba(173, 36, 88, 0.2)' } as any)
      : { elevation: 6 }),
  },
  centerLogo: {
    width: '100%',
    height: '100%',
  },
  textBlock: {
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  kicker: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 12,
    letterSpacing: 1.6,
    color: MAI_THEME.primaryDark,
    textAlign: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: 'Pacifico_400Regular',
    fontSize: 30,
    lineHeight: 44,
    color: '#C23B6C',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: MAI_THEME.textMuted,
    textAlign: 'center',
    fontWeight: '500',
  },
  tempLegend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    marginTop: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  tempItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  tempLabel: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 12,
    letterSpacing: 0.6,
    color: MAI_THEME.textMain,
  },
  actionsBlock: {
    width: '100%',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
  },
  primaryBtn: {
    width: '100%',
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...(Platform.OS === 'web'
      ? ({ boxShadow: '0 6px 16px rgba(216, 58, 118, 0.35)', cursor: 'pointer' } as any)
      : { elevation: 4 }),
  },
  primaryBtnText: {
    fontFamily: 'Montserrat_800ExtraBold',
    color: '#FFFFFF',
    fontSize: 15,
    letterSpacing: 0.8,
  },
  secondaryBtn: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  secondaryBtnText: {
    fontFamily: 'Montserrat_800ExtraBold',
    color: MAI_THEME.textMain,
    fontSize: 13,
    letterSpacing: 0.6,
    textDecorationLine: 'underline',
  },
  hintText: {
    fontSize: 12,
    color: MAI_THEME.textMuted,
    textAlign: 'center',
  },
});