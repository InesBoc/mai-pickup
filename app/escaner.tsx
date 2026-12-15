import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CameraView, useCameraPermissions, BarcodeScanningResult } from 'expo-camera';
import {
  collection,
  query,
  where,
  getDocs,
  updateDoc,
  addDoc,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { MAI_THEME } from '../config/theme';
import {
  getOrCreatePlayerId,
  findExistingPrizeForPlayer,
  saveWonPrizeLocally,
} from '../utils/playerPrize';

function generarCodigoCanje(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `MAI-${suffix}`;
}

export default function EscanerScreen() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [scannedLocked, setScannedLocked] = useState(false);
  const [validating, setValidating] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManual, setShowManual] = useState(false);

  const notify = (title: string, message: string, onClose?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}: ${message}`);
      if (onClose) onClose();
    } else {
      Alert.alert(title, message, [{ text: 'Aceptar', onPress: onClose }]);
    }
  };

  const procesarCodigoQr = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code || validating) return;

    setScannedLocked(true);
    setValidating(true);

    try {
      const playerId = getOrCreatePlayerId();
      console.log('[CANJE] playerId:', playerId, 'codigo:', code);

      const existingPrize = await findExistingPrizeForPlayer(playerId);
      console.log('[CANJE] existingPrize:', existingPrize);

      if (existingPrize) {
        setValidating(false);
        notify(
          'Premio ya obtenido',
          'Ya ganaste un premio en esta edición de Tesoros MAI. Solo se permite un premio por persona.',
          () => {
            setScannedLocked(false);
            router.replace({
              pathname: '/premio' as any,
              params: {
                premio: existingPrize.premio,
                codigoCanje: existingPrize.codigoCanje,
              },
            });
          }
        );
        return;
      }

      const q = query(collection(db, 'tesoros'), where('codigoQr', '==', code));
      const snap = await getDocs(q);

      if (snap.empty) {
        setValidating(false);
        notify(
          'Código no reconocido',
          'Ese QR no corresponde a un tesoro activo de MAI Cosmetics.',
          () => setScannedLocked(false)
        );
        return;
      }

      const targetDoc = snap.docs[0];
      const data = targetDoc.data();

      if (data.estado === 'encontrado') {
        setValidating(false);
        notify(
          '¡Ups! Ya fue encontrado',
          'Este regalo ya lo encontró otra persona. ¡Seguí buscando en el mapa!',
          () => {
            setScannedLocked(false);
            router.back();
          }
        );
        return;
      }

      const codigoCanje = generarCodigoCanje();
      const tituloPremio = data.titulo || 'Premio MAI Cosmetics';

      console.log('[CANJE] actualizando tesoro:', targetDoc.id);
      await updateDoc(doc(db, 'tesoros', targetDoc.id), {
        estado: 'encontrado',
        codigoCanje,
        encontradoPorPlayerId: playerId,
        encontradoEn: serverTimestamp(),
      });

      console.log('[CANJE] guardando en colección canjes...');
      const canjeRef = await addDoc(collection(db, 'canjes'), {
        playerId,
        tesoroId: targetDoc.id,
        codigoQr: code,
        premio: tituloPremio,
        codigoCanje,
        creadoEn: serverTimestamp(),
      });
      console.log('[CANJE] guardado OK con id:', canjeRef.id);

      saveWonPrizeLocally({
        playerId,
        premio: tituloPremio,
        codigoCanje,
        codigoQr: code,
      });

      setValidating(false);
      router.replace({
        pathname: '/premio' as any,
        params: {
          premio: tituloPremio,
          codigoCanje,
        },
      });
    } catch (error) {
      console.error('[CANJE] Error al validar/guardar QR:', error);
      setValidating(false);
      notify(
        'Error de conexión',
        'No pudimos verificar el código en este momento. Intentá nuevamente.',
        () => setScannedLocked(false)
      );
    }
  };

  const handleBarcodeScanned = (result: BarcodeScanningResult) => {
    if (scannedLocked || validating) return;
    if (result?.data) {
      procesarCodigoQr(result.data);
    }
  };

  const hasPermission = Boolean(permission?.granted);

  return (
    <View style={styles.container}>
      {/* Cabecera */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          activeOpacity={0.8}
        >
          <Text style={styles.backBtnText}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Escanear QR</Text>
        <TouchableOpacity
          style={styles.manualToggle}
          onPress={() => setShowManual((prev) => !prev)}
        >
          <Text style={styles.manualToggleText}>{showManual ? 'Cámara' : 'Código'}</Text>
        </TouchableOpacity>
      </View>

      {/* Cuerpo: Cámara o Ingreso manual */}
      <View style={styles.body}>
        {validating ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={MAI_THEME.primary} />
            <Text style={styles.infoTitle}>Validando tu tesoro...</Text>
            <Text style={styles.infoSub}>Reservando tu premio en MAI Cosmetics</Text>
          </View>
        ) : showManual ? (
          <View style={styles.manualCard}>
            <Text style={styles.infoTitle}>Ingresá el código del QR</Text>
            <Text style={styles.infoSub}>
              Si la cámara no abre o estás probando el juego, escribí el código del tesoro.
            </Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: MAI-GLOSS-01"
              placeholderTextColor="#B08596"
              autoCapitalize="characters"
              value={manualCode}
              onChangeText={setManualCode}
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => procesarCodigoQr(manualCode)}
            >
              <Text style={styles.primaryBtnText}>Canjear código</Text>
            </TouchableOpacity>
          </View>
        ) : !hasPermission ? (
          <View style={styles.centerBox}>
            <Text style={styles.infoTitle}>Permiso de cámara</Text>
            <Text style={styles.infoSub}>
              Necesitamos tu cámara para escanear el QR escondido y liberar tu premio.
            </Text>
            <TouchableOpacity style={styles.primaryBtn} onPress={requestPermission}>
              <Text style={styles.primaryBtnText}>Activar cámara</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraFrame}>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={scannedLocked ? undefined : handleBarcodeScanned}
            />
            <View style={styles.overlayGuide} pointerEvents="none">
              <View style={styles.qrBox} />
              <Text style={styles.guideText}>Apuntá al código QR del regalo</Text>
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    backgroundColor: MAI_THEME.background,
    padding: 16,
    ...(Platform.OS === 'web' ? ({ minHeight: '100vh' } as any) : {}),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  backBtn: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MAI_THEME.secondary,
  },
  backBtnText: {
    color: MAI_THEME.textMain,
    fontWeight: '700',
    fontSize: 14,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: MAI_THEME.textMain,
  },
  manualToggle: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MAI_THEME.secondary,
  },
  manualToggleText: {
    color: MAI_THEME.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
    gap: 12,
  },
  manualCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    gap: 12,
  },
  infoTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: MAI_THEME.textMain,
    textAlign: 'center',
  },
  infoSub: {
    fontSize: 14,
    color: MAI_THEME.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#F3C6D6',
    borderRadius: 12,
    padding: 13,
    fontSize: 16,
    color: MAI_THEME.textMain,
    backgroundColor: '#FFF9FB',
    textAlign: 'center',
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
  },
  cameraFrame: {
    width: '100%',
    maxWidth: 420,
    height: 480,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  overlayGuide: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.22)',
    gap: 16,
  },
  qrBox: {
    width: 220,
    height: 220,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    borderRadius: 20,
    backgroundColor: 'transparent',
  },
  guideText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
    backgroundColor: 'rgba(74, 21, 43, 0.75)',
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
});