import { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Card, Text, Divider, SegmentedButtons, List, Button, TextInput, ProgressBar, useTheme } from 'react-native-paper';
import { AI_MODELS, useSettings, type AIModel } from '@/store/useSettings';
import { ensureGemmaModel, isGemmaModelReady } from '@/lib/ai/gemma-local';

interface AIConfigurationProps {
  selectedModel: AIModel;
  setSelectedModel: (model: AIModel) => void;
  hasApiKey: () => boolean;
  hasGeminiApiKey: () => boolean;
  hasOllamaApiKey: () => boolean;
  hasActiveApiKey: () => boolean;
  setApiKeyDialogVisible: (visible: boolean) => void;
  setGeminiApiKeyDialogVisible: (visible: boolean) => void;
  setOllamaApiKeyDialogVisible: (visible: boolean) => void;
  handleClearApiKey: () => void;
  handleClearGeminiApiKey: () => void;
  handleClearOllamaApiKey: () => void;
}

export default function AIConfiguration({
  selectedModel,
  setSelectedModel,
  hasApiKey,
  hasGeminiApiKey,
  hasOllamaApiKey,
  hasActiveApiKey,
  setApiKeyDialogVisible,
  setGeminiApiKeyDialogVisible,
  setOllamaApiKeyDialogVisible,
  handleClearApiKey,
  handleClearGeminiApiKey,
  handleClearOllamaApiKey,
}: AIConfigurationProps) {
  const theme = useTheme();
  const {
    ollamaBaseUrl,
    ollamaModel,
    setOllamaBaseUrl,
    setOllamaModel,
  } = useSettings();

  // Local edit state for the Ollama text fields — committed to the store on blur
  // so each keystroke doesn't trigger an AsyncStorage write (which would lag the input).
  const [baseUrlDraft, setBaseUrlDraft] = useState(ollamaBaseUrl);
  const [modelDraft, setModelDraft] = useState(ollamaModel);

  // On-device (Gemma) model state
  const [gemmaReady, setGemmaReady] = useState<boolean | null>(null);
  const [gemmaBusy, setGemmaBusy] = useState(false);
  const [gemmaProgress, setGemmaProgress] = useState(0);
  const [gemmaError, setGemmaError] = useState<string | null>(null);

  useEffect(() => {
    isGemmaModelReady()
      .then(setGemmaReady)
      .catch(() => setGemmaReady(false));
  }, []);

  const handleDownloadGemma = async () => {
    setGemmaBusy(true);
    setGemmaError(null);
    setGemmaProgress(0);
    try {
      await ensureGemmaModel(setGemmaProgress);
      setGemmaReady(true);
    } catch (e) {
      setGemmaError(e instanceof Error ? e.message : String(e));
    } finally {
      setGemmaBusy(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Card.Content>
        <Text variant="titleLarge" style={styles.sectionTitle}>
          AI Configuration
        </Text>
        <Divider style={styles.divider} />

        <Text variant="bodySmall" style={styles.description}>
          Choose your AI model and configure API keys for AI-powered story extraction.
        </Text>

        <Text variant="labelMedium" style={styles.modelLabel}>
          Selected AI Model
        </Text>
        <SegmentedButtons
          value={selectedModel}
          onValueChange={(value) => setSelectedModel(value as AIModel)}
          buttons={[
            {
              value: 'anthropic',
              label: 'Claude',
              icon: hasApiKey() ? 'check' : 'close',
            },
            {
              value: 'gemini',
              label: 'Gemini',
              icon: hasGeminiApiKey() ? 'check' : 'close',
            },
            {
              value: 'ollama',
              label: 'Ollama',
              icon: hasOllamaApiKey() ? 'check' : 'close',
            },
            {
              value: 'gemma-local',
              label: 'Device',
              icon: gemmaReady ? 'check' : 'cellphone',
            },
          ]}
          style={styles.segmentedButtons}
        />

        <Text variant="bodySmall" style={styles.modelDescription}>
          {AI_MODELS[selectedModel].name}: {AI_MODELS[selectedModel].description}
        </Text>

        <Divider style={styles.divider} />

        {/* Anthropic API Key */}
        <List.Item
          title="Anthropic (Claude) API Key"
          description={hasApiKey() ? 'Key is set (stored securely)' : 'Not configured'}
          left={(props) => (
            <List.Icon
              {...props}
              icon={hasApiKey() ? 'check-circle' : 'alert-circle'}
              color={hasApiKey() ? theme.colors.primary : theme.colors.error}
            />
          )}
        />

        {hasApiKey() ? (
          <View style={styles.apiKeyButtons}>
            <Button
              mode="outlined"
              onPress={() => setApiKeyDialogVisible(true)}
              icon="key-change"
              style={styles.button}
            >
              Change Key
            </Button>
            <Button
              mode="outlined"
              onPress={handleClearApiKey}
              icon="delete"
              textColor={theme.colors.error}
              style={styles.button}
            >
              Clear Claude Key
            </Button>
          </View>
        ) : (
          <Button
            mode="contained"
            onPress={() => setApiKeyDialogVisible(true)}
            icon="key-plus"
            style={styles.button}
          >
            Set Claude API Key
          </Button>
        )}

        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Get your key from: https://console.anthropic.com
        </Text>

        <Divider style={styles.divider} />

        {/* Gemini API Key */}
        <List.Item
          title="Google Gemini API Key"
          description={hasGeminiApiKey() ? 'Key is set (stored securely)' : 'Not configured'}
          left={(props) => (
            <List.Icon
              {...props}
              icon={hasGeminiApiKey() ? 'check-circle' : 'alert-circle'}
              color={hasGeminiApiKey() ? theme.colors.primary : theme.colors.error}
            />
          )}
        />

        {hasGeminiApiKey() ? (
          <View style={styles.apiKeyButtons}>
            <Button
              mode="outlined"
              onPress={() => setGeminiApiKeyDialogVisible(true)}
              icon="key-change"
              style={styles.button}
            >
              Change Key
            </Button>
            <Button
              mode="outlined"
              onPress={handleClearGeminiApiKey}
              icon="delete"
              textColor={theme.colors.error}
              style={styles.button}
            >
              Clear Gemini Key
            </Button>
          </View>
        ) : (
          <Button
            mode="contained"
            onPress={() => setGeminiApiKeyDialogVisible(true)}
            icon="key-plus"
            style={styles.button}
          >
            Set Gemini API Key
          </Button>
        )}

        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Get your key from: https://aistudio.google.com/apikey
        </Text>

        <Divider style={styles.divider} />

        {/* Ollama (Local) */}
        <List.Item
          title="Ollama API Key (placeholder)"
          description={hasOllamaApiKey() ? 'Key is set (any value works)' : 'Not configured'}
          left={(props) => (
            <List.Icon
              {...props}
              icon={hasOllamaApiKey() ? 'check-circle' : 'alert-circle'}
              color={hasOllamaApiKey() ? theme.colors.primary : theme.colors.error}
            />
          )}
        />

        {hasOllamaApiKey() ? (
          <View style={styles.apiKeyButtons}>
            <Button
              mode="outlined"
              onPress={() => setOllamaApiKeyDialogVisible(true)}
              icon="key-change"
              style={styles.button}
            >
              Change Key
            </Button>
            <Button
              mode="outlined"
              onPress={handleClearOllamaApiKey}
              icon="delete"
              textColor={theme.colors.error}
              style={styles.button}
            >
              Clear Ollama Key
            </Button>
          </View>
        ) : (
          <Button
            mode="contained"
            onPress={() => setOllamaApiKeyDialogVisible(true)}
            icon="key-plus"
            style={styles.button}
          >
            Set Ollama API Key
          </Button>
        )}

        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Local & free. Key is a placeholder — enter any value (e.g. "ollama"). Set the base URL below to reach your Ollama server.
        </Text>

        <Text variant="labelMedium" style={styles.modelLabel}>
          Ollama Base URL
        </Text>
        <TextInput
          mode="outlined"
          value={baseUrlDraft}
          onChangeText={setBaseUrlDraft}
          onBlur={() => setOllamaBaseUrl(baseUrlDraft)}
          placeholder="http://localhost:11434"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.ollamaInput}
        />
        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Android emulator: http://10.0.2.2:11434 · Physical device: your computer's LAN IP (e.g. http://192.168.1.10:11434)
        </Text>

        <Text variant="labelMedium" style={styles.modelLabel}>
          Ollama Model
        </Text>
        <TextInput
          mode="outlined"
          value={modelDraft}
          onChangeText={setModelDraft}
          onBlur={() => setOllamaModel(modelDraft)}
          placeholder="llama3.2:3b"
          autoCapitalize="none"
          autoCorrect={false}
          style={styles.ollamaInput}
        />
        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Any model you've pulled (`ollama pull llama3.2:3b`). Larger models extract better.
        </Text>

        <Divider style={styles.divider} />

        {/* On-device (Gemma) */}
        <List.Item
          title="On-device model (Gemma)"
          description={
            gemmaReady === null
              ? 'Checking…'
              : gemmaReady
                ? 'Downloaded — extraction runs fully offline'
                : 'Not downloaded'
          }
          left={(props) => (
            <List.Icon
              {...props}
              icon={gemmaReady ? 'check-circle' : 'cellphone-arrow-down'}
              color={gemmaReady ? theme.colors.primary : theme.colors.onSurfaceVariant}
            />
          )}
        />

        {!gemmaReady && (
          <Button
            mode="contained"
            onPress={handleDownloadGemma}
            loading={gemmaBusy}
            disabled={gemmaBusy}
            icon="download"
            style={styles.button}
          >
            {gemmaBusy
              ? `Downloading… ${Math.round(gemmaProgress * 100)}%`
              : 'Download on-device model'}
          </Button>
        )}

        {gemmaBusy && <ProgressBar progress={gemmaProgress} style={styles.ollamaInput} />}

        {gemmaError && (
          <Text variant="labelSmall" style={[styles.apiKeyHelp, { color: theme.colors.error }]}>
            {gemmaError}
          </Text>
        )}

        <Text variant="labelSmall" style={styles.apiKeyHelp}>
          Private & free — no API key, no network at extraction time. Needs a one-time
          ~1–4 GB download and a recent phone (Android arm64). First run may be slow.
        </Text>

        {!hasActiveApiKey() && (
          <Text variant="bodySmall" style={[styles.warningText, { color: theme.colors.error }]}>
            ⚠️ You need to configure an API key for the selected model to use AI extraction.
          </Text>
        )}
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
    marginHorizontal: 16,
  },
  sectionTitle: {
    marginBottom: 8,
  },
  divider: {
    marginBottom: 16,
    marginTop: 16,
  },
  description: {
    marginBottom: 16,
    opacity: 0.7,
  },
  modelLabel: {
    marginBottom: 8,
  },
  segmentedButtons: {
    marginBottom: 8,
  },
  modelDescription: {
    opacity: 0.6,
    marginBottom: 8,
  },
  apiKeyButtons: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  button: {
    flex: 1,
  },
  apiKeyHelp: {
    opacity: 0.5,
    marginTop: 4,
    marginBottom: 8,
  },
  ollamaInput: {
    marginBottom: 4,
  },
  warningText: {
    marginTop: 16,
  },
});
