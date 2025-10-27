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
  'food'
] as const;

const SaveMemorySchema = z.object({
  text: z.string().min(1).max(5000),
  category: z.enum(VALID_CATEGORIES).optional(),
  title: z.string().optional(),
});

export async function POST(req: Request) {
  console.log('📥 Memory save request received');
  
  try {
    // Parse request body
    const body = await req.json();
    console.log('📦 Request body:', body);
    
    const { text, category, title } = SaveMemorySchema.parse(body);

    // Determine final category (use provided or default to general)
    const finalCategory = category || 'general';
    console.log('📂 Category:', finalCategory);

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

    // Generate embedding using Gemini
    console.log('🔢 Generating embedding...');
    const { embedding } = await embed({
      model: google.textEmbeddingModel('text-embedding-004'),
      value: text,
    });
    console.log('🔢 Embedding generated, dimension:', embedding.length);

    // Save to Supabase
    console.log('💾 Saving to Supabase...');
    const { data, error } = await supabase
      .from('memories')
      .insert({
        text,
        title: memoryTitle,
        category: finalCategory,
        embedding,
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
          headers: {
            'Content-Type': 'application/json',
          }
        }
      );
    }

    console.log('✅ Memory saved successfully:', data.id);
    
    return new Response(
      JSON.stringify({
        success: true,
        memory: {
          id: data.id,
          text: data.text,
          title: data.title,
          category: data.category,
          created_at: data.created_at,
        },
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
        }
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
          headers: {
            'Content-Type': 'application/json',
          }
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
        headers: {
          'Content-Type': 'application/json',
        }
      }
    );
  }
}

export async function GET() {
  console.log('📥 Memory list request received');

  try {
    const { data: memories, error } = await supabase.from('memories').select('*');

    return new Response(
      JSON.stringify({
        success: true,
        memories: memories || [],
      }),
    )
  } catch (error) {
    console.error('❌ Memory list error:', error);
  }
}