import type * as React from 'react';

export function LockLabAppShell(props: Record<string, any>): React.ReactElement;
export function LockLabNavbar(props: Record<string, any>): React.ReactElement;
export function LockLabAppSwitcher(props: Record<string, any>): React.ReactElement | null;
export function resolveAppsDirectoryUrl(options?: {
  oidcIssuerUrl?: string;
  appsEndpoint?: string;
  hostname?: string;
}): string;
export function filterSwitcherApps(options?: {
  authenticated?: boolean;
  apps?: Array<Record<string, any>>;
  currentOrigin?: string;
}): Array<Record<string, any>>;

export function normalizeAdminActionStatus(
  input: unknown,
  explicitTone?: 'error' | 'success' | string | null
): { message: string; tone: 'error' | 'success' } | null;
export function LockLabAdminShell(props: Record<string, any>): React.ReactElement | null;
export function LockLabAdminOverview(props: Record<string, any>): React.ReactElement;
export function LockLabAdminGate(props: Record<string, any>): React.ReactElement;

export function LiveLogsTab(props: Record<string, any>): React.ReactElement;
export function SystemConfigTab(props: Record<string, any>): React.ReactElement;
export function DatabaseTab(props: Record<string, any>): React.ReactElement;
export function createLatestRequestGuard(): { next: () => number; isCurrent: (seq: number) => boolean };
export function shouldDeferFilterPageReset(
  prevKey: string,
  nextKey: string,
  page: number
): { changed: boolean; deferFetch: boolean };
export function UsersTab(props: Record<string, any>): React.ReactElement;
export function UserEditModal(props: Record<string, any>): React.ReactElement | null;
export function BulkEditUsersModal(props: Record<string, any>): React.ReactElement | null;

export function LockLabProfileShell(props: Record<string, any>): React.ReactElement;
export function AppearanceControlsSection(props?: Record<string, any>): React.ReactElement;

export function Modal(props: Record<string, any>): React.ReactElement | null;
export function Drawer(props: Record<string, any>): React.ReactElement | null;
export function StatusBanner(props: Record<string, any>): React.ReactElement | null;
export function SyncStatusPill(props: Record<string, any>): React.ReactElement | null;

export function activateFocusTrap(options: Record<string, any>): (() => void) | undefined;
export function useFocusTrap(options: {
  isActive?: boolean;
  containerRef: React.RefObject<HTMLElement | null>;
  onClose?: () => void;
  initialFocusRef?: React.RefObject<HTMLElement | null> | null;
  returnFocus?: boolean;
  closeOnEsc?: boolean;
}): void;
export function useHaptics(): {
  isSupported: boolean;
  tick: () => boolean;
  tap: () => boolean;
  success: () => boolean;
  pattern: (pat?: number | number[]) => boolean;
};
export function isReducedMotionPreferred(): boolean;
export function triggerHaptic(pattern?: number | number[]): boolean;
export function useWakeLock(enabled?: boolean): {
  isSupported: boolean;
  isLocked: boolean;
  request: () => Promise<boolean>;
  release: () => Promise<void>;
};
