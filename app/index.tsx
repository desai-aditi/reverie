import { generateAPIUrl } from '../utils';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { useState, useEffect, useRef } from 'react';
import { router, useNavigation } from 'expo-router';
import {
  View,
  TextInput,
  ScrollView,
  Text,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  Pressable,
  Platform,
  KeyboardAvoidingView,
  Keyboard,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacingX, spacingY, radius, typography } from '../constants/theme';
import { useFonts, Lora_400Regular, Lora_700Bold } from '@expo-google-fonts/lora';
import {
  WorkSans_400Regular,
  WorkSans_500Medium,
  WorkSans_600SemiBold,
  WorkSans_700Bold,
} from '@expo-google-fonts/work-sans';
import ScreenWrapper from '@/components/ScreenWrapper';
import Typo from '@/components/Typo';
import { scale, verticalScale } from '@/utils/styling';
import Header from '@/components/Header';
import VoiceTranscriptionModal from '@/components/VoiceTranscriptionModal';

const QUICK_ACTIONS = ['Memories', 'Memory graph', 'Recent memories'];
const { width, height } = Dimensions.get('window');

export default function ChatScreen() {
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const [input, setInput] = useState('');
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [savedMemories, setSavedMemories] = useState<any[]>([]);
  const scrollViewRef = useRef<ScrollView | null>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [totalQuickWidth, setTotalQuickWidth] = useState(0);
  const [singleQuickWidth, setSingleQuickWidth] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardAnim = useRef(new Animated.Value(0)).current;

  const circleScale = useRef(new Animated.Value(0.8)).current;
  const circleOpacity = useRef(new Animated.Value(0)).current;
  const promptOpacity = useRef(new Animated.Value(0)).current;
  const promptTranslateY = useRef(new Animated.Value(30)).current;
  const quickActionsOpacity = useRef(new Animated.Value(0)).current;
  const quickActionsTranslateY = useRef(new Animated.Value(20)).current;
  const inputOpacity = useRef(new Animated.Value(0)).current;
  const inputTranslateY = useRef(new Animated.Value(20)).current;
  
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);

  const [pendingMemory, setPendingMemory] = useState<{
    memoryText: string;
    category: string;
    people?: string[];
    location?: string | null;
    dateOfMemory?: string | null;
    emotionalTone?: string | null;
    tags?: string[];
  } | null>(null);

  // Load fonts
  const [fontsLoaded] = useFonts({
    Lora_400Regular,
    Lora_700Bold,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
    WorkSans_700Bold,
  });

// 🎬 NEW: Entrance animation sequence
  const navigation = useNavigation();
  
  const playEntranceAnimation = () => {
    // Reset all values to start position
    circleScale.setValue(0.8);
    circleOpacity.setValue(0);
    promptOpacity.setValue(0);
    promptTranslateY.setValue(30);
    quickActionsOpacity.setValue(0);
    quickActionsTranslateY.setValue(20);
    inputOpacity.setValue(0);
    inputTranslateY.setValue(20);

    // Play animation sequence
    Animated.sequence([
      // Circle background grows and fades in
      Animated.parallel([
        Animated.timing(circleScale, {
          toValue: 1,
          duration: 800,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(circleOpacity, {
          toValue: 0.9,
          duration: 800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
      // Stagger the text elements
      Animated.parallel([
        Animated.timing(promptOpacity, {
          toValue: 1,
          duration: 600,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(promptTranslateY, {
          toValue: 0,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      // Quick actions slide up
      Animated.parallel([
        Animated.timing(quickActionsOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(quickActionsTranslateY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Input area animates independently with slight delay
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(inputOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(inputTranslateY, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }, 200);
  };

  // Run animation when screen comes into focus
  useEffect(() => {
    if (!fontsLoaded) return;

    const unsubscribe = navigation.addListener('focus', () => {
      playEntranceAnimation();
    });

    // Play on initial mount
    playEntranceAnimation();

    return unsubscribe;
  }, [fontsLoaded, navigation]);

  const { messages, error, sendMessage } = useChat({
    transport: new DefaultChatTransport({
      fetch: expoFetch as unknown as typeof globalThis.fetch,
      api: generateAPIUrl('/api/chat'),
    }),
    onError: error => console.error(error, 'ERROR'),
    experimental_throttle: 50,
  });

  // Auto-scrolling animation for quick actions
  useEffect(() => {
    // Start a smooth continuous scroll while the user hasn't sent their first message and we know the single set width
    let animation: Animated.CompositeAnimation | null = null;

    if (!hasSentFirstMessage && singleQuickWidth > 0) {
      // pixels per second to scroll. Adjust if you want faster/slower scrolling.
      const speedPxPerSecond = 30;
      const durationMs = Math.max(2000, Math.round((singleQuickWidth / speedPxPerSecond) * 1000));

      animation = Animated.loop(
        Animated.timing(scrollX, {
          toValue: -singleQuickWidth,
          duration: durationMs,
          easing: Easing.linear,
          useNativeDriver: true,
        })
      );

      animation.start();
    }

    return () => {
      if (animation) animation.stop();
      // reset position when stopping so the next run starts from 0
      scrollX.setValue(0);
    };
  }, [hasSentFirstMessage, singleQuickWidth, scrollX]);

  // Keyboard listeners: animate empty state up and track keyboard height
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: any) => {
      const h = e?.endCoordinates?.height || 0;
      setKeyboardHeight(h);
      Animated.timing(keyboardAnim, {
        toValue: h,
        duration: e?.duration ?? 250,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    };

    const onHide = (e?: any) => {
      setKeyboardHeight(0);
      Animated.timing(keyboardAnim, {
        toValue: 0,
        duration: e?.duration ?? 200,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start();
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardAnim]);

  // Monitor messages for MEMORY_DATA extraction
  // In your useEffect that monitors messages:
  useEffect(() => {
    if (messages.length === 0) return;

    const lastMessage = messages[messages.length - 1];
    if (lastMessage.role !== 'assistant') return;

    const fullText = lastMessage.parts
      .filter(part => part.type === 'text')
      .map(part => part.text)
      .join('');

    const memoryData = parseMemoryData(fullText);

    if (memoryData) {
      // Don't save immediately - set as pending
      setPendingMemory(memoryData);
    }
  }, [messages]);

  // If there is already a user message in the chat (e.g. restored state), mark first message sent
  useEffect(() => {
    if (!hasSentFirstMessage && messages.some(m => m.role === 'user')) {
      setHasSentFirstMessage(true);
    }
  }, [messages, hasSentFirstMessage]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [messages]);

  const parseMemoryData = (text: string): { 
    memoryText: string; 
    category: string;
    people?: string[];
    location?: string | null;
    dateOfMemory?: string | null;
    emotionalTone?: string | null;
    tags?: string[];
  } | null => {
    const match = text.match(/MEMORY_DATA:\s*(\{.*\})/);
    if (match) {
      try {
        const data = JSON.parse(match[1]);
        if (data.memoryText && data.category) {
          return data;
        }
      } catch (e) {
        console.error('Failed to parse MEMORY_DATA:', e);
      }
    }
    return null;
  };

  const stripMemoryData = (text: string): string => {
    return text.split('MEMORY_DATA:')[0].trim();
  };

  const saveMemory = async (memoryData: {
  memoryText: string;
  category: string;
  people?: string[];
  location?: string | null;
  dateOfMemory?: string | null;
  emotionalTone?: string | null;
  tags?: string[];
}) => {
  if (isSavingMemory) return;

  setIsSavingMemory(true);

  try {
    const response = await fetch(generateAPIUrl('/api/memories'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: memoryData.memoryText,
        category: memoryData.category,
        people: memoryData.people || [],
        location: memoryData.location,
        dateOfMemory: memoryData.dateOfMemory,
        emotionalTone: memoryData.emotionalTone,
        tags: memoryData.tags || [],
      }),
    });

    const result = await response.json();

    if (result.success) {
      console.log('✅ Memory saved:', result.memory);
      setSavedMemories(prev => [...prev, result.memory]);
    } else {
      console.error('Failed to save memory:', result.error);
      Alert.alert('Error', 'Failed to save memory');
    }
  } catch (error) {
    console.error('Error saving memory:', error);
    Alert.alert('Error', 'Failed to save memory');
  } finally {
    setIsSavingMemory(false);
  }
};


  const handleSend = () => {
    if (!input.trim()) return;
    // mark that the user has sent their first message (keep empty state until this happens)
    if (!hasSentFirstMessage) setHasSentFirstMessage(true);
    sendMessage({ text: input });
    setInput('');
  };

  const hasContent = messages.length > 0 || input.trim().length > 0;

  if (!fontsLoaded) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.brown.dark} />
      </View>
    );
  }

  if (error) {
    return (
      <ScreenWrapper style={styles.errorContainer}>
        <Text style={styles.errorText}>{error.message}</Text>
      </ScreenWrapper>
    );
  }

  let paddingTop = Platform.OS === 'ios' ? height * 0.075 : 50;
  return (
    <View style={[styles.container, {paddingTop}]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardAvoidingView}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        {/* Header */}
        <Header></Header>

        {/* Background Circle - only show when empty state is active (before first user message) */}
        {!hasSentFirstMessage && (
          <Animated.View 
            style={[
              styles.circleBackground,
              {
                opacity: circleOpacity,
                transform: [{ scale: circleScale }],
              }
            ]} 
          />
        )}

        {/* Main Content */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollViewContent,
            !hasSentFirstMessage && styles.scrollViewContentCentered,
            { paddingBottom: spacingY._20 + scale(120) },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          scrollEnabled={true}
          showsVerticalScrollIndicator={true}
        >
          {!hasSentFirstMessage && (
            <Animated.View
              style={[
                styles.emptyStateContainer,
                {
                  transform: [
                    {
                      translateY: keyboardAnim.interpolate
                        ? keyboardAnim.interpolate({
                            inputRange: [0, 350],
                            outputRange: [0, 10],
                            extrapolate: 'clamp',
                          })
                        : 0,
                    },
                  ],
                },
              ]}
            >
              {/* Prompt continuation */}
              <Animated.View
                style={{
                  opacity: promptOpacity,
                  transform: [{ translateY: promptTranslateY }],
                }}
              >
                <Typo size={12} style={styles.promptContinuation}>
                  Pick up where you left off: Coffee with Matt...
                </Typo>
              </Animated.View>

              {/* Main prompt heading */}
              <Animated.View
                style={{
                  opacity: promptOpacity,
                  transform: [{ translateY: promptTranslateY }],
                }}
              >
                <Typo style={styles.mainPrompt} size={32}>
                  What do you want to remember?
                </Typo>
              </Animated.View>

              {/* Quick action buttons - scrolling horizontally */}
              <Animated.View 
                style={[
                  styles.quickActionsWrapper,
                  {
                    opacity: quickActionsOpacity,
                    transform: [{ translateY: quickActionsTranslateY }],
                  }
                ]}
              >
                <Animated.View
                  onLayout={e => {
                    const w = e.nativeEvent.layout.width;
                    // total width is the tripled content; single set width is total / 3
                    if (w && w !== totalQuickWidth) {
                      setTotalQuickWidth(w);
                      setSingleQuickWidth(Math.round(w / 3));
                    }
                  }}
                  style={[
                    styles.quickActionsAnimated,
                    {
                      transform: [{ translateX: scrollX }],
                    },
                  ]}
                >
                  {[...QUICK_ACTIONS, ...QUICK_ACTIONS, ...QUICK_ACTIONS].map((action, index) => (
                    <TouchableOpacity
                      key={index}
                      style={styles.quickActionButton}
                      onPress={() => router.push('/view')}
                    >
                      <Typo size={13} style={styles.quickActionText}>{action}</Typo>
                    </TouchableOpacity>
                  ))}
                </Animated.View>
              </Animated.View>
            </Animated.View>
          )}

          {/* Chat messages */}
          <View style={{paddingVertical: spacingY._20}}>
            {messages.map(m => {
              const fullText = m.parts
                .filter(part => part.type === 'text')
                .map(part => part.text)
                .join('')
                .trim();
              
              // Strip MEMORY_DATA from assistant messages
              const displayText = m.role === 'assistant' ? stripMemoryData(fullText) : fullText;
              
              return (
                <View
                  key={m.id}
                  style={[
                    styles.messageContainer,
                    m.role === 'user' ? styles.userMessageContainer : styles.assistantMessageContainer,
                  ]}
                >
                  <View
                    style={[
                      styles.messageBubble,
                      m.role === 'user' ? styles.userMessageBubble : styles.assistantMessageBubble,
                    ]}
                  >
                    <Text style={styles.messageText}>{displayText}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          

          {/* Saving indicator */}
          {isSavingMemory && (
            <View style={styles.savingIndicator}>
              <ActivityIndicator size="small" color={colors.brown.dark} />
              <Text style={styles.savingText}>Saving memory...</Text>
            </View>
          )}

          {/* Saved memory cards */}
          {savedMemories.map((memory, index) => (
            <View key={memory.id || index} style={styles.memoryCard}>
              <Text style={styles.memoryTimestamp}>
                Today, {new Date(memory.created_at).toLocaleTimeString('en-US', {
                  hour: 'numeric',
                  minute: '2-digit',
                })}
              </Text>
              <Text style={styles.memoryText} numberOfLines={2}>
                {memory.text}
              </Text>
              <View style={styles.memoryCategoryBadge}>
                <Text style={styles.memoryCategoryText}>
                  {memory.category || 'General'}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        {/* Save Memory Popup */}
        {pendingMemory && (
          <Animated.View 
            style={[
              styles.savePopupOverlay,
              {
                bottom: keyboardHeight > 0 ? keyboardHeight + 20 : 100,
              }
            ]}
          >
            <View style={styles.savePopup}>
              <Typo size={16} fontWeight={600} style={styles.savePopupTitle}>
                Save this memory?
              </Typo>
              
              <View style={styles.savePopupPreview}>
                <Text style={styles.savePopupText} numberOfLines={3}>
                  {pendingMemory.memoryText}
                </Text>
                {pendingMemory.category && (
                  <View style={styles.memoryCategoryBadge}>
                    <Text style={styles.memoryCategoryText}>
                      {pendingMemory.category}
                    </Text>
                  </View>
                )}
              </View>

              <View style={styles.savePopupButtons}>
                <TouchableOpacity
                  style={[styles.savePopupButton, styles.savePopupButtonSecondary]}
                  onPress={() => {
                    setPendingMemory(null);
                    // User can continue chatting
                  }}
                >
                  <Typo size={14} fontWeight={500}>Keep chatting</Typo>
                </TouchableOpacity>
                
                <TouchableOpacity
                  style={[styles.savePopupButton, styles.savePopupButtonPrimary]}
                  onPress={() => {
                    saveMemory(pendingMemory);
                    setPendingMemory(null);
                  }}
                >
                  <Typo size={14} fontWeight={600} style={{color: colors.neutral[100]}}>
                    Save memory
                  </Typo>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>
        )}

        {/* Input area */}
        <Animated.View 
          style={[
            styles.inputContainer,
            { 
              paddingBottom: hasContent ? spacingY._16 : spacingY._16,
              opacity: inputOpacity,
              transform: [{ translateY: inputTranslateY }],
            },
          ]}
        >
          <View style={styles.inputWrapper}>
            <TextInput
              style={[styles.textInput, {fontSize: scale(15)}]}
              placeholder="Create a new memory..."
              placeholderTextColor={colors.brown.medium}
              value={input}
              onChangeText={setInput}
              multiline
              maxLength={500}
            />
            <Pressable
              onPress={() => {
                if (input.trim()) {
                  handleSend();
                } else {
                  setShowVoiceModal(true);
                }
              }}
              style={({ pressed }) => [
                styles.sendButton,
                pressed && styles.sendButtonPressed,
              ]}
            >
              {input.trim() ? (
                <View style={styles.micButton}>
                  <Ionicons name="send" size={20} color={colors.brown.darkest} />
                </View>
              ) : (
                <View style={styles.micButton}>
                  <Ionicons name="mic" size={20} color={colors.brown.darkest} />
                </View>
              )}
            </Pressable>
          </View>
        </Animated.View>
        <VoiceTranscriptionModal
            visible={showVoiceModal}
            onClose={() => setShowVoiceModal(false)}
            onTranscriptionComplete={(text) => {
              setInput(text); // assuming your input state is called 'input'
            }}
          />
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.neutral[100],
    paddingBottom: spacingY._35,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.neutral[200],
  },
  errorContainer: {
    flex: 1,
    backgroundColor: colors.neutral[200],
  },
  errorText: {
    color: colors.brown.darkest,
    padding: spacingX._20,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  circleBackground: {
    position: 'absolute',
    width: width * 1.4,
    height: width  * 1.4,
    backgroundColor: colors.neutral[300],
    top: (width * 0.15),
    left: -(width * 0.2),
    borderRadius: width * 2.4,
    zIndex: 0, // keep behind high-z content but avoid negative zIndex which can hide on some platforms
    elevation: 0,
    opacity: 0.9,
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    flexGrow: 1,
    paddingHorizontal: spacingX._20,
    paddingBottom: spacingY._20,
  },
  scrollViewContentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
emptyStateContainer: {
  justifyContent: 'center',
  alignItems: 'center',
  paddingHorizontal: spacingX._20,
  gap: spacingY._16,
  paddingTop: verticalScale(100)
},
promptContinuation: {
  fontFamily: typography.sans,
  fontStyle: 'italic',
  color: colors.brown.medium,
  textAlign: 'center',
},
mainPrompt: {
  fontFamily: typography.serif,
  color: colors.brown.darkest,
  textAlign: 'center',
},
quickActionsWrapper: {
  height: scale(50),
  overflow: 'hidden',
  alignItems: 'center',
  marginTop: spacingY._8,
},
  quickActionsAnimated: {
    flexDirection: 'row',
    gap: spacingX._10,
    paddingHorizontal: spacingX._20,
  },
  quickActionButton: {
    backgroundColor: colors.brown.light,
    paddingHorizontal: spacingX._16,
    paddingVertical: spacingY._10,
    borderRadius: radius._10,
    height: 40,
    justifyContent: 'center',
  },
  quickActionText: {
    fontFamily: typography.sans,
    color: colors.brown.darkest,
  },
  messageContainer: {
    gap: spacingY._8,
  },
  userMessageContainer: {
    alignItems: 'flex-end',
  },
  assistantMessageContainer: {
    alignItems: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: spacingX._16,
    paddingVertical: spacingY._10,
    borderRadius: radius._6,
  },
  userMessageBubble: {
    backgroundColor: colors.brown.light,
    borderWidth: 1,
    borderColor: colors.brown.medium,
  },
  assistantMessageBubble: {
    backgroundColor: 'transparent',
  },
  messageText: {
    fontFamily: typography.sans,
    fontSize: typography.size.base,
    color: colors.brown.darkest,
    lineHeight: typography.size.base * typography.lineHeight.normal,
  },
  savePopupOverlay: {
  position: 'absolute',
  bottom: 100,
  left: spacingX._20,
  right: spacingX._20,
  zIndex: 100,
},
savePopup: {
  backgroundColor: colors.neutral[100],
  borderRadius: radius._16,
  padding: spacingX._20,
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.15,
  shadowRadius: 12,
  elevation: 8,
  borderWidth: 1,
  borderColor: colors.brown.light,
},
savePopupTitle: {
  color: colors.brown.darkest,
  marginBottom: spacingY._12,
},
savePopupPreview: {
  backgroundColor: colors.neutral[200],
  padding: spacingX._12,
  borderRadius: radius._8,
  marginBottom: spacingY._16,
  gap: spacingY._8,
},
savePopupText: {
  fontFamily: typography.sans,
  fontSize: typography.size.sm,
  color: colors.brown.darkest,
  lineHeight: typography.size.sm * 1.4,
},
savePopupButtons: {
  flexDirection: 'row',
  gap: spacingX._12,
},
savePopupButton: {
  flex: 1,
  paddingVertical: spacingY._12,
  borderRadius: radius._8,
  alignItems: 'center',
},
savePopupButtonSecondary: {
  backgroundColor: colors.neutral[200],
  borderWidth: 1,
  borderColor: colors.brown.medium,
},
savePopupButtonPrimary: {
  backgroundColor: colors.brown.dark,
},
  savingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacingY._16,
  },
  savingText: {
    marginLeft: spacingX._8,
    fontFamily: typography.sans,
    fontSize: typography.size.sm,
    color: colors.brown.medium,
  },
  memoryCard: {
    backgroundColor: colors.neutral[300],
    padding: spacingX._16,
    borderRadius: radius._12,
  },
  memoryTimestamp: {
    fontFamily: typography.sans,
    fontSize: typography.size.xs,
    color: colors.brown.medium,
    marginBottom: spacingY._8,
  },
  memoryText: {
    fontFamily: typography.sans,
    fontSize: typography.size.sm,
    color: colors.brown.darkest,
    marginBottom: spacingY._12,
  },
  memoryCategoryBadge: {
    backgroundColor: colors.accent.gold,
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._5,
    borderRadius: radius._15,
    alignSelf: 'flex-start',
  },
  memoryCategoryText: {
    fontFamily: typography.sans,
    fontSize: typography.size.xs,
    color: colors.accent.goldDark,
  },
  inputContainer: {
    paddingHorizontal: scale(25),
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(214, 196, 180, 0.2)',
    borderRadius: radius._12,
    paddingHorizontal: spacingX._16,
    paddingVertical: spacingY._10,
    borderWidth: 1,
    borderColor: 'rgba(90, 70, 60, 0.5)',
  },
  textInput: {
    flex: 1,
    fontFamily: typography.sans,
    fontSize: typography.size.base,
    color: colors.brown.darkest,
  },
  sendButton: {
    marginLeft: spacingX._10,
  },
  sendButtonPressed: {
    opacity: 0.6,
  },
  micButton: {
    width: scale(30),
    height: scale(30),
    borderRadius: radius._6,
    backgroundColor: '#DFD0C8',
    justifyContent: 'center',
    alignItems: 'center',
  },
});