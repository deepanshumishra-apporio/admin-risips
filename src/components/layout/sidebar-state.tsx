'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

const StorageKey = 'risips.sidebar.collapsed';

type SidebarState = {
  collapsed: boolean;
  toggle: () => void;
  /** Below 1024px the rail is hidden; the topbar's menu button opens it as a drawer over the page (PROD-ADM-022). */
  drawer: boolean;
  setDrawer: (open: boolean) => void;
  /** Quick search (Ctrl K), at every width. */
  search: boolean;
  setSearch: (open: boolean) => void;
};

const SidebarContext = createContext<SidebarState>({
  collapsed: false, toggle: () => {}, drawer: false, setDrawer: () => {}, search: false, setSearch: () => {},
});

export function useSidebar(): SidebarState {
  return useContext(SidebarContext);
}

/**
 * The rail's width is one number shared by the sidebar and the header block
 * above it, so it lives here and is published as a CSS variable rather than
 * threaded through both components.
 *
 * The preference is read after mount, not during render — reading storage while
 * rendering would make the server and client markup disagree.
 */
export function SidebarProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [search, setSearch] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(StorageKey) === 'true');
    } catch {
      // Private browsing or blocked storage: the default width is fine.
    }
  }, []);

  const toggle = useCallback((): void => {
    setCollapsed((current) => {
      const next = !current;

      try {
        window.localStorage.setItem(StorageKey, String(next));
      } catch {
        // Not being able to remember the choice must not break the toggle.
      }

      return next;
    });
  }, []);

  // Widening the window past the drawer's breakpoint shows the rail itself, so the drawer closes.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const onChange = (): void => {
      if (wide.matches) setDrawer(false);
    };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'b') {
        event.preventDefault();
        toggle();
      } else if (key === 'k') {
        event.preventDefault();
        setSearch((open) => !open);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle]);

  return (
    <SidebarContext.Provider value={{ collapsed, toggle, drawer, setDrawer, search, setSearch }}>
      <div style={{ ['--shell-sidebar' as string]: collapsed ? '60px' : '252px' }}>{children}</div>
    </SidebarContext.Provider>
  );
}
