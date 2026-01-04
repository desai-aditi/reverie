// app/(tabs)/graph.tsx
import { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
  Dimensions,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '@/components/ScreenWrapper';
import Typo from '@/components/Typo';
import { colors, spacingX, spacingY, radius } from '../constants/theme';
import { generateAPIUrl } from '../utils';
import { Asset } from 'expo-asset';
import Header from '@/components/Header';

const { width, height } = Dimensions.get('window');

type GroupByMode = 'people' | 'category' | 'mixed';

export default function GraphScreen() {
  const [isLoading, setIsLoading] = useState(true);
  const [graphData, setGraphData] = useState<any>(null);
  const [groupBy, setGroupBy] = useState<GroupByMode>('people');
  const [webViewReady, setWebViewReady] = useState(false);
  const webViewRef = useRef<WebView>(null);
  const [htmlContent, setHtmlContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Load local HTML asset for the graph (async)
  useEffect(() => {
    const loadHTML = async () => {
      try {
        const assets = await Asset.loadAsync(require('../assets/graph.html'));
        const localUri = Array.isArray(assets) ? (assets[0] as any).localUri : (assets as any).localUri;
        if (!localUri) {
          console.warn('No localUri found for graph.html asset');
          return;
        }
        const resp = await fetch(localUri);
        const text = await resp.text();
        setHtmlContent(text);
      } catch (err) {
        console.error('Failed to load graph HTML asset', err);
        setError('Failed to load graph visualization');
      }
    };
    loadHTML();
  }, []);

  // Fetch graph data from API
  const fetchGraphData = async (mode: GroupByMode) => {
    setIsLoading(true);
    setError(null);
    
    try {
      const url = generateAPIUrl(`/api/graph?groupBy=${mode}&limit=200`);
      console.log('🌐 Fetching from URL:', url);
      
      const response = await fetch(url);
      console.log('📡 Response status:', response.status);
      console.log('📡 Response headers:', response.headers);
      
      // Check content type
      const contentType = response.headers.get('content-type');
      console.log('📄 Content-Type:', contentType);
      
      if (!contentType || !contentType.includes('application/json')) {
        const text = await response.text();
        console.error('❌ Response is not JSON. First 500 chars:', text.substring(0, 500));
        throw new Error(`Server returned ${contentType || 'unknown content'} instead of JSON`);
      }
      
      const result = await response.json();
      console.log('✅ Parsed JSON result:', result);

      if (result.success) {
        setGraphData(result.graph);
        
        // Send data to WebView if it's ready
        if (webViewReady) {
          sendMessageToWebView({
            type: 'initGraph',
            graphData: {
              nodes: result.graph.nodes,
              links: result.graph.edges.map((e: any) => ({
                source: e.source,
                target: e.target,
                type: e.type,
                strength: e.strength
              }))
            }
          });
        }
      } else {
        const errorMsg = result.error || 'Failed to load graph data';
        console.error('❌ API returned error:', errorMsg, result.details);
        setError(errorMsg);
        Alert.alert('Error', errorMsg);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Failed to load graph';
      console.error('❌ Error fetching graph:', error);
      setError(errorMsg);
      Alert.alert('Error', errorMsg);
    } finally {
      setIsLoading(false);
    }
  };

  // Load data on mount
  useEffect(() => {
    fetchGraphData(groupBy);
  }, [groupBy]);

  // Send graph data when WebView is ready
  useEffect(() => {
    if (webViewReady && graphData) {
      sendMessageToWebView({
        type: 'initGraph',
        graphData: {
          nodes: graphData.nodes,
          links: graphData.edges.map((e: any) => ({
            source: e.source,
            target: e.target,
            type: e.type,
            strength: e.strength
          }))
        }
      });
    }
  }, [webViewReady, graphData]);

  const sendMessageToWebView = (message: any) => {
    webViewRef.current?.postMessage(JSON.stringify(message));
  };

  const handleWebViewMessage = (event: any) => {
    try {
      const message = JSON.parse(event.nativeEvent.data);

      switch (message.type) {
        case 'webViewReady':
          console.log('WebView ready');
          setWebViewReady(true);
          break;

        case 'graphReady':
          console.log('Graph rendered');
          setIsLoading(false);
          break;

        case 'nodeClick':
          console.log('Node clicked:', message.node);
          handleNodeClick(message.node);
          break;

        default:
          console.log('Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('Error parsing WebView message:', error);
    }
  };

  const handleNodeClick = (node: any) => {
    if (node.type === 'memory') {
      Alert.alert(
        node.label,
        node.metadata?.text || 'No description',
        [
          { text: 'Close', style: 'cancel' },
          { 
            text: 'View Full Memory', 
            onPress: () => {
              console.log('Navigate to memory:', node.id);
            }
          }
        ]
      );
    } else if (node.type === 'person') {
      Alert.alert(
        node.label,
        `${node.metadata?.memoryCount || 0} memories with this person`,
        [
          { text: 'Close', style: 'cancel' },
          { 
            text: 'See All Memories', 
            onPress: () => {
              console.log('Show memories with:', node.label);
            }
          }
        ]
      );
    } else if (node.type === 'category') {
      Alert.alert(
        node.label,
        `${node.metadata?.memoryCount || 0} memories in this category`,
        [{ text: 'Close', style: 'cancel' }]
      );
    }
  };

  const handleGroupByChange = (mode: GroupByMode) => {
    setGroupBy(mode);
  };

  return (
    <ScreenWrapper style={styles.container}>
      {/* Header */}
      <Header />
      <View style={styles.header}>
        {/* <Typo fontWeight={600} size={24} style={styles.title}>
          Memory Graph
        </Typo> */}

        {/* Group By Selector */}
        <View style={styles.groupByContainer}>
          <TouchableOpacity
            style={[
              styles.groupByButton,
              groupBy === 'people' && styles.groupByButtonActive
            ]}
            onPress={() => handleGroupByChange('people')}
          >
            <Ionicons 
              name="people" 
              size={16} 
              color={groupBy === 'people' ? colors.neutral[100] : colors.brown.dark} 
            />
            <Typo 
              size={12} 
              fontWeight={500}
              style={[
                styles.groupByText,
                (groupBy === 'people' ? styles.groupByTextActive : undefined)
              ] as any}
            >
              People
            </Typo>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.groupByButton,
              groupBy === 'category' && styles.groupByButtonActive
            ]}
            onPress={() => handleGroupByChange('category')}
          >
            <Ionicons 
              name="grid" 
              size={16} 
              color={groupBy === 'category' ? colors.neutral[100] : colors.brown.dark} 
            />
            <Typo 
              size={12} 
              fontWeight={500}
              style={[
                styles.groupByText,
                (groupBy === 'category' ? styles.groupByTextActive : undefined)
              ] as any}
            >
              Categories
            </Typo>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.groupByButton,
              groupBy === 'mixed' && styles.groupByButtonActive
            ]}
            onPress={() => handleGroupByChange('mixed')}
          >
            <Ionicons 
              name="apps" 
              size={16} 
              color={groupBy === 'mixed' ? colors.neutral[100] : colors.brown.dark} 
            />
            <Typo 
              size={12} 
              fontWeight={500}
                style={[
                  styles.groupByText,
                  (groupBy === 'mixed' ? styles.groupByTextActive : undefined)
                ] as any}
            >
              Mixed
            </Typo>
          </TouchableOpacity>
        </View>
      </View>

      {/* Graph WebView */}
      <View style={styles.graphContainer}>
        {isLoading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={colors.brown.dark} />
            <Typo size={14} style={styles.loadingText}>
              Loading graph...
            </Typo>
          </View>
        )}

        {error && !isLoading && (
          <View style={styles.errorOverlay}>
            <Ionicons name="alert-circle" size={48} color={colors.brown.medium} />
            <Typo size={16} fontWeight={600} style={styles.errorTitle}>
              Unable to Load Graph
            </Typo>
            <Typo size={14} style={styles.errorText}>
              {error}
            </Typo>
            <TouchableOpacity 
              style={styles.retryButton}
              onPress={() => fetchGraphData(groupBy)}
            >
              <Typo size={14} fontWeight={600} style={styles.retryButtonText}>
                Retry
              </Typo>
            </TouchableOpacity>
          </View>
        )}

        {htmlContent && !error && (
          <WebView
            ref={webViewRef}
            source={{ html: htmlContent }}
            onMessage={handleWebViewMessage}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            startInLoadingState={false}
            style={styles.webView}
            scrollEnabled={false}
            bounces={false}
            allowsInlineMediaPlayback={true}
            mediaPlaybackRequiresUserAction={false}
            mixedContentMode="always"
            onError={(syntheticEvent) => {
              const { nativeEvent } = syntheticEvent;
              console.error('WebView error:', nativeEvent);
            }}
          />
        )}
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.neutral[100],
  },
  header: {
    paddingHorizontal: spacingX._20,
    paddingTop: Platform.OS === 'ios' ? spacingY._16 : spacingY._20,
    paddingBottom: spacingY._16,
    gap: spacingY._12,
  },
  title: {
    color: colors.brown.darkest,
  },
  groupByContainer: {
    flexDirection: 'row',
    gap: spacingX._8,
  },
  groupByButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacingX._8,
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._8,
    borderRadius: radius._8,
    backgroundColor: colors.neutral[200],
    borderWidth: 1,
    borderColor: colors.brown.light,
  },
  groupByButtonActive: {
    backgroundColor: colors.brown.dark,
    borderColor: colors.brown.dark,
  },
  groupByText: {
    color: colors.brown.dark,
  },
  groupByTextActive: {
    color: colors.neutral[100],
  },
  graphContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: colors.neutral[100],
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.neutral[100],
    zIndex: 1000,
  },
  loadingText: {
    marginTop: spacingY._12,
    color: colors.brown.medium,
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.neutral[100],
    zIndex: 1000,
    padding: spacingX._20,
  },
  errorTitle: {
    color: colors.brown.darkest,
    marginTop: spacingY._12,
  },
  errorText: {
    color: colors.brown.medium,
    textAlign: 'center',
    marginTop: spacingY._8,
  },
  retryButton: {
    marginTop: spacingY._20,
    paddingHorizontal: spacingX._20,
    paddingVertical: spacingY._12,
    backgroundColor: colors.brown.dark,
    borderRadius: radius._8,
  },
  retryButtonText: {
    color: colors.neutral[100],
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacingX._16,
    paddingVertical: spacingY._12,
    paddingHorizontal: spacingX._20,
    backgroundColor: colors.neutral[200],
    borderTopWidth: 1,
    borderTopColor: colors.brown.light,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacingX._8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    color: colors.brown.dark,
  },
});