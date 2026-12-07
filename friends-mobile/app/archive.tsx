import { StyleSheet, ScrollView, View, Text, ActivityIndicator, StatusBar } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { AppBar } from '@/components/AppBar';
import { PersonRow } from '@/components/PersonRow';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useArchivedPeople, useUnarchivePerson } from '@/hooks/usePeople';
import { fz, fzText } from '@/lib/design/tokens';
import { fzAlert } from '@/lib/utils/confirm';
import { archiveReasonLabel } from '@/lib/i18n/labels';

export default function ArchiveScreen() {
  const { t } = useTranslation();
  const { data: archived = [], isLoading } = useArchivedPeople();
  const unarchive = useUnarchivePerson();

  const handleRestore = async (id: string, name: string) => {
    try {
      await unarchive.mutateAsync(id);
      fzAlert(t('common.success'), t('archive.restored', { name }));
    } catch {
      fzAlert(t('common.error'), t('archive.failed'));
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <AppBar title={t('archive.title')} />
      <Text style={[fzText.meta, styles.subtitle]}>{t('archive.subtitle')}</Text>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={fz.ink} />
        </View>
      ) : archived.length === 0 ? (
        <View style={styles.centered}>
          <Text style={fzText.title}>{t('archive.empty')}</Text>
          <Text style={[fzText.sub, styles.emptySub]}>{t('archive.emptyMessage')}</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {archived.map((p) => {
            const reason = p.archiveReason ? archiveReasonLabel(p.archiveReason) : null;
            const date = p.archivedAt
              ? t('archive.archivedOn', { date: new Date(p.archivedAt).toLocaleDateString() })
              : null;
            return (
              <PersonRow
                key={p.id}
                name={p.name}
                photoPath={p.photoPath}
                subtitle={[reason, date].filter(Boolean).join(' · ')}
                onPress={() => router.push(`/person/${p.id}`)}
                divider
                right={
                  <PrimaryButton
                    variant="outline"
                    label={t('archive.restore')}
                    onPress={() => handleRestore(p.id, p.name)}
                    disabled={unarchive.isPending}
                  />
                }
              />
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: fz.paper },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptySub: { marginTop: 8, textAlign: 'center' },
  subtitle: { paddingHorizontal: fz.s.edge, paddingTop: 2, paddingBottom: fz.s.md },
  list: { paddingHorizontal: fz.s.edge, paddingBottom: 40 },
});
