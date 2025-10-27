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
  type: 'has_person' | 'same_category' | 'connected' | 'related';
  strength: number;
}

export async function GET(req: Request) {
  console.log('📊 Graph data request received');
  
  try {
    const url = new URL(req.url);
    const groupBy = url.searchParams.get('groupBy') || 'people'; // 'people', 'category', 'mixed'
    const limit = parseInt(url.searchParams.get('limit') || '200');
    
    // Fetch memories with all metadata
    const { data: memories, error: memoriesError } = await supabase
      .from('memories')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);
    
    if (memoriesError) throw memoriesError;
    if (!memories) throw new Error('No memories found');
    
    // Generate connections dynamically using similarity and shared people
    const connections: Array<{
      memory_id_1: string;
      memory_id_2: string;
      connection_type: string;
      strength: number;
    }> = [];
    
    // For each memory, find related memories using our smart function
    for (const memory of memories.slice(0, 50)) { // Limit for performance
      const { data: related } = await supabase
        .rpc('find_related_memories', {
          memory_id_param: memory.id,
          similarity_threshold: 0.6,
          max_results: 5
        });
      
      if (related) {
        for (const rel of related) {
          connections.push({
            memory_id_1: memory.id,
            memory_id_2: rel.related_memory_id,
            connection_type: rel.connection_type,
            strength: rel.strength
          });
        }
      }
    }
    
    const nodes: GraphNode[] = [];
    const edges: GraphEdge[] = [];
    const peopleMap = new Map<string, number>(); // Track person frequency
    
    // Create memory nodes
    for (const memory of memories) {
      nodes.push({
        id: memory.id,
        type: 'memory',
        label: memory.title || memory.text.substring(0, 50),
        category: memory.category,
        people: memory.people || [],
        size: 10,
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
      if (memory.people) {
        for (const person of memory.people) {
          peopleMap.set(person, (peopleMap.get(person) || 0) + 1);
        }
      }
    }
    
    // Create person nodes (if groupBy includes people)
    if (groupBy === 'people' || groupBy === 'mixed') {
      for (const [person, count] of peopleMap.entries()) {
        nodes.push({
          id: `person-${person}`,
          type: 'person',
          label: person,
          size: 10 + count * 2, // Larger nodes for people with more memories
          color: '#4F46E5', // Indigo for people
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
    
    // Create category nodes (if groupBy includes category)
    if (groupBy === 'category' || groupBy === 'mixed') {
      const categoryMap = new Map<string, number>();
      for (const memory of memories) {
        if (memory.category) {
          categoryMap.set(memory.category, (categoryMap.get(memory.category) || 0) + 1);
        }
      }
      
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
    
    // Add memory-to-memory connections
    if (connections) {
      for (const conn of connections) {
        edges.push({
          source: conn.memory_id_1,
          target: conn.memory_id_2,
          type: 'connected',
          strength: conn.strength
        });
      }
    }
    
    console.log(`✅ Graph generated: ${nodes.length} nodes, ${edges.length} edges`);
    
    return new Response(
      JSON.stringify({
        success: true,
        graph: {
          nodes,
          edges,
          metadata: {
            totalMemories: memories.length,
            totalPeople: peopleMap.size,
            groupBy
          }
        }
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    console.error('❌ Graph data error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to generate graph data',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}