import { supabase } from "@/config/initSupabase";

export async function GET(request: Request){
    const url = new URL(request.url);
    const id = url.searchParams.get('id');

    try {
        const {data: memory, error} = await supabase.from('memories').select('*').eq('id', id).single();
        
        return new Response(
            JSON.stringify({
                success: true,
                memory: {
                id: memory.id,
                text: memory.text,
                title: memory.title,
                category: memory.category,
                created_at: memory.created_at,
                },
            })
        );
    } catch (error) {
        
    } 

}