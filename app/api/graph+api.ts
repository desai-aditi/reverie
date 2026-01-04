// app/api/graph+api.ts
import { supabase } from '../../config/initSupabase';

interface GraphNode {
  id: string;
  type: 'memory' | 'person' | 'category';
  label: string;
  category?: string;
  people?: string[];
  size?: number;
  color?: string;
  metadata?: any;
}

interface GraphEdge {
  source: string;
  target: string;
  type: 'has_person' | 'same_category' | 'connected';
  strength: number;
}

// Expo Router API route handler
export async function GET(request: Request) {
  console.log('📊 Graph data request received');
  console.log('Request URL:', request.url);
  
  try {
    const url = new URL(request.url);
    const groupBy = url.searchParams.get('groupBy') || 'people';
    const limit = parseInt(url.searchParams.get('limit') || '200');
    
    console.log(`Fetching graph data: groupBy=${groupBy}, limit=${limit}`);
    
    // Fetch memories
    const { data: memories, error: memoriesError } = await supabase
      .from('memories')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (memoriesError) {
      console.error('❌ Supabase error:', memoriesError);
      return Response.json(
        {
          success: false,
          error: 'Database query failed',
          details: memoriesError.message
        },
        { status: 500 }
      );
    }
    
    if (!memories || memories.length === 0) {
      console.log('⚠️ No memories found');
      return Response.json({
        success: true,
        graph: {
          nodes: [],
          edges: [],
          metadata: { totalMemories: 0, totalPeople: 0, groupBy }
        }
      });
    }
    
    console.log(`Found ${memories.length} memories`);
    
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const peopleMap = new Map<string, number>();
    const categoryMap = new Map<string, number>();
    
    // Create memory nodes
    for (const memory of memories) {
      nodes.push({
        id: memory.id,
        type: 'memory',
        label: memory.title || memory.text.substring(0, 50),
        category: memory.category,
        people: memory.people || [],
        size: 5,
        color: '#8B7355',
        metadata: {
          text: memory.text,
          location: memory.location,
          date: memory.date_of_memory,
          emotionalTone: memory.emotional_tone,
          tags: memory.tags,
          createdAt: memory.created_at
        }
      });
      
      // Track people frequency
      if (memory.people && Array.isArray(memory.people)) {
        for (const person of memory.people) {
          peopleMap.set(person, (peopleMap.get(person) || 0) + 1);
        }
      }
      
      // Track category frequency
      if (memory.category) {
        categoryMap.set(memory.category, (categoryMap.get(memory.category) || 0) + 1);
      }
    }
    
    // Create person nodes
    if (groupBy === 'people' || groupBy === 'mixed') {
      for (const [person, count] of peopleMap.entries()) {
        nodes.push({
          id: `person-${person}`,
          type: 'person',
          label: person,
          size: 10 + count * 2,
          color: '#4F46E5',
          metadata: { memoryCount: count }
        });
        
        // Create edges from person to their memories
        for (const memory of memories) {
          if (memory.people?.includes(person)) {
            edges.push({
              source: `person-${person}`,
              target: memory.id,
              type: 'has_person',
              strength: 0.8
            });
          }
        }
      }
    }
    
    // Create category nodes
    if (groupBy === 'category' || groupBy === 'mixed') {
      const categoryColors: { [key: string]: string } = {
        personal: '#EC4899',
        work: '#3B82F6',
        idea: '#F59E0B',
        todo: '#10B981',
        health: '#EF4444',
        finance: '#8B5CF6',
        learning: '#06B6D4',
        travel: '#14B8A6',
        food: '#F97316',
        general: '#6B7280'
      };
      
      for (const [category, count] of categoryMap.entries()) {
        nodes.push({
          id: `category-${category}`,
          type: 'category',
          label: category.toUpperCase(),
          size: 15 + count * 2,
          color: categoryColors[category] || '#6B7280',
          metadata: { memoryCount: count }
        });
        
        // Create edges from category to memories
        for (const memory of memories) {
          if (memory.category === category) {
            edges.push({
              source: `category-${category}`,
              target: memory.id,
              type: 'same_category',
              strength: 0.6
            });
          }
        }
      }
    }
    
    // Memory-to-memory connections based on shared people
    for (let i = 0; i < memories.length; i++) {
      for (let j = i + 1; j < memories.length; j++) {
        const mem1 = memories[i];
        const mem2 = memories[j];
        
        if (mem1.people && mem2.people && Array.isArray(mem1.people) && Array.isArray(mem2.people)) {
          const sharedPeople = mem1.people.filter((p: string) => mem2.people.includes(p));
          if (sharedPeople.length > 0) {
            edges.push({
              source: mem1.id,
              target: mem2.id,
              type: 'connected',
              strength: 0.4 + (sharedPeople.length * 0.1)
            });
          }
        }
      }
    }
    
    console.log(`✅ Graph generated: ${nodes.length} nodes, ${edges.length} edges`);
    
    return Response.json({
      success: true,
      graph: {
        nodes,
        edges,
        metadata: {
          totalMemories: memories.length,
          totalPeople: peopleMap.size,
          totalCategories: categoryMap.size,
          groupBy
        }
      }
    });
    
  } catch (error) {
    console.error('❌ Graph data error:', error);
    return Response.json(
      {
        success: false,
        error: 'Failed to generate graph data',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}