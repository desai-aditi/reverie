import ChatBubble from '../atoms/ChatBubble';
import { View } from 'react-native';

export default function ChatMessages({ messages, stripMemoryData }: any) {
  return (
    <View>
      {messages.map((m: any) => {
        const text = m.parts.filter((p: any) => p.type === 'text').map((p: any) => p.text).join('');
        const display = m.role === 'assistant' ? stripMemoryData(text) : text;
        return <ChatBubble key={m.id} role={m.role} text={display} />;
      })}
    </View>
  );
}