import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFonts, Pacifico_400Regular } from '@expo-google-fonts/pacifico';
import { Montserrat_800ExtraBold } from '@expo-google-fonts/montserrat';
import QRCode from 'react-native-qrcode-svg';
import { MAI_THEME } from '../config/theme';
import { getWonPrizeLocally } from '../utils/playerPrize';

export default function PremioScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ premio?: string; codigoCanje?: string }>();
  const savedPrize = getWonPrizeLocally();

  const [fontsLoaded] = useFonts({
    Pacifico_400Regular,
    Montserrat_800ExtraBold,
  });

  if (!fontsLoaded) {
    return null;
  }

  const premioNombre = params.premio || savedPrize?.premio || 'Regalo MAI Cosmetics';
  const codigoCanje = params.codigoCanje || savedPrize?.codigoCanje || 'MAI-7777';

  return (
    <ScrollView contentContainerStyle={styles.scrollContent} style={styles.root}>
      <View style={styles.card}>
        {/* Logo superior */}
        <View style={styles.logoCircle}>
          <Image
            source={require('../assets/images/logo-mai.png')}
            style={styles.logoImg}
            resizeMode="cover"
          />
        </View>

        <Text style={styles.kicker}>¡FELICITACIONES!</Text>
        <Text style={styles.prizeTitle}>¡Ganaste {premioNombre}!</Text>

        {/* QR de canje + código alternativo */}
        <View style={styles.qrCard}>
          <View style={styles.qrBox}>
            <QRCode
              value={codigoCanje}
              size={170}
              color={MAI_THEME.textMain}
              backgroundColor="#FFFFFF"
            />
          </View>
          <Text style={styles.codeText}>{codigoCanje}</Text>
          <Text style={styles.codeHint}>
            Si no pueden escanear el QR, dictá este código.
          </Text>
        </View>

        <Text style={styles.screenshotNote}>
          📱 Sacale una captura y mostrala en la sucursal.
        </Text>

        {/* Datos del local y retiro */}
        <View style={styles.infoBox}>
          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>🏠</Text>
            <View>
              <Text style={styles.infoBold}>MAI Cosmetics · Tafí Viejo</Text>
              <Text style={styles.infoSub}>San Martín 529</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoIcon}>📅</Text>
            <View>
              <Text style={styles.infoBold}>Presentá tu captura al retirar</Text>
              <Text style={styles.infoSub}>Válido presentando este código en el local</Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          style={styles.homeBtn}
          onPress={() => router.replace('/' as any)}
          activeOpacity={0.85}
        >
          <Text style={styles.homeBtnText}>Volver al inicio</Text>
        </TouchableOpacity>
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
    justifyContent: 'flex-start',
    paddingTop: 24,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'web' ? 104 : 48,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
    gap: 12,
  },
  logoCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: MAI_THEME.primary,
    overflow: 'hidden',
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  kicker: {
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 13,
    letterSpacing: 1.6,
    color: MAI_THEME.primaryDark,
    textAlign: 'center',
  },
  prizeTitle: {
    fontFamily: 'Pacifico_400Regular',
    fontSize: 30,
    color: '#C23B6C',
    textAlign: 'center',
    lineHeight: 44,
    paddingHorizontal: 4,
  },
  qrCard: {
    backgroundColor: '#FFF8F3',
    borderRadius: 22,
    padding: 20,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#F3C6D6',
    marginTop: 4,
  },
  qrBox: {
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 16,
    marginBottom: 12,
  },
  codeText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
    color: MAI_THEME.textMain,
  },
  codeHint: {
    fontSize: 12,
    color: MAI_THEME.textMuted,
    marginTop: 4,
    textAlign: 'center',
  },
  screenshotNote: {
    fontSize: 14,
    fontWeight: '700',
    color: MAI_THEME.textMain,
    textAlign: 'center',
    marginVertical: 4,
  },
  infoBox: {
    backgroundColor: '#FFF8F3',
    borderRadius: 18,
    padding: 16,
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#F3C6D6',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoIcon: {
    fontSize: 20,
  },
  infoBold: {
    fontSize: 14,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  infoSub: {
    fontSize: 13,
    color: MAI_THEME.textMuted,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    borderStyle: 'dashed',
    borderWidth: 0.5,
    borderColor: '#E0B4C4',
    marginVertical: 12,
  },
  homeBtn: {
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 16,
  },
  homeBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15,
  },
});