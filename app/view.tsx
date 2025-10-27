import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import { format, isToday, isYesterday, isThisWeek, isThisYear } from 'date-fns';

// Types
interface Memory {
  id: string;
  title: string;
  text: string;
  category: string;
  created_at: string;
}

interface GroupedMemories {
  date: string;
  memories: Memory[];
}

// Category colors mapping
const CATEGORY_COLORS: Record<string, string> = {
  general: '#6B7280',
  work: '#3B82F6',
  personal: '#8B5CF6',
  ideas: '#F59E0B',
  travel: '#10B981',
  food: '#EF4444',
  health: '#EC4899',
  learning: '#14B8A6',
};

export default function MemoriesScreen() {
  const router = useRouter();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [groupedMemories, setGroupedMemories] = useState<GroupedMemories[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch memories from API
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
      setMemories(data.memories || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Error fetching memories:', err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  // Group memories by date
  useEffect(() => {
    if (memories.length === 0) {
      setGroupedMemories([]);
      return;
    }

    const groups: Record<string, Memory[]> = {};

    memories.forEach((memory) => {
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
  }, [memories]);

  // Initial fetch
  useEffect(() => {
    fetchMemories();
  }, [fetchMemories]);

  // Get human-readable date label
  const getDateLabel = (date: Date): string => {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    if (isThisWeek(date)) return format(date, 'EEEE'); // Day name
    if (isThisYear(date)) return format(date, 'MMMM d'); // Month Day
    return format(date, 'MMMM d, yyyy'); // Full date
  };

  // Handle refresh
  const onRefresh = useCallback(() => {
    fetchMemories(true);
  }, [fetchMemories]);

  // Handle memory press
  const handleMemoryPress = (memoryId: string) => {
    router.push(`/${memoryId}`);
  };

  // Render empty state
  if (!isLoading && memories.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyTitle}>No Memories Yet</Text>
          <Text style={styles.emptyText}>
            Start creating memories in the Chat tab!
          </Text>
        </View>
      </View>
    );
  }

  // Render error state
  if (error && !isRefreshing) {
    return (
      <View style={styles.container}>
        <View style={styles.errorState}>
          <Text style={styles.errorTitle}>Oops!</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => fetchMemories()}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Render loading state
  if (isLoading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingState}>
          <ActivityIndicator size="large" color="#3B82F6" />
          <Text style={styles.loadingText}>Loading memories...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Your Memories</Text>
        <Text style={styles.headerCount}>
          {memories.length} {memories.length === 1 ? 'memory' : 'memories'}
        </Text>
      </View>

      {/* Memory List */}
      <FlatList
        data={groupedMemories}
        keyExtractor={(item) => item.date}
        renderItem={({ item }) => (
          <View style={styles.dateGroup}>
            <Text style={styles.dateHeader}>{item.date}</Text>
            {item.memories.map((memory) => (
              <MemoryCard
                key={memory.id}
                memory={memory}
                onPress={() => handleMemoryPress(memory.id)}
              />
            ))}
          </View>
        )}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

// Memory Card Component
interface MemoryCardProps {
  memory: Memory;
  onPress: () => void;
}

function MemoryCard({ memory, onPress }: MemoryCardProps) {
  const categoryColor = CATEGORY_COLORS[memory.category.toLowerCase()] || CATEGORY_COLORS.general;
  
  // Truncate preview text to 100 characters
  const previewText = memory.text.length > 100 
    ? memory.text.substring(0, 100) + '...' 
    : memory.text;

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {memory.title}
        </Text>
        <View style={[styles.categoryBadge, { backgroundColor: categoryColor }]}>
          <Text style={styles.categoryText}>{memory.category}</Text>
        </View>
      </View>
      <Text style={styles.cardPreview} numberOfLines={3}>
        {previewText}
      </Text>
      <Text style={styles.cardTime}>
        {format(new Date(memory.created_at), 'h:mm a')}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 4,
  },
  headerCount: {
    fontSize: 14,
    color: '#6B7280',
  },
  listContent: {
    padding: 16,
  },
  dateGroup: {
    marginBottom: 24,
  },
  dateHeader: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '600',
    color: '#111827',
    marginRight: 8,
  },
  categoryBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
  cardPreview: {
    fontSize: 15,
    color: '#6B7280',
    lineHeight: 22,
    marginBottom: 8,
  },
  cardTime: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#EF4444',
    marginBottom: 8,
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: '#6B7280',
  },
});
