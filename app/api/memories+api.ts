import { google } from '@ai-sdk/google';
import { embed, generateText } from 'ai';
import { z } from 'zod';
import { supabase } from '../../config/initSupabase';

const VALID_CATEGORIES = [
  'general',
  'personal',
  'work',
  'idea',
  'todo',
  'health',
  'finance',
  'learning',
  'travel',
  'food',
  'family',
  'relationships',
  'goals', 'hobby',
] as const;

const SaveMemorySchema = z.object({
  text: z.string().min(1).max(5000),
  category: z.enum(VALID_CATEGORIES).optional(),
  title: z.string().optional(),
  people: z.array(z.string()).optional(),
  location: z.string().nullable().optional(),
  dateOfMemory: z.string().nullable().optional(), // ISO date string
  emotionalTone: z.string().nullable().optional(),
  tags: z.array(z.string()).optional(),
  // NEW: For memory continuations/updates
  parentMemoryId: z.string().uuid().nullable().optional(),
  threadId: z.string().uuid().nullable().optional(),
  isContinuation: z.boolean().optional(), // If true, append to existing memory
});

async function upsertPeople(peopleNames: string[]) {
  // For each person mentioned, create or update their record
  const peopleRecords = [];
  
  for (const name of peopleNames) {
    const { data, error } = await supabase
      .from('people')
      .upsert(
        { name, updated_at: new Date().toISOString() },
        { onConflict: 'name', ignoreDuplicates: false }
      )
      .select()
      .single();
    
    if (!error && data) {
      peopleRecords.push(data);
    }
  }
  
  return peopleRecords;
}

async function createMemoryConnections(memoryId: string, people: string[], category: string) {
  // Find other memories with same people or category
  const { data: relatedMemories } = await supabase
    .from('memories')
    .select('id, people, category')
    .neq('id', memoryId)
    .limit(50);
  
  if (!relatedMemories) return;
  
  const connections = [];
  
  for (const related of relatedMemories) {
    let connectionType = null;
    let strength = 0;
    
    // Check for people overlap
    const peopleOverlap = people.filter(p => related.people?.includes(p));
    if (peopleOverlap.length > 0) {
      connectionType = 'same_people';
      strength = Math.min(peopleOverlap.length / Math.max(people.length, related.people?.length || 1), 1);
    }
    
    // Same category adds strength
    if (related.category === category) {
      if (!connectionType) connectionType = 'same_category';
      strength += 0.2;
    }
    
    if (connectionType && strength > 0.2) {
      connections.push({
        memory_id_1: memoryId,
        memory_id_2: related.id,
        connection_type: connectionType,
        strength: Math.min(strength, 1)
      });
    }
  }
  
  // Insert connections in batch
  if (connections.length > 0) {
    await supabase
      .from('memory_connections')
      .upsert(connections, { onConflict: 'memory_id_1,memory_id_2' });
  }
}

export async function POST(req: Request) {
  console.log('📥 Memory save request received');
  
  try {
    const body = await req.json();
    console.log('📦 Request body:', body);
    
    const parsed = SaveMemorySchema.parse(body);
    const {
      text,
      category,
      title,
      people = [],
      location = null,
      dateOfMemory = null,
      emotionalTone = null,
      tags = []
    } = parsed;
    
    const finalCategory = category || 'general';
    console.log('📂 Category:', finalCategory);
    console.log('👥 People:', people);
    
    // Generate title if not provided
    let memoryTitle = title;
    if (!memoryTitle) {
      console.log('🏷️ Generating title...');
      const titleResult = await generateText({
        model: google('gemini-2.5-flash'),
        prompt: `Create a short, descriptive 3-5 word title for this memory: "${text}". Respond with ONLY the title, no quotes or extra text.`,
      });
      memoryTitle = titleResult.text.trim().replace(/^["']|["']$/g, '');
      console.log('🏷️ Generated title:', memoryTitle);
    }
    
    // Generate embedding
    console.log('🔢 Generating embedding...');
    const { embedding } = await embed({
      model: google.textEmbeddingModel('text-embedding-004'),
      value: text,
    });
    console.log('🔢 Embedding generated, dimension:', embedding.length);
    
    // Upsert people records
    if (people.length > 0) {
      console.log('👥 Creating/updating people records...');
      await upsertPeople(people);
    }
    
    // Save memory to Supabase
    console.log('💾 Saving to Supabase...');
    const { data, error } = await supabase
      .from('memories')
      .insert({
        text,
        title: memoryTitle,
        category: finalCategory,
        embedding,
        people,
        location,
        date_of_memory: dateOfMemory,
        emotional_tone: emotionalTone,
        tags
      })
      .select()
      .single();
    
    if (error) {
      console.error('❌ Supabase error:', error);
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Failed to save memory',
          details: error.message
        }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }
    
    // Create connections to related memories
    console.log('🔗 Creating memory connections...');
    await createMemoryConnections(data.id, people, finalCategory);
    
    console.log('✅ Memory saved successfully:', data.id);
    
    return new Response(
      JSON.stringify({
        success: true,
        memory: {
          id: data.id,
          text: data.text,
          title: data.title,
          category: data.category,
          people: data.people,
          location: data.location,
          dateOfMemory: data.date_of_memory,
          emotionalTone: data.emotional_tone,
          tags: data.tags,
          created_at: data.created_at,
        },
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    console.error('❌ Memory save error:', error);
    
    if (error instanceof z.ZodError) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid input',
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
        error: 'Internal server error',
        details: error instanceof Error ? error.message : 'Unknown error'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

export async function GET() {
  console.log('📥 Memory list request received');
  
  try {
    const { data: memories, error } = await supabase
      .from('memories')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    return new Response(
      JSON.stringify({
        success: true,
        memories: memories || [],
      }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    console.error('❌ Memory list error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: 'Failed to fetch memories'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}