import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { tr } from '@/lib/i18n/labels';
import { scheduleBirthdayReminders } from './birthday-reminders';

/** Once per app start, before any reminder is created. */
export async function setupNotifications(): Promise<void> {
  // Without a handler, a reminder that arrives while the app is open is not shown.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    // Android 13+ only asks for permission once a channel exists.
    await Notifications.setNotificationChannelAsync('default', {
      name: tr('reminders.channel', 'Reminders'),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  // iOS holds a limited number of reminders; refresh so the nearest birthdays are in.
  const { granted } = await Notifications.getPermissionsAsync();
  if (granted) await scheduleBirthdayReminders();
}
