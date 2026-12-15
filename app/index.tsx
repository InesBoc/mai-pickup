import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { MAI_THEME } from '../config/theme';

const ADMIN_PIN = '2026';

export default function WelcomeScreen() {
  const router = useRouter();
  const tapCounterRef = useRef(0);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');

  const isWeb = Platform.OS === 'web';

  const handleSecretTap = () => {
    tapCounterRef.current += 1;
    if (isWeb) {
      console.log('Toque logo #', tapCounterRef.current);
    }
    if (tapCounterRef.current >= 5) {
      tapCounterRef.current = 0;
      setShowPinModal(true);
    }
  };

  const handleGoToPlay = () => {
    if (isWeb && typeof window !== 'undefined') {
      window.alert('¡Clic detectado! Yendo a /permiso');
      router.push('/permiso' as any);
      setTimeout(() => {
        if (!window.location.pathname.endsWith('/permiso')) {
          window.location.assign('/permiso');
        }
      }, 150);
      return;
    }
    router.push('/permiso' as any);
  };

  const handleVerifyPin = () => {
    if (pinInput.trim() === ADMIN_PIN) {
      setShowPinModal(false);
      setPinInput('');
      if (isWeb && typeof window !== 'undefined') {
        router.push('/admin' as any);
        setTimeout(() => {
          if (!window.location.pathname.includes('/admin')) {
            window.location.assign('/admin');
          }
        }, 150);
        return;
      }
      router.push('/admin' as any);
    } else {
      if (isWeb) {
        window.alert('PIN incorrecto');
      } else {
        Alert.alert('Error', 'PIN incorrecto');
      }
    }
  };

  const renderPinDialogContent = () => (
    <View style={styles.modalCard}>
      <Text style={styles.modalTitle}>Acceso Administrador</Text>
      <Text style={styles.modalSubtitle}>Ingresá el PIN de MAI Cosmetics</Text>
      <TextInput
        style={styles.pinInput}
        value={pinInput}
        onChangeText={setPinInput}
        placeholder="****"
        keyboardType="numeric"
        secureTextEntry
        maxLength={6}
      />
      <View style={styles.modalButtons}>
        <TouchableOpacity
          style={[styles.modalBtn, styles.cancelBtn]}
          onPress={() => {
            setShowPinModal(false);
            setPinInput('');
          }}
        >
          <Text style={styles.cancelBtnText}>Cancelar</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modalBtn, styles.confirmBtn]} onPress={handleVerifyPin}>
          <Text style={styles.confirmBtnText}>Entrar</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <View
      style={[
        styles.screen,
        isWeb
          ? ({
              minHeight: '100dvh',
              width: '100%',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: MAI_THEME.background,
              padding: 20,
            } as any)
          : null,
      ]}
    >
      <View
        style={[
          styles.container,
          isWeb
            ? ({
                width: '100%',
                maxWidth: 440,
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 16,
              } as any)
            : null,
        ]}
      >
        {/* Logo superior pequeño (5 toques para Admin) */}
        {isWeb ? (
          <button
            type="button"
            onClick={handleSecretTap}
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              overflow: 'hidden',
              backgroundColor: MAI_THEME.surface,
              border: `2.5px solid ${MAI_THEME.primary}`,
              padding: 0,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <img
              src="/logo-mai.png"
              alt="Logo MAI Cosmetics"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                display: 'block',
                pointerEvents: 'none',
              }}
            />
          </button>
        ) : (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleSecretTap}
            style={styles.topLogoWrapper}
          >
            <Image
              source={require('../assets/images/logo-mai.png')}
              style={styles.topLogo}
              resizeMode="cover"
            />
          </TouchableOpacity>
        )}

        {/* Ilustración central con estrellitas */}
        <View
          style={[
            styles.centerArtContainer,
            isWeb
              ? ({
                  width: 240,
                  height: 240,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                } as any)
              : null,
          ]}
        >
          <Text
            style={[
              styles.sparkle,
              { top: 6, left: 16, fontSize: 22 },
              isWeb ? ({ position: 'absolute', top: 6, left: 16, fontSize: 22 } as any) : null,
            ]}
          >
            ✦
          </Text>
          <Text
            style={[
              styles.sparkle,
              { top: 36, right: 12, fontSize: 16, color: MAI_THEME.primary },
              isWeb
                ? ({
                    position: 'absolute',
                    top: 36,
                    right: 12,
                    fontSize: 16,
                    color: MAI_THEME.primary,
                  } as any)
                : null,
            ]}
          >
            ✦
          </Text>
          <Text
            style={[
              styles.sparkle,
              { bottom: 26, left: 10, fontSize: 14, color: MAI_THEME.primaryDark },
              isWeb
                ? ({
                    position: 'absolute',
                    bottom: 26,
                    left: 10,
                    fontSize: 14,
                    color: MAI_THEME.primaryDark,
                  } as any)
                : null,
            ]}
          >
            ✦
          </Text>
          <Text
            style={[
              styles.sparkle,
              { bottom: 12, right: 20, fontSize: 20 },
              isWeb ? ({ position: 'absolute', bottom: 12, right: 20, fontSize: 20 } as any) : null,
            ]}
          >
            ✦
          </Text>

          <View
            style={[
              styles.mainLogoCircle,
              isWeb
                ? ({
                    width: 196,
                    height: 196,
                    borderRadius: 98,
                    overflow: 'hidden',
                    backgroundColor: MAI_THEME.surface,
                    borderWidth: 6,
                    borderColor: '#FFFFFF',
                  } as any)
                : null,
            ]}
          >
            {isWeb ? (
              <img
                src="/logo-mai.png"
                alt="MAI Cosmetics"
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  display: 'block',
                }}
              />
            ) : (
              <Image
                source={require('../assets/images/logo-mai.png')}
                style={styles.mainLogo}
                resizeMode="cover"
              />
            )}
          </View>
        </View>

        {/* Textos principales */}
        <View
          style={[
            styles.textContainer,
            isWeb
              ? ({
                  width: '100%',
                  maxWidth: 340,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                } as any)
              : null,
          ]}
        >
          <Text
            style={[
              styles.title,
              isWeb
                ? ({
                    fontSize: 34,
                    fontWeight: '800',
                    color: MAI_THEME.textMain,
                    textAlign: 'center',
                    marginBottom: 8,
                    width: '100%',
                  } as any)
                : null,
            ]}
          >
            Tesoros MAI
          </Text>
          <Text
            style={[
              styles.subtitle,
              isWeb
                ? ({
                    fontSize: 16,
                    lineHeight: 23,
                    color: MAI_THEME.textMuted,
                    textAlign: 'center',
                    fontWeight: '500',
                    width: '100%',
                  } as any)
                : null,
            ]}
          >
            Encontrá un regalo escondido en Tafí Viejo y escaneá el QR para ganarte un premio.
          </Text>
        </View>

        {/* Botón principal */}
        {isWeb ? (
          <button
            type="button"
            onClick={handleGoToPlay}
            style={{
              backgroundColor: MAI_THEME.primary,
              color: '#FFFFFF',
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: 0.5,
              paddingTop: 16,
              paddingBottom: 16,
              paddingLeft: 40,
              paddingRight: 40,
              borderRadius: 18,
              border: 'none',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            ¡A jugar!  →
          </button>
        ) : (
          <TouchableOpacity
            style={styles.playButton}
            activeOpacity={0.85}
            onPress={handleGoToPlay}
          >
            <Text style={styles.playButtonText}>¡A jugar!  →</Text>
          </TouchableOpacity>
        )}

        {/* Footer */}
        <View style={styles.footer}>
          <Text
            style={[
              styles.footerText,
              isWeb
                ? ({
                    fontSize: 13,
                    color: MAI_THEME.textMuted,
                    fontWeight: '600',
                    textAlign: 'center',
                  } as any)
                : null,
            ]}
          >
            @maicosmetics.tuc  ·  San Martín 529
          </Text>
        </View>
      </View>

      {/* Modal PIN Administrador */}
      {isWeb ? (
        showPinModal ? (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(74, 21, 43, 0.5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 20,
              zIndex: 9999,
            }}
          >
            {renderPinDialogContent()}
          </div>
        ) : null
      ) : (
        <Modal visible={showPinModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>{renderPinDialogContent()}</View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    backgroundColor: MAI_THEME.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  container: {
    width: '100%',
    maxWidth: 440,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  topLogoWrapper: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2.5,
    borderColor: MAI_THEME.primary,
    overflow: 'hidden',
    backgroundColor: MAI_THEME.surface,
    elevation: 3,
  },
  topLogo: {
    width: '100%',
    height: '100%',
  },
  centerArtContainer: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  sparkle: {
    position: 'absolute',
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  mainLogoCircle: {
    width: 196,
    height: 196,
    borderRadius: 98,
    backgroundColor: MAI_THEME.surface,
    borderWidth: 6,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    shadowColor: MAI_THEME.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 8,
  },
  mainLogo: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    alignItems: 'center',
    maxWidth: 340,
  },
  title: {
    fontSize: 34,
    fontWeight: '800',
    color: MAI_THEME.textMain,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 23,
    color: MAI_THEME.textMuted,
    textAlign: 'center',
    fontWeight: '500',
  },
  playButton: {
    backgroundColor: MAI_THEME.primary,
    paddingVertical: 16,
    paddingHorizontal: 40,
    borderRadius: 18,
    shadowColor: MAI_THEME.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 5,
  },
  playButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  footer: {
    marginTop: 4,
  },
  footerText: {
    fontSize: 13,
    color: MAI_THEME.textMuted,
    fontWeight: '600',
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(74, 21, 43, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: MAI_THEME.textMain,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 14,
    color: MAI_THEME.textMuted,
    marginBottom: 16,
  },
  pinInput: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: MAI_THEME.secondary,
    borderRadius: 12,
    padding: 12,
    fontSize: 22,
    textAlign: 'center',
    letterSpacing: 8,
    color: MAI_THEME.textMain,
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: '#F3E5F5',
  },
  cancelBtnText: {
    color: MAI_THEME.textMuted,
    fontWeight: '700',
  },
  confirmBtn: {
    backgroundColor: MAI_THEME.primary,
  },
  confirmBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});