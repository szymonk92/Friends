import { useState } from 'react';
import { StyleSheet, ScrollView } from 'react-native';
import { Portal, Dialog, Button, Text, RadioButton, List } from 'react-native-paper';
import { fz } from '@/lib/design/tokens';
import type { AmbiguousMatch } from '@/lib/ai/extraction';
import { useTranslation } from 'react-i18next';

/** Name in the story -> person id, or what to do with it. */
export type Resolutions = { [name: string]: string | 'NEW' | 'IGNORE' };

/** The user's answers in the shape `extractStory` takes. */
export function readResolutions(resolutions: Resolutions) {
  const entries = Object.entries(resolutions);
  return {
    resolvedNames: entries.map(([name]) => name),
    forceNewNames: entries.filter(([, r]) => r === 'NEW').map(([name]) => name),
    taggedPersonIds: entries.map(([, r]) => r).filter((r) => r !== 'NEW' && r !== 'IGNORE'),
  };
}

interface AmbiguityResolutionDialogProps {
  visible: boolean;
  ambiguousMatches: AmbiguousMatch[];
  onResolve: (resolutions: Resolutions) => void;
  onCancel: () => void;
}

export default function AmbiguityResolutionDialog({
  visible,
  ambiguousMatches,
  onResolve,
  onCancel,
}: AmbiguityResolutionDialogProps) {
  const { t } = useTranslation();
  const [resolutions, setResolutions] = useState<Resolutions>({});
  const [currentIndex, setCurrentIndex] = useState(0);

  const currentMatch = ambiguousMatches[currentIndex];

  const handleSelect = (value: string) => {
    setResolutions({
      ...resolutions,
      [currentMatch.nameInStory]: value,
    });
  };

  const handleNext = () => {
    if (currentIndex < ambiguousMatches.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onResolve(resolutions);
      // Reset for next time
      setCurrentIndex(0);
      setResolutions({});
    }
  };

  if (!currentMatch) return null;

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onCancel} style={[styles.dialog, styles.dialogShape]}>
        <Dialog.Title style={styles.dialogTitle}>
          {t('ambiguity.title', { name: currentMatch.nameInStory })}
        </Dialog.Title>
        <Dialog.Content>
          <Text style={styles.helperText}>
            {t('ambiguity.helper', { name: currentMatch.nameInStory })}
          </Text>

          <RadioButton.Group
            onValueChange={handleSelect}
            value={resolutions[currentMatch.nameInStory] || ''}
          >
            <ScrollView style={styles.optionsList}>
              {/* Existing Matches */}
              {currentMatch.possibleMatches.map((match) => (
                <List.Item
                  key={match.id}
                  title={match.name}
                  description={t('ambiguity.existing')}
                  left={() => <RadioButton value={match.id} />}
                  onPress={() => handleSelect(match.id)}
                  style={styles.optionItem}
                />
              ))}

              {/* Create New Option */}
              <List.Item
                title={t('ambiguity.createNew', { name: currentMatch.nameInStory })}
                description={t('ambiguity.addAsNew')}
                left={() => <RadioButton value="NEW" />}
                onPress={() => handleSelect('NEW')}
                style={styles.optionItem}
              />

              {/* Ignore Option */}
              <List.Item
                title={t('ambiguity.ignore')}
                description={t('ambiguity.skip')}
                left={() => <RadioButton value="IGNORE" />}
                onPress={() => handleSelect('IGNORE')}
                style={styles.optionItem}
              />
            </ScrollView>
          </RadioButton.Group>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onCancel}>
            {t('common.cancel')}
          </Button>
          <Button
            mode="contained"
            onPress={handleNext}
            disabled={!resolutions[currentMatch.nameInStory]}
          >
            {currentIndex < ambiguousMatches.length - 1 ? t('ambiguity.next') : t('ambiguity.confirm')}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    maxHeight: '80%',
  },
  dialogShape: {
    borderRadius: fz.rCard,
    backgroundColor: fz.card,
  },
  dialogTitle: {
    fontFamily: fz.font,
  },
  helperText: {
    marginBottom: 16,
    opacity: 0.7,
  },
  optionsList: {
    maxHeight: 300,
  },
  optionItem: {
    paddingVertical: 4,
  },
});
