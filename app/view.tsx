import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  FlatList,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { format, isToday, isYesterday } from 'date-fns';
import Typo from '@/components/Typo';
import { colors, spacingX, spacingY, radius, typography } from '@/constants/theme';
import ScreenWrapper from '@/components/ScreenWrapper';
import Header from '@/components/Header';
import { scale } from '@/utils/styling';

// Types
interface Memory {
  id: string;
  title: string;
  text: string;
  category: string;
  people?: string[] | null;
  created_at: string;
  similarity?: number; // For semantic search results
}

interface GroupedMemories {
  date: string;
  memories: Memory[];
}

type SearchMode = 'keyword' | 'semantic';

// Category colors mapping using your theme
const CATEGORY_COLORS: Record<string, string> = {
  family: colors.accent.terracotta,
  friends: colors.accent.sage,
  work: colors.brown.medium,
  personal: colors.accent.lavender,
  general: colors.brown.light,
  ideas: colors.accent.gold,
  food: colors.accent.gold,
};

export default function MemoriesScreen() {
  const router = useRouter();
  const [allMemories, setAllMemories] = useState<Memory[]>([]);
  const [displayedMemories, setDisplayedMemories] = useState<Memory[]>([]);
  const [groupedMemories, setGroupedMemories] = useState<GroupedMemories[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'graph'>('list');
  
  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<SearchMode>('keyword');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Memory[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Fetch all memories from API
  const fetchMemories = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      const response = await fetch('/api/memories');
      
      if (!response.ok) {
        throw new Error('Failed to fetch memories');
      }

      const data = await response.json();
      const memories = data.memories || [];
      setAllMemories(memories);
      
      // Only update displayed memories if not showing search results
      if (!showSearchResults) {
        setDisplayedMemories(memories);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Error fetching memories:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [showSearchResults]);

  // Perform search
  const performSearch = useCallback(async (query: string, mode: SearchMode) => {
    if (!query.trim()) {
      // Clear search
      setShowSearchResults(false);
      setSearchResults([]);
      setDisplayedMemories(allMemories);
      return;
    }

    try {
      setIsSearching(true);
      setError(null);

      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim(),
          mode,
          limit: 50,
          threshold: 0.3, // Lower threshold for more results
        }),
      });

      if (!response.ok) {
        throw new Error('Search failed');
      }

      const data = await response.json();
      const results = data.results || [];
      
      setSearchResults(results);
      setDisplayedMemories(results);
      setShowSearchResults(true);
      
      console.log(`🔍 Found ${results.length} results for "${query}" (${mode})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed');
      console.error('Search error:', err);
    } finally {
      setIsSearching(false);
    }
  }, [allMemories]);

  // Debounced keyword search (real-time)
  useEffect(() => {
    if (searchMode === 'keyword') {
      const timer = setTimeout(() => {
        if (searchQuery.trim()) {
          performSearch(searchQuery, 'keyword');
        } else {
          setShowSearchResults(false);
          setDisplayedMemories(allMemories);
        }
      }, 300);

      return () => clearTimeout(timer);
    }
  }, [searchQuery, searchMode, allMemories, performSearch]);

  // Group memories by date
  useEffect(() => {
    if (displayedMemories.length === 0) {
      setGroupedMemories([]);
      return;
    }

    const groups: Record<string, Memory[]> = {};

    displayedMemories.forEach((memory) => {
      const date = new Date(memory.created_at);
      const dateKey = getDateLabel(date);

      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(memory);
    });

    const grouped = Object.entries(groups).map(([date, mems]) => ({
      date,
      memories: mems,
    }));

    setGroupedMemories(grouped);
  }, [displayedMemories]);

  // Initial fetch
  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  // Get human-readable date label
  const getDateLabel = (date: Date): string => {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMMM d, yyyy');
  };

  // Handle refresh
  const onRefresh = useCallback(() => {
    fetchMemories(true);
  }, [fetchMemories]);

  // Handle memory press
  const handleMemoryPress = (memoryId: string) => {
    // Navigate to the view route with query param to satisfy typed routes
    router.push(`/view?memoryId=${encodeURIComponent(memoryId)}`);
  };

  // Handle search mode toggle
  const handleSearchModeToggle = () => {
    const newMode = searchMode === 'keyword' ? 'semantic' : 'keyword';
    setSearchMode(newMode);
    
    // Re-search with new mode if there's a query
    if (searchQuery.trim()) {
      performSearch(searchQuery, newMode);
    }
  };

  // Handle semantic search submit
  const handleSemanticSearchSubmit = () => {
    if (searchQuery.trim()) {
      Keyboard.dismiss();
      performSearch(searchQuery, 'semantic');
    }
  };

  // Clear search
  const clearSearch = () => {
    setSearchQuery('');
    setShowSearchResults(false);
    setSearchResults([]);
    setDisplayedMemories(allMemories);
  };

  // Results summary
  const resultsText = useMemo(() => {
    if (!showSearchResults) return null;
    
    const count = displayedMemories.length;
    const modeText = searchMode === 'keyword' ? 'keyword' : 'semantic';
    
    return `${count} result${count !== 1 ? 's' : ''} • ${modeText} search`;
  }, [showSearchResults, displayedMemories.length, searchMode]);

  // Render empty state
  if (!isLoading && allMemories.length === 0) {
    return (
      <ScreenWrapper>
        <Header />
        {/* <ViewToggle mode={viewMode} onModeChange={setViewMode} /> */}
        <View style={styles.emptyState}>
          <Typo size={20} fontWeight={700} color={colors.brown.darkest}>
            No Memories Yet
          </Typo>
          <Typo size={14} fontWeight={400} color={colors.brown.medium}>
            Start creating memories in the Chat tab!
          </Typo>
        </View>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          mode={searchMode}
          onModeToggle={handleSearchModeToggle}
          onSubmit={handleSemanticSearchSubmit}
          onClear={clearSearch}
          isSearching={isSearching}
        />
      </ScreenWrapper>
    );
  }

  // Render error state
  if (error && !isRefreshing && !isSearching) {
    return (
      <ScreenWrapper>
        <Header />
        {/* <ViewToggle mode={viewMode} onModeChange={setViewMode} /> */}
        <View style={styles.errorState}>
          <Typo size={20} fontWeight={700} color={colors.accent.terracottaDark}>
            Oops!
          </Typo>
          <Typo size={14} fontWeight={400} color={colors.brown.medium}>
            {error}
          </Typo>
          <TouchableOpacity style={styles.retryButton} onPress={() => fetchMemories()}>
            <Typo size={14} fontWeight={600} color={colors.neutral.white}>
              Retry
            </Typo>
          </TouchableOpacity>
        </View>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          mode={searchMode}
          onModeToggle={handleSearchModeToggle}
          onSubmit={handleSemanticSearchSubmit}
          onClear={clearSearch}
          isSearching={isSearching}
        />
      </ScreenWrapper>
    );
  }

  // Render loading state
  if (isLoading) {
    return (
      <ScreenWrapper>
        <Header />
        {/* <ViewToggle mode={viewMode} onModeChange={setViewMode} /> */}
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color={colors.brown.darkest} />
          <Typo size={14} fontWeight={400} color={colors.brown.medium}>
            Loading memories...
          </Typo>
        </View>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          mode={searchMode}
          onModeToggle={handleSearchModeToggle}
          onSubmit={handleSemanticSearchSubmit}
          onClear={clearSearch}
          isSearching={isSearching}
        />
      </ScreenWrapper>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{flex: 1}}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
       <ScreenWrapper>
      {/* Header */}
      <Header />

      {/* View Toggle */}
      {/* <ViewToggle mode={viewMode} onModeChange={setViewMode} /> */}

      {/* Search Results Summary */}
      {showSearchResults && resultsText && (
        <View style={styles.resultsHeader}>
          <Typo size={14} fontWeight={500} color={colors.brown.medium}>
            {resultsText}
          </Typo>
          <TouchableOpacity onPress={clearSearch} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Typo size={14} fontWeight={600} color={colors.brown.darkest}>
              Clear
            </Typo>
          </TouchableOpacity>
        </View>
      )}

      {/* Memory List */}
      {displayedMemories.length === 0 && showSearchResults ? (
        <View style={styles.emptySearchState}>
          <Typo size={18} fontWeight={600} color={colors.brown.darkest}>
            No results found
          </Typo>
          <Typo size={14} fontWeight={400} color={colors.brown.medium}>
            Try a different search term or switch modes
          </Typo>
        </View>
      ) : (
        <FlatList
          data={groupedMemories}
          keyExtractor={(item) => item.date}
          renderItem={({ item }) => (
            <View style={styles.dateGroup}>
              <Typo size={16} fontWeight={600} color={colors.brown.darkest}>
                {item.date}
              </Typo>
              {item.memories.map((memory) => (
                <MemoryCard
                  key={memory.id}
                  memory={memory}
                  onPress={() => handleMemoryPress(memory.id)}
                  showSimilarity={showSearchResults && searchMode === 'semantic'}
                />
              ))}
            </View>
          )}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Fixed Search Bar at Bottom */}
      <SearchBar
        value={searchQuery}
        onChangeText={setSearchQuery}
        mode={searchMode}
        onModeToggle={handleSearchModeToggle}
        onSubmit={handleSemanticSearchSubmit}
        onClear={clearSearch}
        isSearching={isSearching}
      />
    </ScreenWrapper>
    </KeyboardAvoidingView>
  );
}

// Search Bar Component
interface SearchBarProps {
  value: string;
  onChangeText: (text: string) => void;
  mode: SearchMode;
  onModeToggle: () => void;
  onSubmit: () => void;
  onClear: () => void;
  isSearching: boolean;
}

function SearchBar({ 
  value, 
  onChangeText, 
  mode, 
  onModeToggle, 
  onSubmit, 
  onClear, 
  isSearching 
}: SearchBarProps) {
  return (
    <View style={styles.searchContainer}>
      <View style={styles.searchWrapper}>
        <View style={styles.searchIconContainer}>
          <Typo size={18} fontWeight={400} color={colors.brown.medium}>
            🔍
          </Typo>
        </View>
        <TextInput
          style={styles.searchInput}
          placeholder={
            mode === 'keyword' 
              ? 'Search memories...' 
              : 'Search by meaning...'
          }
          placeholderTextColor={colors.brown.medium}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={mode === 'semantic' ? onSubmit : undefined}
          returnKeyType={mode === 'semantic' ? 'search' : 'done'}
        />
        
        {/* Clear button */}
        {value.length > 0 && (
          <TouchableOpacity 
            onPress={onClear}
            style={styles.clearButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Typo size={18} fontWeight={400} color={colors.brown.medium}>
              ✕
            </Typo>
          </TouchableOpacity>
        )}
        
        {/* Loading indicator */}
        {isSearching && (
          <ActivityIndicator size="small" color={colors.brown.darkest} style={styles.searchLoader} />
        )}
        
        {/* Mode toggle button */}
        <TouchableOpacity
          onPress={onModeToggle}
          style={[
            styles.modeToggle,
            mode === 'semantic' && styles.modeToggleActive
          ]}
          activeOpacity={0.7}
        >
          <Typo 
            size={12} 
            fontWeight={600} 
            color={mode === 'semantic' ? colors.neutral.white : colors.brown.dark}
          >
            {mode === 'keyword' ? 'ABC' : '🧠'}
          </Typo>
        </TouchableOpacity>
      </View>
      
      {/* Mode hint */}
      <View style={styles.modeHint}>
        <Typo size={11} fontWeight={400} color={colors.brown.medium}>
          {mode === 'keyword' 
            ? 'Type to search • Tap 🧠 for AI semantic search' 
            : 'AI-powered search • Press return to search'}
        </Typo>
      </View>
    </View>
  );
}

// // View Toggle Component
// interface ViewToggleProps {
//   mode: 'list' | 'graph';
//   onModeChange: (mode: 'list' | 'graph') => void;
// }

// function ViewToggle({ mode, onModeChange }: ViewToggleProps) {
//   const [slideAnim] = useState(new Animated.Value(mode === 'list' ? 0 : 1));

//   useEffect(() => {
//     Animated.spring(slideAnim, {
//       toValue: mode === 'list' ? 0 : 1,
//       useNativeDriver: false,
//       speed: 20,
//       bounciness: 8,
//     }).start();
//   }, [mode, slideAnim]);

//   const sliderPosition = slideAnim.interpolate({
//     inputRange: [0, 1],
//     outputRange: ['0%', '50%'],
//   });

//   return (
//     <View style={styles.toggleContainer}>
//       <Animated.View
//         style={[
//           styles.toggleSlider,
//           {
//             left: sliderPosition,
//           },
//         ]}
//       />
      
//       <TouchableOpacity
//         style={styles.toggleButton}
//         onPress={() => onModeChange('list')}
//         activeOpacity={0.7}
//       >
//         <Typo 
//           size={14} 
//           fontWeight={500} 
//           color={mode === 'list' ? colors.neutral.white : colors.brown.medium}
//         >
//           List View
//         </Typo>
//       </TouchableOpacity>
//       <TouchableOpacity
//         style={styles.toggleButton}
//         onPress={() => onModeChange('graph')}
//         activeOpacity={0.7}
//       >
//         <Typo 
//           size={14} 
//           fontWeight={500} 
//           color={mode === 'graph' ? colors.neutral.white : colors.brown.medium}
//         >
//           Graph View
//         </Typo>
//       </TouchableOpacity>
//     </View>
//   );
// }

// Memory Card Component
interface MemoryCardProps {
  memory: Memory;
  onPress: () => void;
  showSimilarity?: boolean;
}

function MemoryCard({ memory, onPress, showSimilarity }: MemoryCardProps) {
  const categoryColor = CATEGORY_COLORS[memory.category.toLowerCase()] || CATEGORY_COLORS.general;
  const timeString = format(new Date(memory.created_at), 'h:mm a');
  const hasPeople = memory.people && memory.people.length > 0;
  const similarityPercent = memory.similarity ? Math.round(memory.similarity * 100) : null;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <Typo size={13} fontWeight={600} color={colors.brown.darkest}>
          {timeString}
        </Typo>
        {showSimilarity && similarityPercent && (
          <View style={styles.similarityBadge}>
            <Typo size={11} fontWeight={600} color={colors.accent.sage}>
              {similarityPercent}% match
            </Typo>
          </View>
        )}
      </View>
      <View style={styles.cardTextContainer}>
        <Typo size={14} fontWeight={400} color={colors.brown.dark}>
          {memory.text}
        </Typo>
      </View>
      <View style={styles.metadataRow}>
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
          <Typo size={12} fontWeight={500} color={colors.brown.darkest}>
            {memory.category}
          </Typo>
        </View>
        {hasPeople && (
          <View style={styles.peopleBadge}>
            <Typo size={12} fontWeight={400} color={colors.brown.dark}>
              👤 {memory.people!.join(', ')}
            </Typo>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  toggleContainer: {
    flexDirection: 'row',
    marginHorizontal: spacingX._20,
    marginVertical: spacingY._16,
    backgroundColor: 'rgba(214, 196, 180, 0.3)',
    borderRadius: radius._24,
    borderWidth: 1,
    borderColor: 'rgba(90, 70, 60, 0.2)',
    position: 'relative',
    overflow: 'hidden',
  },
  toggleSlider: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: '50%',
    backgroundColor: colors.brown.darkest,
    borderRadius: radius._20,
    shadowColor: colors.brown.darkest,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: spacingY._10,
    alignItems: 'center',
    borderRadius: radius._20,
    zIndex: 1,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacingX._20,
    marginBottom: spacingY._12,
    paddingVertical: spacingY._8,
    paddingHorizontal: spacingX._12,
    backgroundColor: 'rgba(214, 196, 180, 0.2)',
    borderRadius: radius._8,
  },
  listContent: {
    // paddingTop: spacingY._20,
    paddingBottom: spacingY._40 + 100,
  },
  dateGroup: {
    marginBottom: spacingY._20,
  },
  card: {
    backgroundColor: colors.neutral.white,
    borderRadius: radius._8,
    padding: spacingX._16,
    marginTop: spacingY._12,
    borderWidth: 1,
    borderColor: colors.brown.light,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTextContainer: {
    marginVertical: spacingY._8,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacingX._8,
  },
  categoryBadge: {
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._7,
    borderRadius: radius._16,
  },
  peopleBadge: {
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._7,
    borderRadius: radius._16,
    backgroundColor: 'rgba(214, 196, 180, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(90, 70, 60, 0.2)',
    maxWidth: '70%',
  },
  similarityBadge: {
    paddingHorizontal: spacingX._10,
    paddingVertical: spacingY._5,
    backgroundColor: 'rgba(135, 169, 107, 0.15)',
    borderRadius: radius._12,
    borderWidth: 1,
    borderColor: colors.accent.sage,
  },
  searchContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.neutral[100],
    paddingHorizontal: spacingX._20,
    paddingTop: spacingY._12,
    paddingBottom: spacingY._25,
    borderTopWidth: 1,
    borderTopColor: colors.brown.light,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 5,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(214, 196, 180, 0.2)',
    borderRadius: radius._10,
    paddingHorizontal: spacingX._16,
    paddingVertical: spacingY._8,
    borderWidth: 1,
    borderColor: 'rgba(90, 70, 60, 0.3)',
  },
  searchIconContainer: {
    marginRight: spacingX._10,
  },
  searchInput: {
    flex: 1,
    fontSize: scale(14),
    color: colors.brown.darkest,
    fontFamily: typography.sans,
  },
  clearButton: {
    marginLeft: spacingX._8,
    padding: spacingX._5,
  },
  searchLoader: {
    marginLeft: spacingX._8,
  },
  modeToggle: {
    marginLeft: spacingX._12,
    paddingHorizontal: spacingX._12,
    paddingVertical: spacingY._5,
    backgroundColor: 'rgba(214, 196, 180, 0.3)',
    borderRadius: radius._16,
    borderWidth: 1,
    borderColor: 'rgba(90, 70, 60, 0.2)',
  },
  modeToggleActive: {
    backgroundColor: colors.brown.darkest,
    borderColor: colors.brown.darkest,
  },
  modeHint: {
    marginTop: spacingY._5,
    alignItems: 'center',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacingX._30,
    paddingBottom: 120,
  },
  emptySearchState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacingX._30,
    paddingBottom: 120,
    gap: spacingY._8,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacingX._30,
    paddingBottom: 120,
  },
  retryButton: {
    backgroundColor: colors.brown.darkest,
    paddingHorizontal: spacingX._24,
    paddingVertical: spacingY._12,
    borderRadius: radius._8,
    marginTop: spacingY._12,
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 120,
  },
});