import { generateAPIUrl } from '../utils';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { useState, useEffect, useRef } from 'react';
import { router } from 'expo-router';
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
  TouchableWithoutFeedback,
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
import { scale } from '@/utils/styling';

const QUICK_ACTIONS = ['Memories', 'Memory graph', 'Recent memories'];
const { width, height } = Dimensions.get('window');

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [savedMemories, setSavedMemories] = useState<any[]>([]);
  const scrollViewRef = useRef<ScrollView>(null);
  const scrollX = useRef(new Animated.Value(0)).current;
  const [totalQuickWidth, setTotalQuickWidth] = useState(0);
  const [singleQuickWidth, setSingleQuickWidth] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardAnim = useRef(new Animated.Value(0)).current;
  const [hasSentFirstMessage, setHasSentFirstMessage] = useState(false);

  // Load fonts
  const [fontsLoaded] = useFonts({
    Lora_400Regular,
    Lora_700Bold,
    WorkSans_400Regular,
    WorkSans_500Medium,
    WorkSans_600SemiBold,
    WorkSans_700Bold,
  });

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
      saveMemory(memoryData.memoryText, memoryData.category);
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

  const parseMemoryData = (text: string): { memoryText: string; category: string } | null => {
    const match = text.match(/MEMORY_DATA:\s*({.*})/);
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

  const saveMemory = async (text: string, category: string) => {
    if (isSavingMemory) return;

    setIsSavingMemory(true);

    try {
      const response = await fetch(generateAPIUrl('/api/memories'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          category,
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
      <TouchableWithoutFeedback onPress={() => Keyboard.dismiss()}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardAvoidingView}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerContent}>
              <TouchableOpacity onPress={() => console.log('Menu pressed')}>
                <Ionicons name="menu" size={24} color={colors.brown.darkest} />
              </TouchableOpacity>
              <Typo fontWeight={500} size={18}>Good morning, Aditi</Typo>
              <View style={styles.headerSpacer} />
            </View>
          </View>

          {/* Background Circle - only show when empty state is active (before first user message) */}
          {!hasSentFirstMessage && (
            <View style={styles.circleBackground} />
          )}

          {/* Main Content */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={[
              styles.scrollViewContent,
              !hasSentFirstMessage && styles.scrollViewContentCentered,
            ]}
            // ensure taps on inputs/buttons don't prevent scrolling and nested scrolls work
            keyboardShouldPersistTaps="handled"
            nestedScrollEnabled={true}
            scrollEnabled={true}
            showsVerticalScrollIndicator={true}
          >
            {!hasSentFirstMessage && (
              <Animated.View
                style={[
                  styles.emptyStateContainer,
                  // translate up a small, clamped amount when keyboard is visible so the empty state
                  // moves slightly above the keyboard without shifting the input area too much.
                  {
                    transform: [
                      {
                        translateY: keyboardAnim.interpolate
                          ? keyboardAnim.interpolate({
                              inputRange: [0, 350],
                              outputRange: [0, 40],
                              extrapolate: 'clamp',
                            })
                          : 0,
                      },
                    ],
                  },
                ]}
              >
                {/* Prompt continuation */}
                <Typo size={12} style={styles.promptContinuation}>
                  Pick up where you left off: Coffee with Matt...
                </Typo>

                {/* Main prompt heading */}
                <Typo style={styles.mainPrompt} size={32}>
                  What do you want to remember?
                </Typo>

                {/* Quick action buttons - scrolling horizontally */}
                <View style={styles.quickActionsWrapper}>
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
                        onPress={() => console.log(`${action} pressed`)}
                      >
                        <Typo size={13} style={styles.quickActionText}>{action}</Typo>
                      </TouchableOpacity>
                    ))}
                  </Animated.View>
                </View>
              </Animated.View>
            )}

            {/* Chat messages */}
            <View style={{paddingVertical: spacingY._20}}>
              {messages.map(m => {
              const displayText = m.parts
                .filter(part => part.type === 'text')
                .map(part => part.text)
                .join('')
                .replace(/MEMORY_DATA:\s*{.*}/, '')
                .trim();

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

          

          {/* Input area */}
          <View style={[
            styles.inputContainer,
            // keep input padding consistent so the input itself doesn't jump when keyboard opens
            { paddingBottom: hasContent ? spacingY._16 : spacingY._16 },
          ]}>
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
                onPress={handleSend}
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
          </View>
        </KeyboardAvoidingView>
      </TouchableWithoutFeedback>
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
  header: {
    paddingHorizontal: scale(25),
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerSpacer: {
    width: 24,
  },
  circleBackground: {
    position: 'absolute',
    width: width * 1.4,
    height: width  * 1.4,
    backgroundColor: colors.neutral[200],
    top: (width * 0.15),
    left: -(width * 0.2),
    borderRadius: width * 2.4,
    // put the background behind other content so it doesn't cover the quick actions
    zIndex: -1,
    // on Android zIndex may need elevation to affect stacking; keep it low so it stays behind
    elevation: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollViewContent: {
    paddingHorizontal: spacingX._20,
    paddingBottom: spacingY._20,
  },
  scrollViewContentCentered: {
    flexGrow: 1,
    justifyContent: 'center',
  },
emptyStateContainer: {
  alignItems: 'center',
  paddingHorizontal: spacingX._20,
  gap: spacingY._16,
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
  zIndex: 2,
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
    marginTop: spacingY._16,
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