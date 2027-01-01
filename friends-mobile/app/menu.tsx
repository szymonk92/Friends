import { AI_ENABLED } from '@/lib/constants/features';
import { StyleSheet, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { AppBar } from '@/components/AppBar';
import {
  useExportData,
  useExportStats,
  useExportPeopleCSV,
  useExportObsidian,
  useImportData,
} from '@/hooks/useDataExport';
import * as DocumentPicker from 'expo-document-picker';
import { File as ExpoFile } from 'expo-file-system';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { fz, fzText } from '@/lib/design/tokens';
import { PrimaryButton } from '@/components/PrimaryButton';
import { FormSection } from '@/components/FormKit';
import ExportImportSettings from '@/components/settings/ExportImportSettings';
import DataStatistics from '@/components/settings/DataStatistics';
import BirthdayReminderSettingsSection from '@/components/settings/BirthdayReminderSettings';
import {
  getBirthdayReminderSettings,
  saveBirthdayReminderSettings,
  type BirthdayReminderSettings,
} from '@/lib/notifications/birthday-reminders';
import { confirmDestructive, fzAlert } from '@/lib/utils/confirm';
import { useArchivedPeople } from '@/hooks/usePeople';
import { useQueryClient } from '@tanstack/react-query';
import { getCurrentUserId } from '@/lib/db';
import { removeDuplicateFacts } from '@/lib/people/dedupeFacts';

export default function MenuScreen() {
  const { t } = useTranslation();
  const exportData = useExportData();
  const exportCSV = useExportPeopleCSV();
  const exportObsidian = useExportObsidian();
  const importData = useImportData();
  const [importLoading, setImportLoading] = useState(false);
  const { data: stats, isLoading: statsLoading } = useExportStats();
  const { data: archivedPeople = [] } = useArchivedPeople();
  const queryClient = useQueryClient();

  const runDedupe = async () => {
    try {
      const { facts, pending } = removeDuplicateFacts(await getCurrentUserId());
      queryClient.invalidateQueries();
      fzAlert(t('menu.dedupeTitle'), t('menu.dedupeDone', { facts, pending }));
    } catch {
      fzAlert(t('common.error'), t('menu.dedupeFailed'));
    }
  };

  const handleDedupe = () =>
    confirmDestructive({
      title: t('menu.dedupeTitle'),
      message: t('menu.dedupeHint'),
      confirmLabel: t('menu.dedupeButton'),
      onConfirm: runDedupe,
    });

  const [birthdaySettings, setBirthdaySettings] = useState<BirthdayReminderSettings | null>(null);
  const [savingBirthdaySettings, setSavingBirthdaySettings] = useState(false);

  useEffect(() => {
    (async () => {
      setBirthdaySettings(await getBirthdayReminderSettings());
    })();
  }, []);

  const handleBirthdaySettingChange = async (key: keyof BirthdayReminderSettings, value: any) => {
    if (!birthdaySettings) return;

    const newSettings = { ...birthdaySettings, [key]: value };
    setBirthdaySettings(newSettings);

    setSavingBirthdaySettings(true);
    try {
      await saveBirthdayReminderSettings(newSettings);
    } catch (error) {
      fzAlert(t('common.error'), t('settingsScreen.saveFailed'));
    } finally {
      setSavingBirthdaySettings(false);
    }
  };

  const handleExportJSON = async () => {
    try {
      await exportData.mutateAsync();
      fzAlert(t('common.success'), t('menu.exported'));
    } catch (error: any) {
      fzAlert(t('common.error'), error.message || t('menu.exportFailed'));
    }
  };

  const handleExportCSV = async () => {
    try {
      await exportCSV.mutateAsync();
      fzAlert(t('common.success'), t('menu.csvExported'));
    } catch (error: any) {
      fzAlert(t('common.error'), error.message || t('menu.csvFailed'));
    }
  };

  const handleExportObsidian = async () => {
    try {
      await exportObsidian.mutateAsync();
      fzAlert(t('common.success'), t('menu.obsidianExported'));
    } catch (error: any) {
      fzAlert(t('common.error'), error.message || t('menu.obsidianFailed'));
    }
  };

  const handleImport = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      const file = result.assets[0];
      setImportLoading(true);

      // Read file content
      const expoFile = new ExpoFile(file.uri);
      const content = await expoFile.text();

      const importResult = await importData.mutateAsync(content);

      if (importResult.errors.length > 0) {
        fzAlert(
          t('menu.importComplete'),
          `${t('menu.importedItems', { count: importResult.imported })}\n\n${t('menu.warnings')}\n${importResult.errors.slice(0, 5).join('\n')}${importResult.errors.length > 5 ? `\n${t('menu.andMore', { count: importResult.errors.length - 5 })}` : ''}`,
          [{ text: t('common.ok') }]
        );
      } else {
        fzAlert(t('common.success'), t('menu.importedSuccess', { count: importResult.imported }));
      }
    } catch (error: any) {
      fzAlert(t('common.error'), error.message || t('menu.importFailed'));
    } finally {
      setImportLoading(false);
    }
  };

  return (
    <>
      <AppBar title={t('common.moreOptions')} />
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <FormSection title={t('settings.security')} hint={t('settingsScreen.secretsIntro')}>
          <PrimaryButton
            variant="outline"
            onPress={() => router.push('/secrets')}
            label={t('settingsScreen.manageSecrets')}
          />
        </FormSection>

        <FormSection title={t('archive.title')} hint={t('archive.menuHint')}>
          <PrimaryButton
            variant="outline"
            onPress={() => router.push('/archive')}
            label={`${t('archive.title')} · ${t('archive.menuCount', { count: archivedPeople.length })}`}
          />
        </FormSection>

        {AI_ENABLED && (
          <FormSection title={t('menu.dedupeTitle')} hint={t('menu.dedupeHint')}>
            <PrimaryButton variant="outline" onPress={handleDedupe} label={t('menu.dedupeButton')} />
          </FormSection>
        )}

        <BirthdayReminderSettingsSection
          birthdaySettings={birthdaySettings}
          savingBirthdaySettings={savingBirthdaySettings}
          handleBirthdaySettingChange={handleBirthdaySettingChange}
        />

        <FormSection title={t('settings.experimental')} hint={t('menu.experimentalHint')}>
          <View style={styles.stack}>
            <PrimaryButton
              variant="outline"
              onPress={() => router.push('/network')}
              label={t('menu.networkGraph')}
            />
            <PrimaryButton
              variant="outline"
              onPress={() => router.push('/party-planner')}
              label={t('menu.partyPlanner')}
            />
            <PrimaryButton
              variant="outline"
              onPress={() => router.push('/food-quiz')}
              label={t('foodQuiz.title')}
            />
          </View>
        </FormSection>

        {__DEV__ && (
          <FormSection title={t('settings.developerTools')} hint={t('menu.devHint')}>
            <View style={styles.stack}>
              <PrimaryButton
                variant="outline"
                onPress={() => router.push('/dev')}
                label={t('menu.openDev')}
              />
              <PrimaryButton
                variant="outline"
                onPress={() => router.push('/developer/playground' as any)}
                label={t('menu.playground')}
              />
            </View>
          </FormSection>
        )}

        <ExportImportSettings
          handleExportJSON={handleExportJSON}
          exportDataPending={exportData.isPending}
          handleExportCSV={handleExportCSV}
          exportCSVPending={exportCSV.isPending}
          handleExportObsidian={handleExportObsidian}
          exportObsidianPending={exportObsidian.isPending}
          handleImport={handleImport}
          importLoading={importLoading}
          importDataPending={importData.isPending}
        />

        <DataStatistics stats={stats} loading={statsLoading} />

        <FormSection title={t('settings.about')}>
          {[
            [t('settingsScreen.appName'), t('settingsScreen.appDesc')],
            [t('settingsScreen.version'), '1.0.0'],
            [t('settingsScreen.dataStorage'), t('settingsScreen.dataStorageDesc')],
          ].map(([title, desc]) => (
            <View key={title} style={styles.aboutRow}>
              <Text style={fzText.name}>{title}</Text>
              <Text style={fzText.sub}>{desc}</Text>
            </View>
          ))}
        </FormSection>

        <View style={styles.spacer} />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: fz.paper,
  },
  content: {
    padding: fz.s.edge,
  },
  stack: {
    gap: fz.s.md,
  },
  aboutRow: {
    paddingVertical: fz.s.sm,
  },
  spacer: {
    height: fz.s.xxl,
  },
});
