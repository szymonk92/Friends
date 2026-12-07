import { tr } from '@/lib/i18n/labels';
import { db, getCurrentUserId } from '@/lib/db';
import { reminders } from '@/lib/db/schema';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';

// Lazy load notifications to avoid crash if not configured
let Notifications: any = null;
let notificationsInitialized = false;

function getNotifications() {
  if (!notificationsInitialized) {
    try {
      Notifications = require('expo-notifications');
      // Configure notification handler
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
          shouldShowBanner: true,
          shouldShowList: true,
        }),
      });
      notificationsInitialized = true;
    } catch {
      // Silently fail - notifications not available in Expo Go
      notificationsInitialized = true;
    }
  }
  return Notifications;
}

/**
 * Request notification permissions
 */
async function requestNotificationPermissions() {
  const Notifications = getNotifications();
  if (!Notifications) return false;

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    return finalStatus === 'granted';
  } catch {
    return false;
  }
}

/**
 * Hook to create a reminder
 */
function useCreateReminder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      personId?: string;
      title: string;
      message?: string;
      reminderType: 'contact' | 'birthday' | 'anniversary' | 'custom';
      scheduledFor: Date;
      repeatInterval?: 'none' | 'daily' | 'weekly' | 'monthly' | 'yearly';
    }) => {
      const userId = await getCurrentUserId();
      const reminderId = randomUUID();

      // Schedule the notification
      let notificationId: string | null = null;
      try {
        const hasPermission = await requestNotificationPermissions();
        const Notifications = getNotifications();
        if (Notifications && hasPermission && data.scheduledFor > new Date()) {
          notificationId = await Notifications.scheduleNotificationAsync({
            content: {
              title: data.title,
              body: data.message || `Reminder: ${data.title}`,
              data: { reminderId, personId: data.personId },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DATE,
              date: data.scheduledFor,
            },
          });
        }
      } catch (error) {
        console.error('Failed to schedule notification:', error);
      }

      const result = await db
        .insert(reminders)
        .values({
          id: reminderId,
          userId,
          personId: data.personId || null,
          title: data.title,
          message: data.message || null,
          reminderType: data.reminderType,
          scheduledFor: data.scheduledFor,
          repeatInterval: data.repeatInterval || 'none',
          notificationId,
          status: 'pending',
        })
        .returning();

      return result[0];
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['reminders'] });
      if (data?.personId) {
        queryClient.invalidateQueries({ queryKey: ['reminders', 'person', data.personId] });
      }
    },
  });
}

/**
 * Hook to create a "contact person" reminder
 */
export function useCreateContactReminder() {
  const createReminder = useCreateReminder();

  return useMutation({
    mutationFn: async (data: { personId: string; personName: string; daysFromNow: number }) => {
      const scheduledFor = new Date();
      scheduledFor.setDate(scheduledFor.getDate() + data.daysFromNow);
      scheduledFor.setHours(10, 0, 0, 0); // 10 AM

      return createReminder.mutateAsync({
        personId: data.personId,
        title: tr('reminders.reachOutTitle', `Reach out to ${data.personName}`, { name: data.personName }),
        message: tr(
          'reminders.reachOutMessage',
          `It's been a while since you contacted ${data.personName}. Consider reaching out!`,
          { name: data.personName }
        ),
        reminderType: 'contact',
        scheduledFor,
        repeatInterval: 'none',
      });
    },
  });
}
