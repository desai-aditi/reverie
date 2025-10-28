import { google } from '@ai-sdk/google';
import { embed } from 'ai';
import { z } from 'zod';
import { supabase } from '../../config/initSupabase';

const SearchSchema = z.object({
  query: z.string().min(1),
  mode: z.enum(['keyword', 'semantic']).default('semantic'),
  limit: z.number().min(1).max(50).default(10),
  threshold: z.number().min(0).max(1).default(0.5),
  filterCategory: z.string().optional(),
  filterPeople: z.array(z.string()).optional(),
});

export async function POST(req: Request) {
  console.log('🔍 Search request received');
  
  try {
    const body = await req.json();
    console.log('📦 Search params:', body);
    
    const parsed = SearchSchema.parse(body);
    const { query, mode, limit, threshold, filterCategory, filterPeople } = parsed;
    
    if (mode === 'keyword') {
      // Keyword search: client-side filtering logic
      // This endpoint returns all memories and lets client filter
      // OR we can do server-side text matching
      console.log('📝 Performing keyword search...');
      
      let supabaseQuery = supabase
        .from('memories')
        .select('*')
        .or(`text.ilike.%${query}%,title.ilike.%${query}%`)
        .order('created_at', { ascending: false })
        .limit(limit);
      
      // Apply filters
      if (filterCategory) {
        supabaseQuery = supabaseQuery.eq('category', filterCategory);
      }
      
      if (filterPeople && filterPeople.length > 0) {
        supabaseQuery = supabaseQuery.overlaps('people', filterPeople);
      }
      
      const { data: memories, error } = await supabaseQuery;
      
      if (error) {
        console.error('❌ Keyword search error:', error);
        throw error;
      }
      
      console.log(`✅ Found ${memories?.length || 0} keyword matches`);
      
      return new Response(
        JSON.stringify({
          success: true,
          mode: 'keyword',
          results: memories || [],
          count: memories?.length || 0,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    } else {
      // Semantic search: use vector similarity
      console.log('🧠 Performing semantic search...');
      
      // Generate embedding for search query
      console.log('🔢 Generating query embedding...');
      const { embedding: queryEmbedding } = await embed({
        model: google.textEmbeddingModel('text-embedding-004'),
        value: query,
      });
      console.log('🔢 Query embedding generated');
      
      // Call the match_memories function
      const { data: results, error } = await supabase.rpc('match_memories', {
        query_embedding: queryEmbedding,
        match_threshold: threshold,
        match_count: limit,
        filter_people: filterPeople || null,
        filter_category: filterCategory || null,
      });
      
      if (error) {
        console.error('❌ Semantic search error:', error);
        throw error;
      }
      
      console.log(`✅ Found ${results?.length || 0} semantic matches`);
      
      // Format results
      const formattedResults = (results || []).map((r: any) => ({
        id: r.id,
        text: r.text,
        title: r.title,
        category: r.category,
        people: r.people,
        location: r.location,
        date_of_memory: r.date_of_memory,
        emotional_tone: r.emotional_tone,
        tags: r.tags,
        created_at: r.created_at,
        similarity: r.similarity,
      }));
      
      return new Response(
        JSON.stringify({
          success: true,
          mode: 'semantic',
          results: formattedResults,
          count: formattedResults.length,
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
  } catch (error) {
    console.error('❌ Search error:', error);
    
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid search parameters',
          details: error.errors
        }),
        {
          status: 400,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Search failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}