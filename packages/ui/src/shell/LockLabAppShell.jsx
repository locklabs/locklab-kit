import React from 'react';
import LockLabNavbar from './LockLabNavbar.jsx';

export function LockLabAppShell({
  children,
  navbarProps = {},
  mainClassName = 'min-h-[calc(100vh-4rem)]',
  skipTargetId = 'main-content'
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <a
        href={`#${skipTargetId}`}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:btn-accent focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>
      <LockLabNavbar {...navbarProps} />
      <main id={skipTargetId} className={mainClassName}>
        {children}
      </main>
    </div>
  );
}

export default LockLabAppShell;
