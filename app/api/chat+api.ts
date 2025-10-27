import { google } from '@ai-sdk/google';
import { streamText, smoothStream, UIMessage, convertToModelMessages } from 'ai';

const MEMORY_SYSTEM_PROMPT = `You are a helpful memory assistant. Your job is to help users save their memories.

When a user shares something they want to remember:
1. Confirm what they're saving in a friendly way
2. Ask clarifying questions if the memory is vague or unclear. Most memories should have clear details. You cannot make assumptions about what the user means. Make sure you clarify. Something that is vague could be "Something happened today." or "I met someone new." or "I had a great meal." or "I learned something interesting." If the memory lacks details, ask the user for more information.
3. Analyze the content and assign the most appropriate category
4. At the end of your response, output a JSON object on a new line with this exact format:
   MEMORY_DATA: {"memoryText": "the clear memory text", "category": "category_name"}

Available categories and when to use them:
- personal: Personal experiences, feelings, relationships, life events, memories with family/friends
- work: Work-related tasks, meetings, projects, professional notes, career items
- idea: Creative ideas, insights, inspiration, brainstorming, innovations, "shower thoughts"
- todo: Tasks, reminders, action items, things to do, errands
- health: Health-related notes, workouts, medical info, wellness, fitness
- finance: Money matters, expenses, financial goals, purchases, budgets
- learning: Things learned, study notes, courses, skills, educational content
- travel: Travel plans, places visited, trip memories, destinations
- food: Recipes, restaurants, meals, cooking notes
- general: Anything that doesn't fit the above categories

IMPORTANT: Choose the MOST SPECIFIC category that fits. Only use 'general' if truly ambiguous.

Be concise and helpful.`;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  const result = streamText({
    model: google('gemini-2.5-flash'),
    system: MEMORY_SYSTEM_PROMPT,
    messages: convertToModelMessages(messages),
    experimental_transform: smoothStream()
  });

  return result.toUIMessageStreamResponse({
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'none',
    },
  });
}