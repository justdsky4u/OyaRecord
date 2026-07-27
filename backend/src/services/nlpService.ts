import { VoiceIntentResponse, parseVoiceInputLocal } from '@oyarecord/shared';

export async function parseIntent(text: string): Promise<VoiceIntentResponse> {
  const geminiKey = process.env.GEMINI_API_KEY;
  const openAiKey = process.env.OPENAI_API_KEY;

  if (geminiKey) {
    try {
      console.log('🤖 Parsing intent with Gemini API...');
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`;
      const payload = {
        contents: [{
          parts: [{
            text: `Parse this voice transaction message recorded by a retail vendor in Nigeria into JSON. Output only JSON matching the schema.
            Message: "${text}"
            Identify:
            - intent: "sale" (if selling items/receiving money), "inventory" (if updating stock levels), "debt" (if customer owes or borrowed items), "unknown"
            - data.item: name of the product (e.g. rice, bread, soap)
            - data.quantity: number of items
            - data.amount: total currency amount in Naira
            - data.customer_name: if it is a debt, extract customer name (e.g., Musa, Chioma, Emeka)
            - data.action: for inventory, specify if they are "add"ing or "deduct"ing stock.`
          }]
        }],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              intent: { type: 'STRING', enum: ['sale', 'inventory', 'debt', 'unknown'] },
              confidence: { type: 'NUMBER' },
              data: {
                type: 'OBJECT',
                properties: {
                  item: { type: 'STRING' },
                  quantity: { type: 'INTEGER' },
                  amount: { type: 'NUMBER' },
                  customer_name: { type: 'STRING' },
                  action: { type: 'STRING', enum: ['add', 'deduct', 'update'] }
                }
              }
            },
            required: ['intent', 'confidence']
          }
        }
      };

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const result: any = await response.json();
        const jsonText = result.candidates?.[0]?.content?.parts?.[0]?.text;
        if (jsonText) {
          const parsed = JSON.parse(jsonText);
          return {
            intent: parsed.intent || 'unknown',
            confidence: parsed.confidence || 0.9,
            raw_text: text,
            data: parsed.data || {}
          };
        }
      } else {
        console.error('❌ Gemini API response error:', response.statusText);
      }
    } catch (error) {
      console.error('❌ Gemini API parsing failed, falling back to local:', error);
    }
  } else if (openAiKey) {
    try {
      console.log('🤖 Parsing intent with OpenAI GPT-3.5...');
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openAiKey}`
        },
        body: JSON.stringify({
          model: 'gpt-3.5-turbo',
          messages: [
            {
              role: 'system',
              content: 'You are an NLP parser for OyaREcord. You parse retail records from Nigerian Pidgin, Yoruba, Hausa, Igbo, and English into JSON format. Output ONLY JSON.'
            },
            {
              role: 'user',
              content: `Parse: "${text}". Format: {"intent": "sale"|"inventory"|"debt"|"unknown", "confidence": float, "data": {"item": string, "quantity": number, "amount": number, "customer_name": string, "action": "add"|"deduct"}}`
            }
          ],
          response_format: { type: "json_object" }
        })
      });

      if (response.ok) {
        const result: any = await response.json();
        const jsonText = result.choices?.[0]?.message?.content;
        if (jsonText) {
          const parsed = JSON.parse(jsonText);
          return {
            intent: parsed.intent || 'unknown',
            confidence: parsed.confidence || 0.9,
            raw_text: text,
            data: parsed.data || {}
          };
        }
      }
    } catch (error) {
      console.error('❌ OpenAI API parsing failed, falling back to local:', error);
    }
  }

  // Fallback to local rule-based regex parsing
  console.log('⚙️ Using Local Regex NLP engine for parsing.');
  return parseVoiceInputLocal(text);
}
