import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as MediaLibrary from 'expo-media-library';
import { Camera, Image as ImageIcon, Upload, X } from 'lucide-react-native';
import { DotLoader } from '@/src/components/DotLoader';
import {
  compressProofToWebP,
  parseExifTimestamp,
  validateRecentCaptureTimestamp,
} from '@/src/lib/imageValidator';
import {
  uploadProofAndCompleteLog,
  type ProofSource,
} from '@/src/services/evidenceService';
import type { TodayHabitItem } from '@/src/services/habitService';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';
import { formatShortTime } from '@/src/utils/dates';

interface ProofCameraModalProps {
  visible: boolean;
  item: TodayHabitItem | null;
  onClose: () => void;
  onUploaded: () => void;
}

export function ProofCameraModal({
  visible,
  item,
  onClose,
  onUploaded,
}: ProofCameraModalProps) {
  const p = usePalette();
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraRef, setCameraRef] = useState<CameraView | null>(null);
  const [liveMode, setLiveMode] = useState(false);

  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [proofSource, setProofSource] = useState<ProofSource>('live_camera');
  const [capturedAtIso, setCapturedAtIso] = useState<string | null>(null);
  const [originalWidth, setOriginalWidth] = useState<number | undefined>(undefined);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function resetAndClose() {
    setLiveMode(false);
    setPreviewUri(null);
    setCapturedAtIso(null);
    setOriginalWidth(undefined);
    setCaption('');
    setError(null);
    setBusy(false);
    onClose();
  }

  async function openLiveCamera() {
    setError(null);
    if (Platform.OS === 'web') {
      // On web, ImagePicker camera option opens device/file capture cleanly
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 1,
        exif: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setPreviewUri(asset.uri);
      setOriginalWidth(asset.width);
      setProofSource('live_camera');
      setCapturedAtIso(new Date().toISOString());
      return;
    }

    if (!permission?.granted) {
      const next = await requestPermission();
      if (!next.granted) {
        setError('Debes conceder permiso de cámara para subir evidencia en vivo.');
        return;
      }
    }
    setLiveMode(true);
  }

  async function snapLivePhoto() {
    if (!cameraRef) return;
    setBusy(true);
    setError(null);
    try {
      const photo = await cameraRef.takePictureAsync({ quality: 0.9 });
      if (photo?.uri) {
        setPreviewUri(photo.uri);
        setOriginalWidth(photo.width);
        setProofSource('live_camera');
        setCapturedAtIso(new Date().toISOString());
        setLiveMode(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo capturar la foto.');
    } finally {
      setBusy(false);
    }
  }

  async function pickRecentScreenshot() {
    setError(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
      exif: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];

    // Extract timestamp from EXIF first, then MediaLibrary creationTime on native
    let candidateMs: number | null = parseExifTimestamp(
      asset.exif?.DateTimeOriginal ?? asset.exif?.DateTimeDigitized ?? asset.exif?.DateTime
    );

    if (!candidateMs && Platform.OS !== 'web' && asset.assetId) {
      try {
        const perm = await MediaLibrary.requestPermissionsAsync();
        if (perm.granted) {
          const info = await MediaLibrary.getAssetInfoAsync(asset.assetId);
          if (info?.creationTime) {
            candidateMs = parseExifTimestamp(info.creationTime);
          }
        }
      } catch {
        // fallback remains null -> rejected
      }
    }

    const validation = validateRecentCaptureTimestamp(candidateMs);
    if (!validation.valid || !validation.capturedAtIso) {
      setPreviewUri(null);
      setError(validation.reason ?? 'Captura rechazada por antigüedad.');
      return;
    }

    setPreviewUri(asset.uri);
    setOriginalWidth(asset.width);
    setProofSource('recent_screenshot');
    setCapturedAtIso(validation.capturedAtIso);
  }

  async function handleUpload() {
    if (!item?.log || !previewUri || !capturedAtIso) {
      setError('No hay evidencia lista para subir.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const compressed = await compressProofToWebP(previewUri, originalWidth);
      await uploadProofAndCompleteLog({
        log: item.log,
        habitScope: item.habit.habit_scope as 'PRIVATE' | 'PERSONAL' | 'GROUP',
        compressedUri: compressed.uri,
        compressedBase64: compressed.base64,
        proofSource,
        capturedAtIso,
        caption,
      });
      resetAndClose();
      onUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al subir evidencia.');
    } finally {
      setBusy(false);
    }
  }

  if (!item) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={resetAndClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.backdrop}
      >
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: p.bgElevated,
              borderTopColor: p.borderStrong,
            },
          ]}
        >
          <View style={[styles.header, { borderBottomColor: p.borderHairline }]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                SUBIR EVIDENCIA · {formatShortTime(item.habit.scheduled_time)}
              </Text>
              <Text style={[styles.title, { color: p.textPrimary }]} numberOfLines={1}>
                {item.habit.title}
              </Text>
            </View>
            <Pressable
              onPress={resetAndClose}
              style={[styles.closeBtn, { borderColor: p.borderStrong }]}
            >
              <X size={16} color={p.textPrimary} strokeWidth={ICON_STROKE} />
            </Pressable>
          </View>

          {error ? (
            <View
              style={[
                styles.errorBar,
                { backgroundColor: p.contrastSoft, borderLeftColor: p.contrastBase },
              ]}
            >
              <Text style={[styles.errorText, { color: p.contrastBase }]}>{error}</Text>
            </View>
          ) : null}

          {liveMode && Platform.OS !== 'web' ? (
            <View style={styles.cameraWrap}>
              <CameraView
                ref={(ref) => setCameraRef(ref)}
                style={styles.camera}
                facing="back"
              />
              <View style={styles.cameraActions}>
                <Pressable
                  onPress={() => setLiveMode(false)}
                  style={[styles.btnLine, { borderColor: p.borderStrong }]}
                >
                  <Text style={[styles.btnText, { color: p.textPrimary }]}>
                    Cancelar
                  </Text>
                </Pressable>
                <Pressable
                  disabled={busy}
                  onPress={() => void snapLivePhoto()}
                  style={[styles.btnAccent, { backgroundColor: p.accent }]}
                >
                  <Camera size={15} color={p.onAccent} strokeWidth={ICON_STROKE} />
                  <Text style={[styles.btnText, { color: p.onAccent }]}>
                    Capturar
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.body}>
              <View
                style={[
                  styles.previewBox,
                  { backgroundColor: p.bgCanvas, borderColor: p.borderStrong },
                ]}
              >
                {previewUri ? (
                  <Image
                    source={{ uri: previewUri }}
                    style={styles.previewImg}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={styles.previewEmpty}>
                    <Camera size={28} color={p.textMuted} strokeWidth={ICON_STROKE} />
                    <Text style={[styles.eyebrow, { color: p.textMuted }]}>
                      WEBP · MÁX. 1080PX · CALIDAD 0.75
                    </Text>
                  </View>
                )}
              </View>

              {previewUri ? (
                <View style={styles.actionsStack}>
                  <TextInput
                    value={caption}
                    onChangeText={setCaption}
                    placeholder="Agregar un mensaje (opcional)"
                    placeholderTextColor={p.textMuted}
                    maxLength={240}
                    style={[
                      styles.captionInput,
                      {
                        backgroundColor: p.bgCanvas,
                        borderColor: p.borderStrong,
                        color: p.textPrimary,
                      },
                    ]}
                  />
                  <Pressable
                    disabled={busy}
                    onPress={() => void handleUpload()}
                    style={[
                      styles.btnFull,
                      { backgroundColor: p.accent, opacity: busy ? 0.65 : 1 },
                    ]}
                  >
                    {busy ? (
                      <DotLoader color={p.onAccent} />
                    ) : (
                      <>
                        <Upload size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                        <Text style={[styles.btnText, { color: p.onAccent }]}>
                          Subir
                        </Text>
                      </>
                    )}
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={() => setPreviewUri(null)}
                    style={[styles.btnLineFull, { borderColor: p.borderStrong }]}
                  >
                    <Text style={[styles.btnText, { color: p.textPrimary }]}>
                      Elegir otra imagen
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.actionsStack}>
                  <Pressable
                    disabled={busy}
                    onPress={() => void openLiveCamera()}
                    style={[styles.btnFull, { backgroundColor: p.accent }]}
                  >
                    <Camera size={16} color={p.onAccent} strokeWidth={ICON_STROKE} />
                    <Text style={[styles.btnText, { color: p.onAccent }]}>
                      Tomar foto
                    </Text>
                  </Pressable>

                  <Pressable
                    disabled={busy}
                    onPress={() => void pickRecentScreenshot()}
                    style={[styles.btnLineFull, { borderColor: p.borderStrong }]}
                  >
                    <ImageIcon size={16} color={p.textPrimary} strokeWidth={ICON_STROKE} />
                    <Text style={[styles.btnText, { color: p.textPrimary }]}>
                      Captura reciente (≤ 10 min)
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(9, 9, 13, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopWidth: 1,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 28,
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  eyebrow: {
    fontFamily: TYPO.family.mono,
    fontSize: TYPO.size.monoSm,
    letterSpacing: 0.8,
  },
  title: {
    fontFamily: TYPO.family.sansBold,
    fontSize: TYPO.size.sansMd,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBar: {
    borderLeftWidth: 3,
    padding: 10,
    borderRadius: 4,
  },
  errorText: {
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
    lineHeight: 18,
  },
  cameraWrap: { gap: 12 },
  camera: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: 12,
    overflow: 'hidden',
  },
  cameraActions: {
    flexDirection: 'row',
    gap: 10,
  },
  btnLine: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnAccent: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 14 },
  previewBox: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 12,
    overflow: 'hidden',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  previewEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  actionsStack: { gap: 8 },
  captionInput: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: TYPO.family.sans,
    fontSize: TYPO.size.sansSm,
  },
  btnFull: {
    borderRadius: 8,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnLineFull: {
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: {
    fontFamily: TYPO.family.sansSemi,
    fontSize: TYPO.size.sansSm,
  },
});
