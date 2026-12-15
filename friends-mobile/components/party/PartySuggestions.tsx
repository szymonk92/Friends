import { useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { fz, fzText } from '@/lib/design/tokens';
import { FormSection } from '@/components/FormKit';
import { Pill } from '@/components/Pill';
import type { FoodPlan, Guest } from '@/lib/party/food';
import { useTranslation } from 'react-i18next';

interface SeatingPair {
  person1: string;
  person2: string;
  score: number;
  reason: string;
}

interface PartySuggestionsProps {
  guestData: Guest[];
  foodSuggestions: FoodPlan;
  seatingArrangement: SeatingPair[];
  initialShow?: boolean;
}

export default function PartySuggestions({
  guestData,
  foodSuggestions,
  seatingArrangement,
  initialShow = false,
}: PartySuggestionsProps) {
  const { t } = useTranslation();
  const [showSuggestions, setShowSuggestions] = useState(initialShow);

  if (guestData.length < 2) return null;

  return (
    <FormSection>
      <TouchableOpacity onPress={() => setShowSuggestions(!showSuggestions)} activeOpacity={0.7}>
        <Text style={fzText.label}>{showSuggestions ? t('party.hide') : t('party.show')}</Text>
      </TouchableOpacity>

      {showSuggestions && (
        <View style={styles.body}>
          {/* Allergies, hard rules and diets: first, and always with names */}
          {foodSuggestions.restrictions.length > 0 && (
            <>
              <Text style={styles.suggestionTitle}>{t('party.restrictions')}</Text>
              <View style={styles.foodChips}>
                {foodSuggestions.restrictions.map((r) => (
                  <Pill key={r.label} label={`${r.label}: ${r.guests.join(', ')}`} />
                ))}
              </View>
            </>
          )}

          {/* Food Recommendations */}
          <Text style={styles.suggestionTitle}>{t('party.food')}</Text>
          {foodSuggestions.recommended.length > 0 ? (
            <View style={styles.foodChips}>
              {foodSuggestions.recommended.slice(0, 8).map((item) => (
                <Pill key={item.food} label={`${item.food} (${item.count}/${guestData.length})`} />
              ))}
            </View>
          ) : (
            <Text style={styles.noDataText}>{t('party.noCommon')}</Text>
          )}

          {/* Foods to Avoid */}
          {foodSuggestions.avoid.length > 0 && (
            <>
              <Text style={styles.suggestionTitle}>{t('party.avoid')}</Text>
              <View style={styles.foodChips}>
                {foodSuggestions.avoid.slice(0, 8).map((item) => (
                  <Pill key={item.food} label={t('party.dislikeCount', { food: item.food, count: item.count })} variant="outline" />
                ))}
              </View>
            </>
          )}

          {/* Seating Suggestions */}
          <Text style={styles.suggestionTitle}>{t('party.seating')}</Text>
          {seatingArrangement.length > 0 ? (
            seatingArrangement.map((pair, index) => (
              <View key={index} style={styles.seatingPair}>
                <Text style={fzText.name}>
                  {pair.person1} ↔ {pair.person2}
                </Text>
                <Text style={[fzText.sub, styles.seatingReason]}>{pair.reason}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.noDataText}>{t('party.noSeating')}</Text>
          )}

          {/* Guest Preferences */}
          <Text style={styles.suggestionTitle}>{t('party.guestPrefs')}</Text>
          {guestData.map((guest) => (
            <View key={guest.id} style={styles.guestPreferences}>
              <Text style={fzText.name}>{guest.name}</Text>
              {guest.likes.length > 0 && (
                <View style={styles.prefRow}>
                  <Text style={styles.prefLabel}>{t('party.likes')}</Text>
                  <Text style={styles.prefItems}>{guest.likes.slice(0, 5).join(', ')}</Text>
                </View>
              )}
              {guest.dislikes.length > 0 && (
                <View style={styles.prefRow}>
                  <Text style={styles.prefLabel}>{t('party.dislikes')}</Text>
                  <Text style={styles.prefItems}>{guest.dislikes.slice(0, 5).join(', ')}</Text>
                </View>
              )}
              {guest.likes.length === 0 && guest.dislikes.length === 0 && (
                <Text style={styles.noDataText}>{t('party.noPrefs')}</Text>
              )}
            </View>
          ))}
        </View>
      )}
    </FormSection>
  );
}

const styles = StyleSheet.create({
  body: {
    marginTop: fz.s.md,
  },
  suggestionTitle: {
    ...fzText.label,
    marginTop: fz.s.md,
    marginBottom: fz.s.sm,
  },
  foodChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  seatingPair: {
    backgroundColor: fz.surfaceSoft,
    padding: fz.s.md,
    borderRadius: fz.rCard,
    marginBottom: fz.s.sm,
  },
  seatingReason: {
    marginTop: 4,
  },
  guestPreferences: {
    backgroundColor: fz.surfaceSoft,
    padding: fz.s.md,
    borderRadius: fz.rCard,
    marginBottom: fz.s.sm,
  },
  prefRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  prefLabel: {
    ...fzText.sub,
    fontWeight: '600',
    marginRight: 8,
  },
  prefItems: {
    ...fzText.body,
    flex: 1,
  },
  noDataText: {
    ...fzText.sub,
    fontStyle: 'italic',
  },
});
