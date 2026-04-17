import type { UserRole, NavItem } from '@/types';

export const navigationItems: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'overview',
    path: '/',
    roles: ['admin', 'soc', 'user'],
  },
  {
    id: 'logs',
    label: 'Log Scanning',
    icon: 'logs',
    path: '/logs',
    roles: ['admin', 'soc', 'user'],
  },
  {
    id: 'audit',
    label: 'Code Auditor',
    icon: 'scanner',
    path: '/audit',
    roles: ['admin', 'soc', 'user'],
  },
  {
    id: 'chat',
    label: 'Security Chat',
    icon: 'alerts',
    path: '/chat',
    roles: ['admin', 'soc', 'user'],
  },
  {
    id: 'fetch-logs',
    label: 'Backend Logs',
    icon: 'server',
    path: '/fetch-logs',
    roles: ['admin', 'soc', 'user'],
  },
];

export function getNavItemsForRole(role: UserRole): NavItem[] {
  return navigationItems.filter((item) => item.roles.includes(role));
}