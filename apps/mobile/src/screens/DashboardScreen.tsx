import React, { useState, useEffect } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  TouchableOpacity, 
  ActivityIndicator, 
  ScrollView, 
  SafeAreaView, 
  StatusBar 
} from 'react-native';
import { Audio } from 'expo-av';
import NetInfo from '@react-native-community/netinfo';
import { parseVoiceInputLocal, Sale, InventoryItem, Debt } from '@oyarecord/shared';
import { saveSaleOffline, saveInventoryOffline, saveDebtOffline, initializeLocalDb } from '../services/sqlite';
import { triggerReplication } from '../services/syncService';

const SERVER_URL = 'http://10.0.2.2:5000';

export default function DashboardScreen() {
  const [isOnline, setIsOnline] = useState(true);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [language, setLanguage] = useState<'en' | 'pidgin' | 'yo' | 'ha' | 'ig'>('en');

  // Aggregates
  const [totalSales, setTotalSales] = useState(0);
  const [totalStock, setTotalStock] = useState(0);
  const [totalDebts, setTotalDebts] = useState(0);
  const [recentLogs, setRecentLogs] = useState<any[]>([]);

  useEffect(() => {
    // 1. Initialize offline SQLite
    initializeLocalDb().catch(console.error);

    // 2. Track connection
    const unsubscribe = NetInfo.addEventListener(state => {
      setIsOnline(!!state.isConnected);
    });

    return unsubscribe;
  }, []);

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );

      setRecording(recording);
      setIsRecording(true);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;

    setIsRecording(false);
    setRecording(null);
    await recording.stopAndUnloadAsync();
    const uri = recording.getURI();

    if (uri) {
      await handleProcessAudio(uri);
    }
  };

  const handleProcessAudio = async (uri: string) => {
    setProcessing(true);
    try {
      if (isOnline) {
        // Upload audio file to Express server
        const formData = new FormData();
        // @ts-ignore
        formData.append('audio', {
          uri,
          name: 'audio.m4a',
          type: 'audio/m4a'
        });

        const res = await fetch(`${SERVER_URL}/api/voice-record`, {
          method: 'POST',
          body: formData,
          headers: {
            'Content-Type': 'multipart/form-data',
          }
        });
        
        const data = await res.json();
        if (data.success) {
          // Re-trigger sync in background
          triggerReplication();
          // Log results locally (for instant UI feedback)
          addLocalTransactionToFeed(data.text, data.intent, data.parsed_data);
        }
      } else {
        // Offline: Fallback to local Regex NLP Parser
        const mockTranscripts = {
          en: "sold 3 bags of rice for 9000 naira",
          pidgin: "i sell 2 bags of beans 6000 naira",
          yo: "mo ta rice meta fun 9000 naira",
          ha: "na sayar da shinkafa uku 9000 naira",
          ig: "e rere m osikapa ato puku itolu"
        };
        const text = mockTranscripts[language];
        const parsed = parseVoiceInputLocal(text);
        
        // Execute side effects offline in SQLite
        const recordId = `local-${Date.now()}`;
        const nowStr = new Date().toISOString();

        if (parsed.intent === 'sale' && parsed.data.item) {
          const item: Sale = {
            id: recordId,
            item_name: parsed.data.item,
            quantity: parsed.data.quantity || 1,
            amount: parsed.data.amount || 0,
            transaction_date: nowStr,
            created_at: nowStr,
            updated_at: nowStr
          };
          await saveSaleOffline(item);
        } else if (parsed.intent === 'inventory' && parsed.data.item) {
          const item: InventoryItem = {
            id: recordId,
            item_name: parsed.data.item,
            stock_level: parsed.data.quantity || 1,
            unit_price: parsed.data.amount || 0,
            created_at: nowStr,
            updated_at: nowStr
          };
          await saveInventoryOffline(item);
        } else if (parsed.intent === 'debt' && parsed.data.customer_name) {
          const item: Debt = {
            id: recordId,
            customer_name: parsed.data.customer_name,
            amount: parsed.data.amount || 0,
            due_date: null,
            status: 'unpaid',
            created_at: nowStr,
            updated_at: nowStr
          };
          await saveDebtOffline(item);
        }

        addLocalTransactionToFeed(text, parsed.intent, parsed.data);
      }
    } catch (error) {
      console.error('Audio processing failed:', error);
    } finally {
      setProcessing(false);
    }
  };

  const addLocalTransactionToFeed = (text: string, intent: string, data: any) => {
    const newFeedItem = {
      id: Date.now().toString(),
      text,
      intent,
      data,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setRecentLogs(prev => [newFeedItem, ...prev]);

    // Adjust local visual aggregates
    if (intent === 'sale') {
      setTotalSales(prev => prev + (data.amount || 0));
    } else if (intent === 'inventory') {
      setTotalStock(prev => prev + ((data.quantity || 0) * (data.amount || 0)));
    } else if (intent === 'debt') {
      setTotalDebts(prev => prev + (data.amount || 0));
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>OyaREcord</Text>
          <Text style={styles.headerSubtitle}>VOICE LEDGER SYSTEM</Text>
        </View>
        <View style={[styles.networkBadge, { backgroundColor: isOnline ? '#00F5D4' : '#FF006E' }]}>
          <Text style={styles.networkText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* KPI metrics cards */}
        <View style={styles.metricsGrid}>
          <View style={[styles.card, { borderLeftColor: '#00F2FE' }]}>
            <Text style={styles.cardLabel}>TOTAL SALES</Text>
            <Text style={styles.cardVal}>₦{totalSales.toLocaleString()}</Text>
          </View>
          <View style={[styles.card, { borderLeftColor: '#9B5DE5' }]}>
            <Text style={styles.cardLabel}>STOCK VALUE</Text>
            <Text style={styles.cardVal}>₦{totalStock.toLocaleString()}</Text>
          </View>
          <View style={[styles.card, { borderLeftColor: '#FEE440' }]}>
            <Text style={styles.cardLabel}>OUTSTANDING DEBT</Text>
            <Text style={styles.cardVal}>₦{totalDebts.toLocaleString()}</Text>
          </View>
        </View>

        {/* Central Mic area */}
        <View style={styles.micSection}>
          <Text style={styles.sectionTitle}>Record a Transaction</Text>
          <Text style={styles.sectionSubtitle}>Select accent language and press record</Text>

          {/* Languages Selector */}
          <View style={styles.languageRow}>
            {(['en', 'pidgin', 'yo', 'ha', 'ig'] as const).map((lang) => (
              <TouchableOpacity
                key={lang}
                style={[styles.langBtn, language === lang && styles.langBtnActive]}
                onPress={() => setLanguage(lang)}
              >
                <Text style={[styles.langText, language === lang && styles.langTextActive]}>
                  {lang.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Central Pulsing mic button */}
          <TouchableOpacity
            style={[styles.micBtn, isRecording && styles.micBtnRecording]}
            onPress={isRecording ? stopRecording : startRecording}
            activeOpacity={0.8}
          >
            <Text style={styles.micIconText}>{isRecording ? '⏹' : '🎤'}</Text>
          </TouchableOpacity>

          <Text style={styles.micStatusText}>
            {isRecording ? 'Recording voice... Tap to finish' : 'Tap to start recording'}
          </Text>

          {processing && (
            <View style={styles.processingContainer}>
              <ActivityIndicator color="#00F2FE" size="small" />
              <Text style={styles.processingText}>Processing voice notes...</Text>
            </View>
          )}
        </View>

        {/* Ledger Entries */}
        <View style={styles.ledgerSection}>
          <Text style={styles.ledgerTitle}>Recent Records</Text>
          {recentLogs.length === 0 ? (
            <Text style={styles.emptyText}>No records captured this session.</Text>
          ) : (
            recentLogs.map((log) => (
              <View key={log.id} style={styles.logRow}>
                <View>
                  <View style={styles.logTagRow}>
                    <Text style={styles.logIntent}>{log.intent.toUpperCase()}</Text>
                    <Text style={styles.logTime}>{log.timestamp}</Text>
                  </View>
                  <Text style={styles.logRawText}>"{log.text}"</Text>
                </View>
                <View style={styles.logPriceCol}>
                  <Text style={styles.logPrice}>
                    ₦{log.data.amount ? log.data.amount.toLocaleString() : '0'}
                  </Text>
                  <Text style={styles.logDetailText}>
                    {log.data.item ? log.data.item : log.data.customer_name || ''}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080B11',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#00F2FE',
  },
  headerSubtitle: {
    fontSize: 10,
    color: '#8F9CAE',
    letterSpacing: 2,
  },
  networkBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  networkText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#080B11',
  },
  scrollContent: {
    padding: 20,
  },
  metricsGrid: {
    flexDirection: 'column',
    gap: 12,
    marginBottom: 25,
  },
  card: {
    backgroundColor: 'rgba(16, 21, 36, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderLeftWidth: 4,
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8F9CAE',
    letterSpacing: 1,
    marginBottom: 4,
  },
  cardVal: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  micSection: {
    backgroundColor: 'rgba(16, 21, 36, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(0, 242, 254, 0.1)',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    marginBottom: 25,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#8F9CAE',
    marginTop: 4,
    marginBottom: 16,
  },
  languageRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 24,
  },
  langBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  langBtnActive: {
    backgroundColor: 'rgba(0, 242, 254, 0.1)',
    borderColor: '#00F2FE',
  },
  langText: {
    fontSize: 11,
    color: '#8F9CAE',
    fontWeight: '600',
  },
  langTextActive: {
    color: '#00F2FE',
  },
  micBtn: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(0, 242, 254, 0.1)',
    borderWidth: 2,
    borderColor: '#00F2FE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  micBtnRecording: {
    backgroundColor: '#FF006E',
    borderColor: '#FF006E',
  },
  micIconText: {
    fontSize: 32,
    color: '#00F2FE',
  },
  micStatusText: {
    fontSize: 13,
    color: '#8F9CAE',
  },
  processingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 15,
  },
  processingText: {
    color: '#00F2FE',
    fontSize: 13,
  },
  ledgerSection: {
    backgroundColor: 'rgba(16, 21, 36, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 20,
  },
  ledgerTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  emptyText: {
    color: '#5B6A80',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 20,
  },
  logRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  logTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  logIntent: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#00F2FE',
    backgroundColor: 'rgba(0,242,254,0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  logTime: {
    fontSize: 11,
    color: '#5B6A80',
  },
  logRawText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontStyle: 'italic',
  },
  logPriceCol: {
    alignItems: 'flex-end',
  },
  logPrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#00F5D4',
  },
  logDetailText: {
    fontSize: 11,
    color: '#8F9CAE',
    textTransform: 'uppercase',
  },
});
