"use client";

import { useState } from "react";

export function ResponsiveMenu({ children }: Readonly<{ children: React.ReactNode }>) {
  const [open, setOpen] = useState(false);

  return <div className="mobile-menu"><button className="menu-toggle" type="button" aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? "Close navigation menu" : "Open navigation menu"} onClick={() => setOpen((value) => !value)}><span /><span /><span /></button><div id="mobile-navigation" className={open ? "mobile-menu-panel is-open" : "mobile-menu-panel"} hidden={!open}>{children}</div></div>;
}
