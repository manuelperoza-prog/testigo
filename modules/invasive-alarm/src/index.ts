import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export interface HabitAlarmPayload {
  logId: string;
  habitId: string;
  title: string;
  groupName: string;
  scheduledAtEpochMs: number;
  deadlineAtEpochMs: number;
  soundEnabled: boolean;
  alreadySnoozed?: boolean;
}

export interface NativePermissionStatus {
  notifications: boolean;
  exactAlarms: boolean;
  fullScreenIntent: boolean;
  overlay: boolean;
  ignoringBatteryOptimizations: boolean;
}

export interface WidgetSnapshot {
  label: string;
  done: number;
  total: number;
  pct: number;
  overdueCount: number;
  nextTitle: string;
  nextMeta: string;
  nextOverdue?: boolean;
  darkMode: boolean;
  updatedAtIso: string;
}

interface InvasiveAlarmNative {
  scheduleHabitChain(payload: HabitAlarmPayload): Promise<boolean>;
  cancelHabitChain(logId: string): Promise<boolean>;
  dismissActiveAlarm(): Promise<boolean>;
  checkPermissions(): Promise<NativePermissionStatus>;
  requestNotificationSettings(): Promise<void>;
  requestExactAlarmPermission(): Promise<void>;
  requestFullScreenIntentPermission(): Promise<void>;
  requestOverlayPermission(): Promise<void>;
  requestBatteryExemption(): Promise<void>;
  triggerTestNotification(): Promise<boolean>;
  triggerTestFullScreenAlarm(): Promise<boolean>;
  updateWidgetData(snapshotJson: string): Promise<boolean>;
}

const NativeModule =
  Platform.OS === 'web'
    ? null
    : requireOptionalNativeModule<InvasiveAlarmNative>('InvasiveAlarm');

export const isNativeAlarmAvailable = NativeModule !== null;

export async function scheduleHabitChain(payload: HabitAlarmPayload): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.scheduleHabitChain(payload);
}

export async function cancelHabitChain(logId: string): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.cancelHabitChain(logId);
}

export async function dismissActiveAlarm(): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.dismissActiveAlarm();
}

export async function checkNativePermissions(): Promise<NativePermissionStatus> {
  if (!NativeModule) {
    return {
      notifications: false,
      exactAlarms: false,
      fullScreenIntent: false,
      overlay: false,
      ignoringBatteryOptimizations: false,
    };
  }
  return NativeModule.checkPermissions();
}

export async function requestNotificationSettings(): Promise<void> {
  await NativeModule?.requestNotificationSettings();
}

export async function requestExactAlarmPermission(): Promise<void> {
  await NativeModule?.requestExactAlarmPermission();
}

export async function triggerTestNotification(): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.triggerTestNotification();
}

export async function triggerTestFullScreenAlarm(): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.triggerTestFullScreenAlarm();
}

export async function requestFullScreenIntentPermission(): Promise<void> {
  await NativeModule?.requestFullScreenIntentPermission();
}

export async function requestOverlayPermission(): Promise<void> {
  await NativeModule?.requestOverlayPermission();
}

export async function requestBatteryExemption(): Promise<void> {
  await NativeModule?.requestBatteryExemption();
}

export async function updateWidgetData(snapshot: WidgetSnapshot): Promise<boolean> {
  if (!NativeModule) return false;
  return NativeModule.updateWidgetData(JSON.stringify(snapshot));
}
