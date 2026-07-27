import React, { useState, useRef } from 'react';
import { Mic, Square, Sparkles, AlertCircle, CheckCircle, Languages, Loader2 } from 'lucide-react';
import { VoiceIntentResponse } from '@oyarecord/shared';

interface VoiceRecorderProps {
  onSuccess: (data: any) => void;
  backendUrl: string;
}

export const VoiceRecorder: React.FC<VoiceRecorderProps> = ({ onSuccess, backendUrl }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [language, setLanguage] = useState<'en' | 'pidgin' | 'yo' | 'ha' | 'ig'>('en');
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<VoiceIntentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      setError(null);
      setResult(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/m4a' });
        await handleUpload(audioBlob);
        
        // Stop all audio tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err: any) {
      console.error('Failed to access microphone', err);
      setError('Could not access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleUpload = async (blob: Blob) => {
    setProcessing(true);
    try {
      const formData = new FormData();
      formData.append('audio', blob, 'recording.m4a');
      formData.append('language', language);

      const response = await fetch(`${backendUrl}/api/voice-record`, {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error('Transcription failed on the server');
      }

      const data = await response.json();
      if (data.success) {
        setResult({
          intent: data.intent,
          confidence: data.confidence,
          raw_text: data.text,
          data: data.parsed_data
        });
        onSuccess(data);
      } else {
        throw new Error(data.message || 'Unknown processing error');
      }
    } catch (err: any) {
      console.error('Sync pipeline failed:', err);
      setError(err.message || 'Failed to analyze recording. Please try typing instead.');
    } finally {
      setProcessing(false);
    }
  };

  const samplePrompts = {
    en: 'e.g., "Sold 3 bags of rice for 9000 naira"',
    pidgin: 'e.g., "I sell 2 tin beans 3000 naira today"',
    yo: 'e.g., "Mo ta gari mẹta fun ẹgbẹrun meje"',
    ha: 'e.g., "Na sayar da shinkafa uku dubu tara"',
    ig: 'e.g., "E rere m osikapa ato puku itolu"'
  };

  return (
    <div className="glass-panel" style={{ padding: '30px', border: '1px solid rgba(0, 242, 254, 0.1)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '18px' }}>
          <Sparkles size={18} style={{ color: 'var(--accent-blue)' }} />
          Voice-First Recording
        </h3>
        
        {/* Language Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.03)', padding: '6px 12px', borderRadius: '12px', border: '1px solid var(--card-border)' }}>
          <Languages size={14} style={{ color: 'var(--text-secondary)' }} />
          <select 
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            style={{ background: 'none', border: 'none', color: 'var(--text-primary)', outline: 'none', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
          >
            <option value="en" style={{ background: 'var(--bg-secondary)' }}>English</option>
            <option value="pidgin" style={{ background: 'var(--bg-secondary)' }}>Pidgin</option>
            <option value="yo" style={{ background: 'var(--bg-secondary)' }}>Yoruba</option>
            <option value="ha" style={{ background: 'var(--bg-secondary)' }}>Hausa</option>
            <option value="ig" style={{ background: 'var(--bg-secondary)' }}>Igbo</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px 0' }}>
        {/* Large Central Mic Button */}
        <button
          onClick={isRecording ? stopRecording : startRecording}
          disabled={processing}
          className={isRecording ? 'mic-active' : ''}
          style={{
            width: '100px',
            height: '100px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(0,242,254,0.1) 0%, rgba(155,93,229,0.1) 100%)',
            border: '2px solid var(--accent-blue)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            color: 'var(--accent-blue)',
            outline: 'none',
            marginBottom: '16px'
          }}
        >
          {isRecording ? <Square size={36} fill="var(--accent-blue)" /> : <Mic size={36} />}
        </button>

        <p style={{ fontSize: '14px', color: isRecording ? 'var(--accent-pink)' : 'var(--text-secondary)', fontWeight: 500, marginBottom: '8px' }}>
          {isRecording ? 'Listening... Tap to Save' : 'Tap Microphone to Record'}
        </p>

        {isRecording ? (
          /* Animated Audio Waveform */
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', height: '24px', margin: '8px 0' }}>
            <div className="wave-bar" />
            <div className="wave-bar" />
            <div className="wave-bar" />
            <div className="wave-bar" />
            <div className="wave-bar" />
          </div>
        ) : (
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            {samplePrompts[language]}
          </p>
        )}
      </div>

      {/* States Indicator */}
      {processing && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', padding: '12px', background: 'rgba(0,242,254,0.05)', borderRadius: '12px', color: 'var(--accent-blue)', fontSize: '14px', marginTop: '16px' }}>
          <Loader2 size={16} className="animate-spin" style={{ animation: 'spin 1s linear infinite' }} />
          Transcribing and parsing audio...
        </div>
      )}

      {error && (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', padding: '12px', background: 'rgba(255,0,110,0.05)', borderRadius: '12px', border: '1px solid rgba(255,0,110,0.1)', color: 'var(--danger)', fontSize: '13px', marginTop: '16px' }}>
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <span>{error}</span>
        </div>
      )}

      {/* Parse Preview Result */}
      {result && (
        <div style={{ marginTop: '20px', padding: '16px', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)', fontWeight: 600 }}>PARSED INTENT</span>
            <span style={{ 
              fontSize: '11px', 
              fontWeight: 700, 
              color: result.intent === 'sale' ? 'var(--success)' : result.intent === 'inventory' ? 'var(--info)' : result.intent === 'debt' ? 'var(--warning)' : 'var(--text-muted)',
              background: 'rgba(255,255,255,0.03)',
              padding: '2px 8px',
              borderRadius: '20px',
              textTransform: 'uppercase'
            }}>
              {result.intent}
            </span>
          </div>

          <p style={{ fontSize: '14px', fontStyle: 'italic', color: 'var(--text-primary)', marginBottom: '12px', borderLeft: '3px solid var(--accent-blue)', paddingLeft: '10px' }}>
            "{result.raw_text}"
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
            {result.data.item && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Product:</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{result.data.item.toUpperCase()}</span>
              </div>
            )}
            {result.data.quantity && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Quantity:</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{result.data.quantity}</span>
              </div>
            )}
            {result.data.amount && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Amount / Price:</span>
                <span style={{ color: 'var(--success)', fontWeight: 700 }}>₦{result.data.amount.toLocaleString()}</span>
              </div>
            )}
            {result.data.customer_name && (
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Debtor:</span>
                <span style={{ color: 'var(--warning)', fontWeight: 600 }}>{result.data.customer_name}</span>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--success)', fontSize: '12px', fontWeight: 600, marginTop: '14px', borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '10px' }}>
            <CheckCircle size={14} />
            Successfully recorded in system
          </div>
        </div>
      )}
    </div>
  );
};
