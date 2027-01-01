import { useRef, useState } from 'react';
import { NameTakenError } from '@/lib/people/names';
import { StyleSheet, View, Text as RNText } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  usePerson,
  useUpdatePerson,
  useEnsurePartner,
  usePeople,
} from '@/hooks/usePeople';
import { useCreateConnection, useUpdateConnection } from '@/hooks/useConnections';
import {
  useCreateRelations,
  useUpdateRelation,
  useDeleteRelation,
  usePersonRelations,
} from '@/hooks/useRelations';
import { activeDietKeys, dietChanges, type DietKey } from '@/lib/constants/relations';
import { usePersonConnections } from '@/hooks/useConnections';
import { devLogger } from '@/lib/utils/devLogger';
import type { AppliedBrainDump } from '@/components/person/BrainDumpSection';
import {
  parseSocialLinksJson,
  serializeSocialLinks,
} from '@/lib/social/socialLinks';
import { parseLanguagesJson, serializeLanguages } from '@/lib/utils/languages';
import { normalizePhone } from '@/lib/utils/pii';
import { flexiblePrecision, parseFlexibleDate, toDateText, toFlexibleText } from '@/lib/utils/dates';
import { fz, fzText } from '@/lib/design/tokens';
import PersonForm, { type PersonFormValues } from '@/components/person/PersonForm';
import { fzAlert } from '@/lib/utils/confirm';

type PersonRecord = NonNullable<ReturnType<typeof usePerson>['data']>;

function mapPersonToForm(person: PersonRecord): Partial<PersonFormValues> {
  const g = person.gender || '';
  const known = g === 'male' || g === 'female';
  return {
    name: person.name,
    nickname: person.nickname || '',
    relationshipType: person.relationshipType || '',
    personType: person.personType || 'primary',
    importanceToUser: person.importanceToUser || 'unknown',
    gender: !g ? '' : known ? g : 'other',
    genderOther: !g || known || g === 'other' ? '' : g,
    species: person.species || '',
    dateOfBirth: person.dateOfBirth
      ? toFlexibleText(new Date(person.dateOfBirth), person.dateOfBirthPrecision)
      : '',
    metDate: person.metDate ? toDateText(new Date(person.metDate)) : '',
    metLocation: person.metLocation || '',
    homeLocation: person.homeLocation || '',
    phone: person.phone || '',
    email: person.email || '',
    languages: parseLanguagesJson(person.languages),
    socialLinks: parseSocialLinksJson(person.socialLinks),
    notes: person.notes || '',
  };
}

export default function EditPersonScreen() {
  const { personId } = useLocalSearchParams<{ personId: string }>();
  const { t } = useTranslation();
  const { data: person, isLoading } = usePerson(personId!);
  const updatePerson = useUpdatePerson();
  const ensurePartner = useEnsurePartner();
  const createConnection = useCreateConnection();
  const updateConnection = useUpdateConnection();
  const createRelations = useCreateRelations();
  const updateRelation = useUpdateRelation();
  const deleteRelation = useDeleteRelation();
  const { data: personRelations = [], isLoading: relationsLoading } = usePersonRelations(personId!);
  const { data: personConnections = [] } = usePersonConnections(personId!);
  const { data: allPeople = [] } = usePeople();
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Snapshot of what the chips showed on open — brain-dump writes can refetch
  // relations mid-edit, and the diff must only touch chips the user toggled.
  const initialDiet = useRef<DietKey[] | null>(null);

  // Relations must be loaded before the form seeds its diet chips once.
  if (isLoading || relationsLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={fz.ink} />
        <Text style={[fzText.sub, styles.loadingText]}>{t('common.loading')}</Text>
      </View>
    );
  }

  if (!person) {
    return (
      <View style={styles.centered}>
        <Text style={fzText.title}>{t('person.notFound')}</Text>
        <Button
          mode="contained"
          onPress={() => router.back()}
          buttonColor={fz.ink}
          style={styles.backButton}
        >
          {t('person.goBack')}
        </Button>
      </View>
    );
  }

  // Side-effect writes that need a saved person + the AI key flow that just ran.
  // Field merges are handled inside PersonForm.
  const handleBrainDumpApply = async (applied: AppliedBrainDump) => {
    let partnerError: unknown;
    try {
      if (applied.archiveRelationIds.length) {
        const now = new Date();
        await Promise.all(
          applied.archiveRelationIds.map((id) =>
            updateRelation.mutateAsync({ id, status: 'past', validTo: now })
          )
        );
      }

      if (applied.endsPartnerConnectionId) {
        await updateConnection.mutateAsync({
          id: applied.endsPartnerConnectionId,
          status: 'ended',
          endDate: new Date(),
          endReason: 'breakup',
        });
      }

      if (applied.partnerName && personId) {
        const partner = await ensurePartner(applied.partnerName, personId);
        // Keep going if the link fails, so the facts below are still saved.
        await createConnection
          .mutateAsync({
            person1Id: personId,
            person2Id: partner.id,
            relationshipType: 'partner',
            status: 'active',
          })
          .catch((e) => {
            partnerError = e;
          });
      }

      if (applied.attributes.length && personId) {
        await createRelations.mutateAsync(
          applied.attributes.map((a) => ({
            subjectId: personId,
            subjectType: 'person',
            relationType: a.relationType,
            objectLabel: a.objectLabel,
            confidence: a.confidence,
            source: 'ai_extraction',
            status: a.assertion === 'aspiration' ? 'aspiration' : 'current',
            assertion: a.assertion,
          }))
        );
      }
      if (partnerError) throw partnerError;
    } catch (e) {
      fzAlert(
        t('person.sideEffectsFailed'),
        e instanceof Error ? e.message : t('person.sideEffectsFailedMessage')
      );
    }
  };

  const handleSubmit = async (v: PersonFormValues): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      await updatePerson.mutateAsync({
        id: personId!,
        name: v.name.trim(),
        nickname: v.nickname.trim() || null,
        relationshipType: (v.relationshipType || null) as any,
        dateOfBirth: parseFlexibleDate(v.dateOfBirth) ?? null,
        dateOfBirthPrecision: flexiblePrecision(v.dateOfBirth) ?? null,
        species: v.species.trim() || null,
        metDate: parseFlexibleDate(v.metDate) || null,
        metLocation: v.metLocation.trim() || null,
        homeLocation: v.homeLocation.trim() || null,
        phone: normalizePhone(v.phone) || null,
        email: v.email.trim() || null,
        languages: serializeLanguages(v.languages),
        socialLinks: serializeSocialLinks(v.socialLinks),
        notes: v.notes.trim() || null,
        personType: v.personType as any,
        importanceToUser: v.importanceToUser as any,
        gender: v.gender === 'other' ? v.genderOther.trim() || 'other' : v.gender || null,
      });
      const { toCreate, toDeleteIds } = dietChanges(initialDiet.current ?? [], v.diet, personRelations);
      if (toCreate.length) {
        await createRelations.mutateAsync(
          toCreate.map((p) => ({
            subjectId: personId!,
            subjectType: 'person',
            relationType: p.relationType,
            objectLabel: p.objectLabel,
            source: 'manual' as const,
            status: 'current' as const,
          }))
        );
      }
      await Promise.all(toDeleteIds.map((id) => deleteRelation.mutateAsync(id)));
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : t('common.unknownError');
      if (error instanceof NameTakenError) {
        fzAlert(t('person.duplicateName'), errorMessage, [{ text: t('common.ok') }]);
      } else {
        fzAlert(t('common.error'), t('person.errorUpdating'));
      }
      devLogger.error('Failed to update person', { error, personId });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  initialDiet.current ??= activeDietKeys(personRelations);
  const initial = { ...mapPersonToForm(person), diet: initialDiet.current };
  const isPet = person.entityType === 'pet';

  return (
    <>
      <PersonForm
        mode="edit"
        isPet={isPet}
        initial={initial}
        subtitle={t('person.editSubtitle', { name: person.name })}
        title={
          <RNText style={styles.headerTitle} numberOfLines={1}>
            {t('person.editHeader')}{' '}
            <RNText style={styles.headerTitleName}>{person.name}</RNText>
          </RNText>
        }
        submitting={isSubmitting}
        submitLabel={t('person.saveButton')}
        onSubmit={handleSubmit}
        onCancel={() => router.back()}
        brainDumpPersonName={person.name}
        brainDumpContext={{
          personId: personId!,
          personRelations,
          personConnections,
          allPeople,
        }}
        onBrainDumpApply={handleBrainDumpApply}
        footer={
          isPet ? null : (
          <>
            <Button
              mode="outlined"
              onPress={() => router.push(`/person/relation-form?personId=${personId}`)}
              style={styles.secondaryButton}
              contentStyle={styles.secondaryButtonContent}
              labelStyle={fzText.btnOutline}
              disabled={isSubmitting}
            >
              {t('person.addRelationButton')}
            </Button>
            <Button
              mode="outlined"
              onPress={() => router.push(`/person/connection-form?personId=${personId}`)}
              style={styles.secondaryButton}
              contentStyle={styles.secondaryButtonContent}
              labelStyle={fzText.btnOutline}
              disabled={isSubmitting}
            >
              {t('person.addConnectionButton')}
            </Button>
          </>
          )
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: fz.paper,
  },
  loadingText: {
    marginTop: 12,
  },
  backButton: {
    marginTop: 16,
  },
  secondaryButton: {
    marginBottom: 8,
    borderColor: fz.outline,
    borderRadius: fz.rButton,
  },
  secondaryButtonContent: {
    paddingVertical: 8,
  },
});
