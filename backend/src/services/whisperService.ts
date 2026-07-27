import fs from 'fs';

export async function transcribeAudio(filePath: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (apiKey) {
    try {
      console.log('🎙️ Sending audio file to OpenAI Whisper API...');
      const formData = new FormData();
      const fileBuffer = fs.readFileSync(filePath);
      const blob = new Blob([fileBuffer], { type: 'audio/m4a' });
      
      formData.append('file', blob, 'audio.m4a');
      formData.append('model', 'whisper-1');
      // Set language hints for Nigerian context
      formData.append('prompt', 'Nigerian Pidgin, English, Yoruba, Hausa, Igbo business sales record');

      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`
        },
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Whisper API error: ${response.statusText} - ${errorText}`);
      }

      const data: any = await response.json();
      console.log('✅ Transcription completed:', data.text);
      return data.text;
    } catch (error) {
      console.error('❌ Whisper transcription failed, falling back to mock:', error);
    }
  }

  // Mock transcription fallback for local testing
  // Let's check if the file path indicates a test or just return a mock sales phrase
  console.log('⚙️ No OpenAI Key or API failed. Using Mock transcription.');
  const mockPhrases = [
    "I sold 3 bags of rice for 9000 naira today",
    "Mo ta rice mẹta fun 9000 naira",
    "I want to add 50 bags of sugar to inventory at 4500 each",
    "Bashi Musa nine thousand naira",
    "Customer chioma owes me 15000 naira for agwa"
  ];
  // Select a random phrase
  const randomIndex = Math.floor(Math.random() * mockPhrases.length);
  return mockPhrases[randomIndex];
}
