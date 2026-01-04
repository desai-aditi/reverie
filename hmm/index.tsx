import { View, ScrollView } from 'react-native';
import { useState, useRef } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { fetch as expoFetch } from 'expo/fetch';
import { generateAPIUrl } from '@/utils';

import ChatMessages from './organisms/ChatMessages';
import PrimaryInput from './atoms/Input';
import SaveMemoryPopup from './molecules/SaveMemoryPopup';
import { useChatMemory } from './hooks/useChatMemory';

export default function ChatScreen() {
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  const { messages, sendMessage } = useChat({
    transport: new DefaultChatTransport({
      fetch: expoFetch as any,
      api: generateAPIUrl('/api/chat'),
    }),
  });

  const { pendingMemory, stripMemoryData } = useChatMemory(messages);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={scrollRef} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}>
        <ChatMessages messages={messages} stripMemoryData={stripMemoryData} />
      </ScrollView>

      <SaveMemoryPopup
        memory={pendingMemory}
        onSave={() => {}}
        onDismiss={() => {}}
      />

      <PrimaryInput
        input={input}
        setInput={setInput}
        onSend={() => { sendMessage({ text: input }); setInput(''); }}
        onMic={() => {}}
      />
    </View>
  );
}