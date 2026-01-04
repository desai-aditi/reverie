import { colors, radius, spacingX, spacingY } from '@/constants/theme';
import { scale, verticalScale } from '@/utils/styling';
import { Entypo, Ionicons } from '@expo/vector-icons';
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, Animated, StyleSheet, Dimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Typo from './Typo';
import Header from './Header';

interface VoiceTranscriptionModalProps {
  visible: boolean;
  onClose: () => void;
  onTranscriptionComplete?: (text: string) => void;
}

const VoiceTranscriptionModal = ({
  visible,
  onClose,
  onTranscriptionComplete,
}: VoiceTranscriptionModalProps) => {
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [transcribedText, setTranscribedText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  
  const blobScale = useRef(new Animated.Value(1)).current;
  const blobMorph = useRef(new Animated.Value(0)).current;
  const micScale = useRef(new Animated.Value(1)).current;
  const micOpacity = useRef(new Animated.Value(1)).current;

  const fullTranscript = "Oh my gosh I just had this dream about a treehouse library with books that changed stories every time I opened them";
  const words = fullTranscript.split(' ');

  // Start/stop recording when modal visibility changes
  useEffect(() => {
    if (visible) {
      setIsModalVisible(true);
      setTranscribedText('');
      // small delay to simulate startup
      setTimeout(() => setIsRecording(true), 500);
    } else {
      // ensure recording stops when hidden by parent
      setIsRecording(false);
      setIsModalVisible(false);
    }
  }, [visible]);

  useEffect(() => {
    if (isRecording) {
      // Blob pulsing animation
      Animated.loop(
        Animated.sequence([
          Animated.timing(blobScale, {
            toValue: 1.06,
            duration: 2200,
            useNativeDriver: false,
          }),
          Animated.timing(blobScale, {
            toValue: 1,
            duration: 2200,
            useNativeDriver: false,
          }),
        ])
      ).start();

      // Morphing animation for blob shape (interpolated radii)
      Animated.loop(
        Animated.sequence([
          Animated.timing(blobMorph, { toValue: 1, duration: 2600, useNativeDriver: false }),
          Animated.timing(blobMorph, { toValue: 0, duration: 2600, useNativeDriver: false }),
        ])
      ).start();

      // Mic pulsing animation
      Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(micScale, {
              toValue: 1.1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(micOpacity, {
              toValue: 0.7,
              duration: 800,
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(micScale, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
            Animated.timing(micOpacity, {
              toValue: 1,
              duration: 800,
              useNativeDriver: true,
            }),
          ]),
        ])
      ).start();

      // Simulate real-time transcription (slower)
      let currentIndex = 0;
      const WORD_DELAY = 400; // ms per word (slower)
      const intervalId = setInterval(() => {
        if (currentIndex < words.length) {
          setTranscribedText(prev => 
            prev ? `${prev} ${words[currentIndex]}` : words[currentIndex]
          );
          currentIndex++;
        } else {
            clearInterval(intervalId);
            setIsRecording(false);

            // Do not auto-close — wait for user to press Close
            // Keep final transcript visible
          }
      }, WORD_DELAY);

      return () => clearInterval(intervalId);
    }
  }, [isRecording]);

  const handleOpenModal = () => {
    setIsModalVisible(true);
    setTranscribedText('');
    // Start recording after a brief delay
    setTimeout(() => {
      setIsRecording(true);
    }, 500);
  };

  const handleClose = () => {
    setIsModalVisible(false);
    setIsRecording(false);
    blobScale.stopAnimation();
    micScale.stopAnimation();
    micOpacity.stopAnimation();
    // Send final transcript to parent (if provided) before closing
    try {
      const finalText = (transcribedText || '').trim();
      if (onTranscriptionComplete && finalText.length > 0) {
        try {
          onTranscriptionComplete(finalText);
        } catch (e) {
          console.error('onTranscriptionComplete threw', e);
        }
      }
    } catch (e) {
      console.error('Error while calling onTranscriptionComplete', e);
    }

    try {
      if (onClose) onClose();
    } catch (e) {
      console.error('onClose threw', e);
    }
    setTimeout(() => {
      setTranscribedText('');
    }, 300);
  };

  return (
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={handleClose}
      >
        <View style={styles.modalContainer}>
          {/* <Header /> */}

          {/* Center Content */}
          <View style={styles.centerContent}>
            {/* Animated Blob (simulated gradient via two overlapping animated circles) */}
            <View style={styles.blobWrapper}>
              {/* Layer 1 - lighter gradient */}
              <Animated.View
                style={[
                  styles.blobLayer,
                  {
                    transform: [{ scale: blobScale }],
                    borderRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(140), scale(180)] }) as any,
                    borderTopLeftRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(180), scale(140)] }) as any,
                    borderBottomRightRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(180), scale(120)] }) as any,
                    opacity: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [1, 0.7] }) as any,
                  } as any,
                ]}
              >
                <LinearGradient
                  colors={['#F7F3FA', colors.accent.lavender || '#E7D7F4']}
                  start={{ x: 0.3, y: 0 }}
                  end={{ x: 0.7, y: 1 }}
                  style={styles.blobGradient}
                />
              </Animated.View>

              {/* Layer 2 - darker gradient, offset to create depth */}
              <Animated.View
                style={[
                  styles.blobLayer,
                  {
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    transform: [{ scale: blobScale.interpolate({ inputRange: [0.9, 1.06], outputRange: [0.98, 1.08] }) }],
                    borderRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(160), scale(140)] }) as any,
                    borderTopLeftRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(160), scale(180)] }) as any,
                    borderBottomRightRadius: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [scale(160), scale(220)] }) as any,
                    opacity: blobMorph.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) as any,
                  } as any,
                ]}
              >
                <LinearGradient
                  colors={[colors.accent.lavender || '#E7D7F4', colors.accent.lavenderDark || '#C5A2E6']}
                  start={{ x: 0, y: 0.3 }}
                  end={{ x: 1, y: 0.8 }}
                  style={styles.blobGradient}
                />
              </Animated.View>
            </View>

            {/* Transcribed Text */}
            <View style={styles.transcriptContainer}>
              <Typo style={styles.transcriptText}>
                {transcribedText || ''}
                {isRecording && <Text style={styles.cursor}>|</Text>}
              </Typo>
            </View>
          </View>

          {/* Bottom Controls */}
          <View style={styles.bottomControls}>
            {/* Accept (calls onTranscriptionComplete but keeps modal open) */}
            {/* Accept (calls onTranscriptionComplete and closes modal) */}
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() => {
                try {
                  const finalText = transcribedText.trim();
                  console.log('✅ Sending transcription:', finalText); // Debug log
                  if (onTranscriptionComplete && finalText) {
                    onTranscriptionComplete(finalText);
                  }
                  // Close the modal after sending
                  handleClose();
                } catch (e) {
                  console.error('onTranscriptionComplete threw', e);
                }
              }}
            >
              <View style={styles.iconCircle}>
                <Entypo name="keyboard" size={scale(24)} color={colors.brown.darkest} />
              </View>
            </TouchableOpacity>

            <Animated.View
              style={[
                styles.micButtonContainer,
                {
                  transform: [{ scale: micScale }],
                  opacity: micOpacity,
                },
              ]}
            >
              <TouchableOpacity style={styles.micButton}>
                <Ionicons name="mic" size={scale(24)} color={colors.accent.lavenderDark} />
              </TouchableOpacity>
            </Animated.View>

            {/* Close (sends final transcript and closes) */}
            <TouchableOpacity style={styles.controlButton} onPress={handleClose}>
              <View style={styles.iconCircle}>
                <Ionicons name="close" size={scale(24)} color={colors.brown.darkest} />
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.neutral[100],
  },
  triggerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accent.lavender,
    paddingHorizontal: spacingX._24,
    paddingVertical: spacingY._20,
    borderRadius: radius._24,
    gap: scale(12),
  },
  triggerText: {
    fontSize: scale(16),
    fontWeight: '600',
    color: colors.neutral.white,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.neutral[100],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: verticalScale(60),
    paddingHorizontal: spacingX._20,
    paddingBottom: spacingY._20,
  },
  menuButton: {
    marginRight: spacingX._20,
  },
  hamburger: {
    gap: verticalScale(5),
  },
  hamburgerLine: {
    width: scale(24),
    height: verticalScale(2),
    backgroundColor: colors.brown.darkest,
    borderRadius: 1,
  },
  greeting: {
    fontSize: scale(20),
    fontWeight: '500',
    color: colors.brown.darkest,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacingX._24,
  },
  blobWrapper: {
    width: scale(280),
    height: scale(280),
    justifyContent: 'center',
    alignItems: 'center',
  },
  blobLayer: {
    position: 'absolute',
    width: '100%',
    height: '100%',
  },
  blobGradient: {
    flex: 1,
    borderRadius: scale(140),
  },
  blob: {
    width: scale(280),
    height: scale(280),
    backgroundColor: colors.accent.lavender,
    borderRadius: scale(140),
    borderTopLeftRadius: scale(180),
    borderBottomRightRadius: scale(180),
    opacity: 0.6,
  },
  transcriptContainer: {
    marginTop: verticalScale(60),
    paddingHorizontal: spacingX._24,
    minHeight: verticalScale(120),
  },
  transcriptText: {
    fontSize: scale(18),
    lineHeight: scale(28),
    color: colors.brown.medium,
    textAlign: 'center',
    fontWeight: '400',
  },
  cursor: {
    color: colors.accent.lavender,
    fontWeight: '300',
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: verticalScale(50),
    gap: scale(40),
  },
  controlButton: {
    width: scale(64),
    height: scale(64),
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircle: {
    width: scale(56),
    height: scale(56),
    borderRadius: scale(28),
    backgroundColor: "#DFD0C8",
    justifyContent: 'center',
    alignItems: 'center',
  },
  micButtonContainer: {
    width: scale(72),
    height: scale(72),
    justifyContent: 'center',
    alignItems: 'center',
  },
  micButton: {
    width: scale(72),
    height: scale(72),
    borderRadius: scale(36),
    backgroundColor: colors.accent.lavender,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: "#D4C0ED",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 5,
  },
});

export default VoiceTranscriptionModal;