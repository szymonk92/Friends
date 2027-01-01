import { useState } from 'react';

import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useCreatePerson, useEnsurePartner } from '@/hooks/usePeople';
import { NameTakenError } from '@/lib/people/names';
import { useCreateConnection } from '@/hooks/useConnections';
import { useCreateRelations } from '@/hooks/useRelations';
import { devLogger } from '@/lib/utils/devLogger';
import { serializeSocialLinks } from '@/lib/social/socialLinks';
import { serializeLanguages } from '@/lib/utils/languages';
import { normalizePhone } from '@/lib/utils/pii';
import { flexiblePrecision, parseFlexibleDate } from '@/lib/utils/dates';
import type { AppliedBrainDump } from '@/components/person/BrainDumpSection';
import type { BrainDumpAttribute } from '@/lib/ai/brain-dump';
import PersonForm, { type PersonFormValues } from '@/components/person/PersonForm';
import { fzAlert } from '@/lib/utils/confirm';
import { dietChanges } from '@/lib/constants/relations';

export default function AddPersonModal() {
  const { t } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingPartnerName, setPendingPartnerName] = useState<string | null>(null);
  const [pendingAttributes, setPendingAttributes] = useState<BrainDumpAttribute[]>([]);

  const createPerson = useCreatePerson();
  const ensurePartner = useEnsurePartner();
  const createConnection = useCreateConnection();
  const createRelations = useCreateRelations();

  // PersonForm merges brain-dump results into the fields; the parent only owns
  // the side-effects that need the new person's id (deferred to after create).
  const handleBrainDumpApply = (applied: AppliedBrainDump) => {
    if (applied.partnerName) setPendingPartnerName(applied.partnerName);
    if (applied.attributes.length) {
      setPendingAttributes((prev) => [...prev, ...applied.attributes]);
    }
  };

  const handleSubmit = async (v: PersonFormValues): Promise<boolean> => {
    setIsSubmitting(true);
    try {
      const created = await createPerson.mutateAsync({
        name: v.name.trim(),
        nickname: v.nickname.trim() || undefined,
        relationshipType: v.relationshipType as any,
        dateOfBirth: parseFlexibleDate(v.dateOfBirth) || undefined,
        dateOfBirthPrecision: flexiblePrecision(v.dateOfBirth),
        metDate: parseFlexibleDate(v.metDate) || undefined,
        metLocation: v.metLocation.trim() || undefined,
        homeLocation: v.homeLocation.trim() || undefined,
        phone: normalizePhone(v.phone) || undefined,
        email: v.email.trim() || undefined,
        languages: serializeLanguages(v.languages) || undefined,
        socialLinks: serializeSocialLinks(v.socialLinks) || undefined,
        notes: v.notes.trim() || undefined,
        personType: v.personType as any,
        dataCompleteness: 'partial',
        addedBy: 'user',
        status: 'active',
      });

      // The person is saved. Each extra is on its own: one failing must not drop the others.
      const extras: (() => Promise<unknown>)[] = [];
      if (pendingPartnerName) {
        extras.push(async () => {
          const partner = await ensurePartner(pendingPartnerName, created.id);
          await createConnection.mutateAsync({
            person1Id: created.id,
            person2Id: partner.id,
            relationshipType: 'partner',
            status: 'active',
          });
        });
      }
      if (pendingAttributes.length) {
        extras.push(() =>
          createRelations.mutateAsync(
            pendingAttributes.map((a) => ({
              subjectId: created.id,
              subjectType: 'person',
              relationType: a.relationType,
              objectLabel: a.objectLabel,
              confidence: a.confidence,
              source: 'ai_extraction',
              status: a.assertion === 'aspiration' ? 'aspiration' : 'current',
              assertion: a.assertion,
            }))
          )
        );
      }
      // Diet chips — skip any the brain-dump already added as the same relation.
      const dietToCreate = dietChanges([], v.diet, []).toCreate.filter(
        (p) =>
          !pendingAttributes.some(
            (a) =>
              a.relationType === p.relationType &&
              a.objectLabel.trim().toLowerCase() === p.objectLabel
          )
      );
      if (dietToCreate.length) {
        extras.push(() =>
          createRelations.mutateAsync(
            dietToCreate.map((p) => ({
              subjectId: created.id,
              subjectType: 'person',
              relationType: p.relationType,
              objectLabel: p.objectLabel,
              source: 'manual' as const,
              status: 'current' as const,
            }))
          )
        );
      }
      let failed = 0;
      for (const run of extras) await run().catch(() => failed++);
      if (failed) fzAlert(t('person.sideEffectsFailed'), t('person.sideEffectsFailedMessage'));

      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : t('common.unknownError');
      if (error instanceof NameTakenError) {
        fzAlert(t('person.duplicateName'), errorMessage, [{ text: t('common.ok') }]);
      } else {
        fzAlert(t('common.error'), t('person.errorAdding'));
      }
      devLogger.error('Failed to create person', { error: String(error) });
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PersonForm
      mode="add"
      title={t('person.addTitle')}
      subtitle={t('person.addSubtitle')}
      submitting={isSubmitting}
      submitLabel={t('person.addButton')}
      onSubmit={handleSubmit}
      onCancel={() => router.back()}
      onBrainDumpApply={handleBrainDumpApply}
    />
  );
}
