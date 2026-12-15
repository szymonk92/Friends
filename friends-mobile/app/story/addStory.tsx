import {
  StyleSheet,
  View,
  Pressable,
  ActivityIndicator,
  ScrollView,
  StatusBar,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Text as RNText,
} from 'react-native';
import { Text, TextInput, Button, Portal } from 'react-native-paper';
import { Dialog } from '@/components/KeyboardAwareDialog';
import { useState, useEffect, useCallback } from 'react';
import { useCreateStory, useStory, useUpdateStory } from '@/hooks/useStories';
import { useExtractStory } from '@/hooks/useExtraction';
import { useSettings } from '@/store/useSettings';
import type { AIServiceConfig, AIDebugInfo } from '@/lib/ai/ai-service';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import { createExtractionPrompt } from '@/lib/ai/prompts';
import { db, getCurrentUserId } from '@/lib/db';
import { people } from '@/lib/db/schema';
import * as Clipboard from 'expo-clipboard';
import MentionTextInput from '@/components/story/MentionTextInput';
import { devLogger } from '@/lib/utils/devLogger';
import AmbiguityResolutionDialog, {
  readResolutions,
  type Resolutions,
} from '@/components/story/AmbiguityResolutionDialog';
import type { AmbiguousMatch } from '@/lib/ai/extraction';
import { activePeople } from '@/lib/db/filters';
import { FormSection } from '@/components/FormKit';
import { Pill } from '@/components/Pill';
import { PersonPickerModal } from '@/components/PersonPickerModal';
import { usePeople, usePerson } from '@/hooks/usePeople';
import { fz, fzText } from '@/lib/design/tokens';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fzAlert } from '@/lib/utils/confirm';

export default function StoryInputScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { personId: prefillPersonId, storyId: editStoryId } = useLocalSearchParams<{
    personId?: string;
    storyId?: string;
  }>();
  const [storyText, setStoryText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [apiKeyDialogVisible, setApiKeyDialogVisible] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');
  const [promptPreviewDialogVisible, setPromptPreviewDialogVisible] = useState(false);
  const [promptPreviewText, setPromptPreviewText] = useState('');
  const [unsavedDialogVisible, setUnsavedDialogVisible] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const [debugInfo, setDebugInfo] = useState<AIDebugInfo | null>(null);
  const [debugDialogVisible, setDebugDialogVisible] = useState(false);

  // @+ Feature State
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedPersonIds, setSelectedPersonIds] = useState<string[]>(
    prefillPersonId ? [prefillPersonId] : []
  );

  // Ambiguity Resolution State
  const [ambiguityDialogVisible, setAmbiguityDialogVisible] = useState(false);
  const [ambiguousMatches, setAmbiguousMatches] = useState<AmbiguousMatch[]>([]);
  const [currentStoryId, setCurrentStoryId] = useState<string | null>(null);

  const createStory = useCreateStory();
  const updateStory = useUpdateStory();
  const { data: editStory } = useStory(editStoryId ?? '');
  const isEdit = !!editStoryId;

  // Edit mode: prefill once the saved story loads.
  useEffect(() => {
    if (editStory) setStoryText(editStory.content);
  }, [editStory]);
  const extractStory = useExtractStory();
  const { data: allPeople } = usePeople();
  const { data: prefillPerson } = usePerson(prefillPersonId ?? '');
  const {
    selectedModel,
    getActiveApiKey,
    setApiKey,
    loadApiKey,
    loadGeminiApiKey,
    loadSelectedModel,
    hasActiveApiKey,
  } = useSettings();

  // Load API keys and model on mount
  useEffect(() => {
    loadApiKey();
    loadGeminiApiKey();
    loadSelectedModel();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only: store loaders are stable
  }, []);

  const title = isEdit ? (
    t('addStory.editTitle')
  ) : prefillPerson ? (
    <RNText style={styles.headerTitle} numberOfLines={1}>
      {t('addStory.quickNote')} ·{' '}
      <RNText style={styles.headerTitleName}>{prefillPerson.name}</RNText>
    </RNText>
  ) : (
    t('addStory.title')
  );

  // Handle back button and unsaved changes
  useFocusEffect(
    useCallback(() => {
      const onBackPress = () => {
        const dirty = isEdit
          ? storyText !== (editStory?.content ?? '')
          : storyText.trim().length > 0;
        if (dirty && !isProcessing) {
          setUnsavedDialogVisible(true);
          return true; // Prevent default back action
        }
        return false; // Allow default back action
      };

      const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);

      return () => subscription.remove();
    }, [storyText, isProcessing, isEdit, editStory])
  );

  const handleDiscard = () => {
    setStoryText('');
    setUnsavedDialogVisible(false);
    if (pendingNavigation) {
      router.push(pendingNavigation as any);
      setPendingNavigation(null);
    } else {
      router.back();
    }
  };

  const handleCancelDiscard = () => {
    setUnsavedDialogVisible(false);
    setPendingNavigation(null);
  };

  const handleSubmit = async () => {
    if (storyText.trim().length < 10) {
      fzAlert(t('addStory.tooShortTitle'), t('addStory.tooShortMessage'));
      return;
    }

    if (isEdit) {
      await saveEdit();
      return;
    }

    // No AI key → the story is still saved, just not extracted.
    if (!hasActiveApiKey()) {
      await saveStoryOnly();
      return;
    }

    // Retry after a failed extraction reuses the already-saved story.
    await processStoryWithAI();
  };

  const saveEdit = async () => {
    setIsProcessing(true);
    try {
      await updateStory.mutateAsync({ id: editStoryId!, content: storyText });
      router.back();
    } catch (error) {
      fzAlert(t('common.error'), t('addStory.saveFailed'));
      devLogger.error('Failed to update story', { error, storyId: editStoryId });
    } finally {
      setIsProcessing(false);
    }
  };

  /** Save the text on screen: a new story, or the one an earlier attempt already saved. */
  const saveStory = async (): Promise<string> => {
    if (currentStoryId) {
      await updateStory.mutateAsync({ id: currentStoryId, content: storyText });
      return currentStoryId;
    }
    const story = await createStory.mutateAsync({
      content: storyText,
      title: null,
      storyDate: new Date(),
    });
    setCurrentStoryId(story.id);
    return story.id;
  };

  const saveStoryOnly = async () => {
    if (storyText.trim().length < 10) {
      fzAlert(t('addStory.tooShortTitle'), t('addStory.tooShortMessage'));
      return;
    }
    setIsProcessing(true);
    try {
      await saveStory();

      router.back();
    } catch (error) {
      fzAlert(t('common.error'), t('addStory.saveFailed'));
      devLogger.error('Failed to save story', { error, storyText: storyText.substring(0, 50) });
    } finally {
      setIsProcessing(false);
    }
  };

  const processStoryWithAI = async (answers?: ReturnType<typeof readResolutions>) => {
    setIsProcessing(true);
    try {
      const storyId = await saveStory();

      // Step 2: Extract with AI
      const apiKey = getActiveApiKey();
      if (!apiKey) {
        throw new Error(t('addStory.noKey'));
      }

      const config: AIServiceConfig = {
        model: selectedModel,
        apiKey,
      };

      const result = await extractStory.mutateAsync({
        storyId,
        config,
        ...answers,
        taggedPersonIds: [...selectedPersonIds, ...(answers?.taggedPersonIds ?? [])],
      });

      // Step 2.5: Check for Ambiguity
      if (result.ambiguousMatches.length > 0) {
        setAmbiguousMatches(result.ambiguousMatches);
        setAmbiguityDialogVisible(true);
        setIsProcessing(false);
        return; // Stop here, wait for user resolution
      }

      // Step 3: Show results
      const message = `${t('addStory.extractionComplete')}

✅ ${t('addStory.newPeopleCreated', { count: result.newPeople })}
✅ ${t('addStory.relationsSaved', { count: result.newRelations })}
${result.pendingReview > 0 ? `⏳ ${t('addStory.needReview', { count: result.pendingReview })}` : ''}
${result.conflicts > 0 ? `⚠️ ${t('addStory.conflicts', { count: result.conflicts })}` : ''}

${t('addStory.tokensUsed', { tokens: result.result.tokensUsed || 'N/A' })}`;

      const buttons = [
        {
          text: prefillPerson ? t('addStory.backToProfile') : t('addStory.viewPeople'),
          onPress: () =>
            prefillPerson ? router.push(`/person/${prefillPerson.id}`) : router.push('/stories'),
        },
      ];

      if (result.pendingReview > 0) {
        buttons.unshift({
          text: t('addStory.reviewNow'),
          onPress: () => router.push('/review-extractions'),
        });
      }

      buttons.push({
        text: t('addStory.addAnother'),
        onPress: () => {
          setStoryText('');
          setCurrentStoryId(null);
          setSelectedPersonIds(prefillPersonId ? [prefillPersonId] : []);
        },
      });

      if (result.result.debugInfo) {
        setDebugInfo(result.result.debugInfo);
        buttons.push({
          text: t('addStory.debug'),
          onPress: () => setDebugDialogVisible(true),
        });
      }

      fzAlert(t('addStory.successTitle'), message, buttons);
    } catch (error: any) {
      devLogger.ai('AI extraction failed', { error, storyId: currentStoryId });
      fzAlert(
        t('addStory.extractionFailedTitle'),
        t('addStory.extractionFailedMessage', {
          error: error.message || t('common.unknownError'),
        }),
        [{ text: t('common.ok') }]
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveApiKey = async () => {
    if (tempApiKey.trim().length === 0) {
      fzAlert(t('addStory.invalidKeyTitle'), t('addStory.invalidKeyMessage'));
      return;
    }

    try {
      await setApiKey(tempApiKey.trim());
      setApiKeyDialogVisible(false);
      setTempApiKey('');
      fzAlert(t('common.success'), t('addStory.keySaved'));
    } catch (error) {
      fzAlert(t('common.error'), t('addStory.keySaveFailed'));
    }
  };

  const handleShowPrompt = async () => {
    if (storyText.trim().length < 10) {
      fzAlert(t('addStory.tooShortTitle'), t('addStory.tooShortMessage'));
      return;
    }

    try {
      // Get existing people for context
      const userId = await getCurrentUserId();
      const existingPeople = await db
        .select({ id: people.id, name: people.name })
        .from(people)
        .where(activePeople(userId));

      // Generate the prompt
      const prompt = createExtractionPrompt({
        existingPeople,
        storyText: storyText.trim(),
      });

      setPromptPreviewText(prompt);
      setPromptPreviewDialogVisible(true);
    } catch (error) {
      fzAlert(t('common.error'), t('addStory.promptFailed'));
    }
  };

  const handleCopyPrompt = async () => {
    await Clipboard.setStringAsync(promptPreviewText);
    fzAlert(t('addStory.copiedTitle'), t('addStory.promptCopied'));
  };

  const handleAmbiguityResolved = (resolutions: Resolutions) => {
    setAmbiguityDialogVisible(false);
    processStoryWithAI(readResolutions(resolutions));
  };

  const togglePerson = (id: string) => {
    setSelectedPersonIds((prev) =>
      prev.includes(id) ? prev.filter((pId) => pId !== id) : [...prev, id]
    );
  };

  const selectedPeopleObjects = allPeople?.filter((p) => selectedPersonIds.includes(p.id)) || [];

  const wordCount = storyText.trim().split(/\s+/).filter(Boolean).length;
  const estimatedCost = wordCount > 0 ? '$0.02' : '$0.00';
  const hasKey = hasActiveApiKey();
  const canSave = !isProcessing && storyText.trim().length >= 10;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppBar title={title} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={styles.scrollContent}
          contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}
          keyboardShouldPersistTaps="handled"
        >
          <FormSection plain title={t('addStory.people')}>
            <View style={styles.pillRow}>
              {selectedPeopleObjects.map((person) => (
                <Pill
                  key={person.id}
                  label={person.name}
                  selected
                  onClose={() => togglePerson(person.id)}
                />
              ))}
              <Pill
                icon="plus"
                label={t('addStory.tagPeople')}
                variant="outline"
                onPress={() => setPickerOpen(true)}
              />
            </View>
          </FormSection>

          <FormSection plain title={t('addStory.story')}>
            <MentionTextInput
              placeholder={
                prefillPerson
                  ? t('addStory.placeholderPerson', { name: prefillPerson.name })
                  : t('addStory.placeholder')
              }
              value={storyText}
              onChangeText={setStoryText}
              numberOfLines={12}
              filled
              style={styles.input}
            />
            <View style={styles.statsBar}>
              <Text style={fzText.meta}>{t('addStory.words', { count: wordCount })}</Text>
              {hasKey && (
                <>
                  <Text style={fzText.meta}>·</Text>
                  <Text style={fzText.meta}>~{estimatedCost}</Text>
                </>
              )}
            </View>
          </FormSection>

          <View style={styles.examplesSection}>
            <Text style={fzText.label}>{t('addStory.examples')}</Text>
            <Text style={styles.example}>{t('addStory.example1')}</Text>
            <Text style={styles.example}>{t('addStory.example2')}</Text>
          </View>

          <Pressable
            onPress={handleShowPrompt}
            disabled={!canSave}
            style={[styles.devLink, !canSave && styles.disabled]}
          >
            <Text style={fzText.meta}>{t('addStory.showPrompt')}</Text>
          </Pressable>
        </ScrollView>

        <View style={[styles.bottomAction, { paddingBottom: fz.s.md + insets.bottom }]}>
          {hasKey && !isEdit && (
            <Pressable
              accessibilityRole="button"
              onPress={saveStoryOnly}
              disabled={!canSave}
              style={[styles.secondaryBtn, !canSave && styles.disabled]}
            >
              <Text style={fzText.btnOutline}>{t('addStory.saveOnly')}</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={handleSubmit}
            disabled={!canSave}
            style={[styles.primaryBtn, !canSave && styles.disabled]}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color={fz.onInk} />
            ) : (
              <Text style={fzText.btn}>
                {isEdit
                  ? t('common.save')
                  : hasKey
                    ? t('addStory.saveExtract')
                    : t('addStory.saveStory')}
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* API Key Dialog */}
      <Portal>
        <Dialog
          visible={apiKeyDialogVisible}
          onDismiss={() => setApiKeyDialogVisible(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>{t('addStory.setKeyTitle')}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium" style={styles.dialogText}>
              {t('addStory.setKeyMessage')}
            </Text>
            <Text variant="bodySmall" style={styles.dialogHelper}>
              {t('addStory.getKey')} https://console.anthropic.com
            </Text>
            <TextInput
              mode="outlined"
              label={t('addStory.apiKey')}
              placeholder="sk-ant-..."
              value={tempApiKey}
              onChangeText={setTempApiKey}
              secureTextEntry
              style={styles.apiKeyInput}
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setApiKeyDialogVisible(false)}>
              {t('common.cancel')}
            </Button>
            <Button onPress={handleSaveApiKey}>
              {t('common.save')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Prompt Preview Dialog */}
      <Portal>
        <Dialog
          visible={promptPreviewDialogVisible}
          onDismiss={() => setPromptPreviewDialogVisible(false)}
          style={[styles.dialog, styles.promptDialog]}
        >
          <Dialog.Title style={styles.dialogTitle}>{t('addStory.promptTitle')}</Dialog.Title>
          <Dialog.ScrollArea style={styles.promptScrollArea}>
            <ScrollView>
              <Text variant="bodySmall" style={styles.promptText}>
                {promptPreviewText}
              </Text>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={handleCopyPrompt} icon="content-copy">
              {t('addStory.copy')}
            </Button>
            <Button onPress={() => setPromptPreviewDialogVisible(false)}>
              {t('common.close')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Unsaved Changes Dialog */}
      <Portal>
        <Dialog visible={unsavedDialogVisible} onDismiss={handleCancelDiscard} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>{t('addStory.unsavedTitle')}</Dialog.Title>
          <Dialog.Content>
            <Text variant="bodyMedium">
              {t('addStory.unsavedMessage')}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={handleCancelDiscard}>
              {t('common.cancel')}
            </Button>
            <Button onPress={handleDiscard} textColor={fz.danger}>
              {t('addStory.discard')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {/* Debug Info Dialog */}
      <Portal>
        <Dialog
          visible={debugDialogVisible}
          onDismiss={() => setDebugDialogVisible(false)}
          style={[styles.dialog, styles.promptDialog]}
        >
          <Dialog.Title style={styles.dialogTitle}>{t('addStory.debugTitle')}</Dialog.Title>
          <Dialog.ScrollArea style={styles.promptScrollArea}>
            <ScrollView>
              {debugInfo && (
                <View>
                  <Text variant="labelLarge" style={styles.debugLabel}>
                    {t('addStory.debugModel')}
                  </Text>
                  <Text variant="bodySmall" style={styles.debugValue}>
                    Model: {debugInfo.model}
                    {'\n'}
                    Tokens: {debugInfo.tokensUsed}
                    {'\n'}
                    Cost: ${debugInfo.cost?.toFixed(6) || 'N/A'}
                  </Text>

                  <Text variant="labelLarge" style={styles.debugLabel}>
                    {t('addStory.debugSystem')}
                  </Text>
                  <Text variant="bodySmall" style={styles.debugCode}>
                    {debugInfo.systemPrompt || 'N/A'}
                  </Text>

                  <Text variant="labelLarge" style={styles.debugLabel}>
                    {t('addStory.debugUser')}
                  </Text>
                  <Text variant="bodySmall" style={styles.debugCode}>
                    {debugInfo.userPrompt}
                  </Text>

                  <Text variant="labelLarge" style={styles.debugLabel}>
                    {t('addStory.debugStatus')}
                  </Text>
                  <Text variant="bodySmall" style={styles.debugValue}>
                    Status: {debugInfo.responseStatus || 'N/A'}
                    {'\n'}
                    Headers: {JSON.stringify(debugInfo.requestHeaders || {}, null, 2)}
                  </Text>

                  <Text variant="labelLarge" style={styles.debugLabel}>
                    {t('addStory.debugRaw')}
                  </Text>
                  <Text variant="bodySmall" style={styles.debugCode}>
                    {debugInfo.rawResponse}
                  </Text>
                </View>
              )}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button
              onPress={() => {
                Clipboard.setStringAsync(JSON.stringify(debugInfo, null, 2));
                fzAlert(t('addStory.copiedTitle'), t('addStory.debugCopied'));
              }}
            >
              {t('addStory.copyAll')}
            </Button>
            <Button onPress={() => setDebugDialogVisible(false)}>
              {t('common.close')}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <PersonPickerModal
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title={t('addStory.people')}
        people={allPeople ?? []}
        selectedIds={selectedPersonIds}
        onToggle={togglePerson}
        multi
      />

      <AmbiguityResolutionDialog
        visible={ambiguityDialogVisible}
        ambiguousMatches={ambiguousMatches}
        onResolve={handleAmbiguityResolved}
        onCancel={() => {
          setAmbiguityDialogVisible(false);
          setIsProcessing(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: fz.paper,
  },
  scrollContent: {
    flex: 1,
  },
  content: {
    padding: fz.s.edge,
    paddingTop: fz.s.md,
  },
  input: {
    minHeight: 240,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: fz.s.sm,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: fz.s.sm,
    marginTop: fz.s.md,
  },
  examplesSection: {
    paddingTop: fz.s.lg,
    borderTopWidth: 1,
    borderTopColor: fz.hairline,
  },
  example: {
    ...fzText.sub,
    marginTop: fz.s.sm,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  devLink: {
    alignSelf: 'center',
    marginTop: fz.s.lg,
    padding: fz.s.sm,
  },
  bottomAction: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: fz.s.sm,
    backgroundColor: fz.paper,
    paddingHorizontal: fz.s.edge,
    paddingTop: fz.s.md,
    borderTopWidth: 1,
    borderTopColor: fz.hairline,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: fz.ink,
    borderRadius: fz.rButton,
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryBtn: {
    backgroundColor: fz.card,
    borderWidth: 1.5,
    borderColor: fz.outline,
    borderRadius: fz.rButton,
    paddingVertical: 14,
    paddingHorizontal: fz.s.xl,
    alignItems: 'center',
  },
  disabled: {
    opacity: 0.4,
  },
  dialog: {
    borderRadius: fz.rCard,
    backgroundColor: fz.card,
  },
  dialogTitle: {
    fontFamily: fz.font,
  },
  dialogText: {
    marginBottom: 8,
  },
  dialogHelper: {
    marginBottom: 16,
    opacity: 0.7,
  },
  apiKeyInput: {
    marginTop: 8,
  },
  promptDialog: {
    maxHeight: '80%',
  },
  promptScrollArea: {
    maxHeight: 400,
  },
  promptText: {
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 16,
    padding: 16,
  },
  debugLabel: {
    marginTop: 16,
    marginBottom: 4,
    fontWeight: 'bold',
    color: fz.textBody,
  },
  debugValue: {
    fontFamily: 'monospace',
    backgroundColor: fz.surfaceSoft,
    padding: 8,
    borderRadius: 4,
  },
  debugCode: {
    fontFamily: 'monospace',
    fontSize: 10,
    backgroundColor: fz.surface,
    padding: 8,
    borderRadius: 4,
    marginBottom: 8,
  },
  headerTitle: {
    fontFamily: fz.font,
    fontWeight: '500',
    fontSize: 18,
    color: fz.ink,
  },
  headerTitleName: {
    fontFamily: fz.font,
    fontWeight: '700',
    fontSize: 18,
    color: fz.ink,
  },
});
