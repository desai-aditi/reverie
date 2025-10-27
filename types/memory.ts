export const CATEGORIES = [
  'general',
  'personal',
  'work',
  'idea',
  'todo',
  'health',
  'finance',
  'learning',
  'travel',
  'food'
] as const;

export type Category = typeof CATEGORIES[number];

export interface Memory {
  id: string;
  text: string;
  title: string;
  category: Category;
  created_at: string;
  user_id?: string;
}

export interface SaveMemoryInput {
  text: string;
  category?: Category;
  title?: string;
  userOverrideCategory?: boolean;  // If true, use provided category; if false, let AI decide
}

export interface MemoryData {
  memoryText: string;
  category: Category;
}

// Category metadata for UI
export const CATEGORY_INFO: Record<Category, { label: string; color: string; icon: string }> = {
  general: { label: 'General', color: '#6B7280', icon: '📝' },
  personal: { label: 'Personal', color: '#EC4899', icon: '💭' },
  work: { label: 'Work', color: '#3B82F6', icon: '💼' },
  idea: { label: 'Idea', color: '#F59E0B', icon: '💡' },
  todo: { label: 'To Do', color: '#10B981', icon: '✅' },
  health: { label: 'Health', color: '#EF4444', icon: '❤️' },
  finance: { label: 'Finance', color: '#059669', icon: '💰' },
  learning: { label: 'Learning', color: '#8B5CF6', icon: '📚' },
  travel: { label: 'Travel', color: '#06B6D4', icon: '✈️' },
  food: { label: 'Food', color: '#F97316', icon: '🍽️' },
};