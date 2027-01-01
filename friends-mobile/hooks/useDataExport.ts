import { tr } from '@/lib/i18n/labels';
import { clearExports } from '@/lib/export/clear-exports';
import { toDateText, toFlexibleText } from '@/lib/utils/dates';
import { db, getCurrentUserId } from '@/lib/db';
import { people, relations, connections, stories, contactEvents } from '@/lib/db/schema';
import { collectBackup, restoreBackup } from '@/lib/export/json-backup';
import { buildObsidianVault } from '@/lib/export/obsidianExport';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { parseJsonArray } from '@/lib/utils/json';
import { scheduleBirthdayReminders } from '@/lib/notifications/birthday-reminders';
import { eq, isNull, and } from 'drizzle-orm';
import { activePeople } from '@/lib/db/filters';
import * as Sharing from 'expo-sharing';
import { Paths, File as ExpoFile, Directory } from 'expo-file-system';

/**
 * Hook to export all data as JSON
 */
export function useExportData() {
  return useMutation({
    mutationFn: async (): Promise<string> => {
      const userId = await getCurrentUserId();

      const exportData = await collectBackup(userId);

      // Create export file
      clearExports();
      const exportDir = new Directory(Paths.cache, 'exports');
      if (!exportDir.exists) {
        exportDir.create();
      }

      const filename = `friends_export_${Date.now()}.json`;
      const exportFile = new ExpoFile(exportDir, filename);
      exportFile.write(JSON.stringify(exportData, null, 2));

      // Share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportFile.uri, {
          mimeType: 'application/json',
          dialogTitle: tr('exportDialog.json', 'Export Data'),
        });
      }

      return exportFile.uri;
    },
  });
}

/**
 * Hook to get export statistics
 */
export function useExportStats() {
  return useQuery({
    queryKey: ['export', 'stats'],
    queryFn: async () => {
      const userId = await getCurrentUserId();

      const [peopleCount, relationsCount, connectionsCount, storiesCount, eventsCount] =
        await Promise.all([
          db
            .select({ id: people.id })
            .from(people)
            .where(
              activePeople(userId)
            ),
          db
            .select({ id: relations.id })
            .from(relations)
            .where(and(eq(relations.userId, userId), isNull(relations.deletedAt))),
          db
            .select({ id: connections.id })
            .from(connections)
            .where(and(eq(connections.userId, userId), isNull(connections.deletedAt))),
          db
            .select({ id: stories.id })
            .from(stories)
            .where(and(eq(stories.userId, userId), isNull(stories.deletedAt))),
          db
            .select({ id: contactEvents.id })
            .from(contactEvents)
            .where(and(eq(contactEvents.userId, userId), isNull(contactEvents.deletedAt))),
        ]);

      return {
        people: peopleCount.length,
        relations: relationsCount.length,
        connections: connectionsCount.length,
        stories: storiesCount.length,
        events: eventsCount.length,
      };
    },
  });
}

/**
 * Hook to import data from JSON
 */
export function useImportData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (jsonData: string) => restoreBackup(await getCurrentUserId(), jsonData),
    onSuccess: () => {
      queryClient.invalidateQueries();
      scheduleBirthdayReminders().catch(() => {});
    },
  });
}

/**
 * Hook to export all people as an Obsidian-compatible markdown vault (.zip)
 */
export function useExportObsidian() {
  return useMutation({
    mutationFn: async (): Promise<string> => {
      const zipBytes = await buildObsidianVault();

      clearExports();
      const exportDir = new Directory(Paths.cache, 'exports');
      if (!exportDir.exists) {
        exportDir.create();
      }

      const filename = `friends_obsidian_${Date.now()}.zip`;
      const exportFile = new ExpoFile(exportDir, filename);
      exportFile.write(zipBytes);

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportFile.uri, {
          mimeType: 'application/zip',
          dialogTitle: tr('exportDialog.obsidian', 'Export Obsidian Vault'),
        });
      }

      return exportFile.uri;
    },
  });
}

/**
 * Hook to export data as CSV (people only)
 */
export function useExportPeopleCSV() {
  return useMutation({
    mutationFn: async (): Promise<string> => {
      const userId = await getCurrentUserId();

      const peopleData = await db
        .select()
        .from(people)
        .where(
          activePeople(userId)
        );

      // Create CSV header
      const headers = [
        'Name',
        'Nickname',
        'Relationship Type',
        'Importance',
        'Birthday',
        'Met Date',
        'Notes',
        'Tags',
      ];

      // Create CSV rows
      const rows = peopleData.map((p) => {
        const tags = parseJsonArray<string>(p.tags).join('; ');
        return [
          p.name,
          p.nickname || '',
          p.relationshipType || '',
          p.importanceToUser || '',
          p.dateOfBirth ? toFlexibleText(new Date(p.dateOfBirth), p.dateOfBirthPrecision) : '',
          p.metDate ? toDateText(new Date(p.metDate)) : '',
          p.notes || '',
          tags,
        ];
      });

      // Convert to CSV string
      const csvContent = [
        headers.join(','),
        ...rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
      ].join('\n');

      // Create export file
      clearExports();
      const exportDir = new Directory(Paths.cache, 'exports');
      if (!exportDir.exists) {
        exportDir.create();
      }

      const filename = `friends_people_${Date.now()}.csv`;
      const exportFile = new ExpoFile(exportDir, filename);
      exportFile.write('\uFEFF' + csvContent); // BOM: without it Excel garbles ł, ü, 田

      // Share the file
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(exportFile.uri, {
          mimeType: 'text/csv',
          dialogTitle: tr('exportDialog.people', 'Export People Data'),
        });
      }

      return exportFile.uri;
    },
  });
}
