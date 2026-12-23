/** LNB: `getMenuItemsByRole` 결과를 Ant Design Menu로 렌더링. 헤더는 상단 고정. */

import { Layout, Menu, type MenuProps } from 'antd'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate, useLocation } from 'react-router-dom'
import { useState, useMemo, useCallback, type CSSProperties } from 'react'
import { useAuthStore } from '@/features/auth/model/auth-store'
import { useMarkDashboardShortcutRead } from '@/features/dashboard/hooks/use-mark-dashboard-shortcut-read'
import { ADMIN_INQUIRIES_PATH } from '@/features/posts/lib/inquiry-detail-link'
import { invalidateQueriesForMemberManagementNavigation } from '@/features/user/api/invalidate-member-management-navigation-queries'
import { getMenuItemsByRole } from '@/shared/config/menu-config'
import {
  isPrefetchableProgramListHref,
  prefetchProgramListChunk,
} from '@/pages/programs/prefetch-program-list-chunks'
import { memberListHref, normalizeMemberListKind } from '@/shared/config/member-list-kinds'
import {
  canAdminAction,
  isPermissionRequestsPath,
  isMemberPermissionSettingsPath,
  isSecurityLogPath,
  isSettlementItemSettingsPath,
  isTemplateManagementPath,
  showAdminAccessDeniedAlert,
} from '@/shared/lib/admin-role-policy'
import { useSessionAdminRoleCode } from '@/shared/lib/use-session-admin-role-code'
import { MenuDropdownChevronIcon } from '@/shared/ui/icons'
import './sidebar.css'
import { Header } from './header'
import { collectMenuRouteKeys, resolveSidebarSelectedKey } from './sidebar-selected-key'
import { canAccessAccountPayments, isAccountPaymentsPath } from '@/shared/lib/account-payments-access'

const { Sider } = Layout

type SidebarMenuItem = NonNullable<MenuProps['items']>[number]

function withProgramListChunkPrefetch(items: SidebarMenuItem[] | undefined): SidebarMenuItem[] | undefined {
  if (!items) return items
  return items.map(item => {
    if (!item || !('key' in item) || item.key == null) return item
    const key = String(item.key)
    const children =
      'children' in item && item.children
        ? withProgramListChunkPrefetch(item.children as SidebarMenuItem[])
        : undefined
    const next = children ? { ...item, children } : item
    if (!isPrefetchableProgramListHref(key) || !('label' in next)) return next
    const label = next.label
    return {
      ...next,
      label: (
        <span
          onMouseEnter={() => prefetchProgramListChunk(key)}
          onFocus={() => prefetchProgramListChunk(key)}
        >
          {label}
        </span>
      ),
    }
  })
}

export function Sidebar() {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const markShortcutRead = useMarkDashboardShortcutRead()
  const { user } = useAuthStore()
  const roleCode = useSessionAdminRoleCode()

  const menuItems = useMemo(() => {
    return withProgramListChunkPrefetch(getMenuItemsByRole(user?.role || null, user))
  }, [user?.role, user])

  const menuRouteKeys = useMemo(() => collectMenuRouteKeys(menuItems), [menuItems])

  /**
   * 현재 경로가 속한 그룹 키 목록을 문자열로 만든다.
   * 같은 그룹 안에서 경로만 바뀔 때(목록 → 상세 등)는 값이 같아 그룹을 다시 펼치지 않는다.
   */
  const routeOpenKeysSignature = useMemo(() => {
    const path = location.pathname
    const keys: string[] = []

    // ADMIN: 프로그램 관리 그룹 (/programs/education, /programs/:id 등)
    const isGeminiProgramScope =
      user?.role === 'ADMIN' && path.startsWith('/programs/gemini')
    const isProgramMgmt =
      user?.role === 'ADMIN' &&
      (path.startsWith('/programs') || isGeminiProgramScope)
    if (isProgramMgmt) {
      keys.push('programs-group')
    }

    if (isGeminiProgramScope) {
      keys.push('gemini-program-group')
    }

    if (user?.role === 'ADMIN' && path.startsWith('/message-management')) {
      keys.push('message-management-group')
    }

    if (
      user?.role === 'ADMIN' &&
      (path.startsWith('/users/list') ||
        path.startsWith('/instructors') ||
        path.startsWith('/admin/members') ||
        path.startsWith('/admin/settings/permissions') ||
        path.startsWith('/admin/settings/program-manager-permissions') ||
        path.startsWith('/admin/permission-requests'))
    ) {
      keys.push('members-group')
      // 회원 목록(2뎁스) 아래 3뎁스 — `member-list-group` 없으면 네비 후 서브메뉴가 닫힘
      if (
        path.startsWith('/users/list') ||
        path.startsWith('/instructors') ||
        path.startsWith('/admin/members')
      ) {
        keys.push('member-list-group')
      }
      if (
        path.startsWith('/admin/settings/permissions') ||
        path.startsWith('/admin/settings/program-manager-permissions') ||
        path.startsWith('/admin/permission-requests')
      ) {
        keys.push('member-permissions-group')
      }
    }

    if (user?.role === 'ADMIN' && (path.startsWith('/admin/posts') || path.startsWith('/posts'))) {
      keys.push('posts-group')
    }

    if (user?.role === 'ADMIN' && path.startsWith('/logs')) {
      keys.push('logs-group')
    }

    if (user?.role === 'ADMIN' && path.startsWith('/admin/notifications')) {
      keys.push('notification-messages-group')
    }

    if (path.startsWith('/settlement-management')) {
      keys.push('settlement-management-group')
    }

    return keys.join('|')
  }, [location.pathname, user?.role])

  const openKeys = useMemo(
    () => (routeOpenKeysSignature ? routeOpenKeysSignature.split('|') : []),
    [routeOpenKeysSignature]
  )

  const [controlledOpenKeys, setControlledOpenKeys] = useState<string[]>(openKeys)
  const [appliedRouteOpenKeys, setAppliedRouteOpenKeys] = useState<string[]>(openKeys)

  /**
   * 다른 메뉴 그룹으로 진입할 때만 해당 그룹을 열어 준다(렌더 중 상태 보정 — effect 없이).
   * 사용자가 펼쳐 둔 다른 그룹은 자동으로 닫지 않고, 사용자가 접은 현재 그룹은 같은 그룹 안에서 이동해도 다시 펼치지 않는다.
   */
  if (appliedRouteOpenKeys !== openKeys) {
    setAppliedRouteOpenKeys(openKeys)
    setControlledOpenKeys(prev => {
      const merged = new Set(prev)
      for (const key of openKeys) merged.add(key)
      return [...merged]
    })
  }

  const selectedKeys = useMemo(() => {
    const path = location.pathname

    if (user?.role === 'ADMIN' && path === '/users/list') {
      const kind = normalizeMemberListKind(new URLSearchParams(location.search).get('kind'))
      return [memberListHref(kind)]
    }

    if (user?.role === 'ADMIN' && path.startsWith('/instructors')) {
      return [memberListHref('instructors')]
    }

    // ADMIN: 프로그램 상세·수정 URL에서도 일반 프로그램 LNB 키로 하이라이트
    const programsReserved = [
      'my',
      'favorites',
      'volunteer',
      'general',
      'company-school',
      'trained-teachers',
      'ujat',
      'gemini',
      'education',
      'economy-education',
      'new',
      'satisfaction',
    ]
    if (user?.role === 'ADMIN' && path.startsWith('/programs/')) {
      const rest = path.slice('/programs/'.length)
      const segments = rest.split('/').filter(Boolean)
      const firstSegment = segments[0]
      if (firstSegment && !programsReserved.includes(firstSegment)) {
        return ['/programs/general']
      }
    }

    if (user?.role === 'ADMIN' && path.startsWith('/templates/')) {
      if (path.startsWith('/templates/form-management')) {
        return ['/templates/form-management']
      }
    }

    // ADMIN: 게시글 관리 — 상세 URL에서도 목록 메뉴 키로 하이라이트
    if (user?.role === 'ADMIN' && path.startsWith('/admin/posts/notices')) {
      return ['/admin/posts/notices']
    }
    if (user?.role === 'ADMIN' && path.startsWith('/admin/posts/faq')) {
      return ['/admin/posts/faq']
    }

    // 메뉴에 없는 하위 경로(예: /programs/general/enrollment) → 가장 가까운 메뉴 키로 하이라이트
    return [resolveSidebarSelectedKey(path, menuRouteKeys)]
  }, [location.pathname, location.search, user?.role, menuRouteKeys])

  const sidebarWidth = 'var(--sidebar-width)'
  const sidebarChrome: CSSProperties = {
    background: 'var(--color-sidebar-bg)',
    color: 'var(--color-sidebar-text)',
  }

  const expandIcon = useCallback(
    ({ isOpen }: { isOpen?: boolean }) => <MenuDropdownChevronIcon open={!!isOpen} />,
    []
  )

  return (
    <Sider width={sidebarWidth} className="sidebar-container" style={sidebarChrome}>
      <Header />
      <div className="sidebar-menu-wrapper" style={sidebarChrome}>
        <Menu
          mode="inline"
          selectedKeys={selectedKeys}
          openKeys={controlledOpenKeys}
          onOpenChange={setControlledOpenKeys}
          className="sidebar-menu"
          style={sidebarChrome}
          items={menuItems}
          expandIcon={expandIcon}
          onClick={({ key }) => {
            if (typeof key !== 'string' || !key.startsWith('/')) return
            if (
              isSecurityLogPath(key) &&
              !canAdminAction({ roleCode, action: 'view', screen: 'security-logs' })
            ) {
              showAdminAccessDeniedAlert()
              return
            }
            if (
              isMemberPermissionSettingsPath(key) &&
              !canAdminAction({ roleCode, action: 'view', screen: 'permission-settings' })
            ) {
              showAdminAccessDeniedAlert()
              return
            }
            if (
              isPermissionRequestsPath(key) &&
              !canAdminAction({ roleCode, action: 'view', screen: 'admin-permission-approval' })
            ) {
              showAdminAccessDeniedAlert()
              return
            }
            if (
              isTemplateManagementPath(key) &&
              !canAdminAction({ roleCode, action: 'view', screen: 'template-management' })
            ) {
              showAdminAccessDeniedAlert()
              return
            }
            if (
              isSettlementItemSettingsPath(key) &&
              !canAdminAction({ roleCode, action: 'view', screen: 'settlement-item-settings' })
            ) {
              showAdminAccessDeniedAlert()
              return
            }
            // 계좌 지급 확인: Master·Accounting Manager만. 메뉴는 노출하고 클릭 시 안내.
            if (isAccountPaymentsPath(key) && !canAccessAccountPayments(user)) {
              showAdminAccessDeniedAlert()
              return
            }
            navigate(key)
            // 문의 관리는 LNB로 들어와도 바로가기 신규 숫자를 확인 처리한다 (알림·위젯 진입은 제외)
            if (key === ADMIN_INQUIRIES_PATH) markShortcutRead('inquiries')
            invalidateQueriesForMemberManagementNavigation(queryClient, key)
          }}
        />
      </div>
    </Sider>
  )
}
