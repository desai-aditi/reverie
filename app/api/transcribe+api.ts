export async function POST(request: Request) {
  try {
    // Parse the incoming form data
    const formData = await request.formData();

    // Some runtimes/types don't expose `formData.get()` directly. Be defensive:
    let audioFile: Blob | null = null;

    // If `get` exists, use it
    if (typeof (formData as any).get === 'function') {
      audioFile = (formData as any).get('audio') as Blob | null;
    }

    // Fallback: iterate entries
    if (!audioFile && typeof (formData as any).entries === 'function') {
      for (const entry of (formData as any).entries()) {
        const [key, value] = entry as [string, any];
        if (key === 'audio') {
          audioFile = value as Blob;
          break;
        }
      }
    }

    // Final fallback: direct property access (some frameworks normalize form data)
    if (!audioFile && (formData as any).audio) {
      audioFile = (formData as any).audio as Blob;
    }

    if (!audioFile) {
      return new Response(JSON.stringify({ error: "No audio file provided" }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Get API key from environment
    const apiKey = process.env.EXPO_PUBLIC_GOOGLE_CLOUD_API_KEY;
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Google Cloud API key not configured" }), {
        status: 500,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Convert audio blob to base64 (runtime-safe)
    const arrayBuffer = await audioFile.arrayBuffer();

    const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
      // Node.js Buffer available
      const globalBuffer = (globalThis as any).Buffer;
      if (typeof globalBuffer !== 'undefined' && typeof globalBuffer.from === 'function') {
        return globalBuffer.from(buffer).toString('base64');
      }

      // Browser btoa available — convert in chunks to avoid stack limits
      const bytes = new Uint8Array(buffer);
      const chunkSize = 0x8000; // 32KB chunks
      let binary = '';
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const slice = bytes.subarray(i, i + chunkSize);
        // Use apply with a normal array to avoid issues with large typed arrays
        binary += String.fromCharCode.apply(null, Array.prototype.slice.call(slice));
      }
      if (typeof btoa !== 'undefined') {
        return btoa(binary);
      }

      throw new Error('No base64 encoder available in this runtime');
    };

    const base64Audio = arrayBufferToBase64(arrayBuffer);

    console.log("Transcribing audio, size:", arrayBuffer.byteLength);

    // Call Google Speech-to-Text API
    const googleResponse = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          config: {
            encoding: "LINEAR16",
            sampleRateHertz: 44100,
            languageCode: "en-US",
          },
          audio: {
            content: base64Audio,
          },
        }),
      }
    );

    if (!googleResponse.ok) {
      const errorText = await googleResponse.text();
      console.error("Google API error:", errorText);
      return new Response(JSON.stringify({ error: `Google API error: ${errorText}` }), {
        status: googleResponse.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const data = await googleResponse.json();
    console.log("Google API response:", data);

    // Extract transcript
    if (data.results && data.results.length > 0) {
      const transcript = data.results
        .map((result: any) => result.alternatives[0].transcript)
        .join(" ");

      return new Response(JSON.stringify({ text: transcript }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } else {
      return new Response(JSON.stringify({ error: "No speech detected in audio" }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
  } catch (error) {
    console.error("Transcription error:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Transcription failed",
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}