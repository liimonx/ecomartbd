"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight, House, List, SidebarSimple, SignOut, X } from "@phosphor-icons/react";
import { Brand } from "@/components/Brand";
import { useSession } from "@/components/Session";
import { icons } from "@/components/icons";
import { storefront } from "@/lib/api";
import { permitted, sectionPath, sections } from "@/lib/access";

export default function Dashboard({children}: {children: React.ReactNode}) {
  const { user, signOut } = useSession();
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => { drawer.current?.close(); }, [path]);
  if (!user) return null;
  const links = permitted(user);
  const denied = sections.some(s => s.path === sectionPath(path) && !links.includes(s));
  const navigation = <>
    <Brand/>
    <nav aria-label="Workspace">
      <Link href="/" aria-current={path === "/" ? "page" : undefined}><House/>Overview</Link>
      {links.map(({path: href, name}) => {
        const Icon = icons[href];
        return <Link key={href} href={href} aria-current={sectionPath(path) === href ? "page" : undefined}
          onClick={() => drawer.current?.close()}><Icon/>{name}</Link>;
      })}
    </nav>
    <a href={storefront}>Visit storefront <ArrowUpRight/></a>
  </>;
  return <div className="workspace">
    <a className="skip" href="#content">Skip to content</a>
    <aside hidden={collapsed}>{navigation}</aside>
    <dialog className="drawer" ref={drawer} aria-label="Navigation">
      <button aria-label="Close menu" onClick={() => drawer.current?.close()}><X/></button>{navigation}
    </dialog>
    <div className="body">
      <header>
        <button className="desktop" aria-label="Toggle sidebar" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><SidebarSimple/></button>
        <button className="mobile" aria-label="Open menu" onClick={() => drawer.current?.showModal()}><List/></button>
        <div className="account">{user.name}<small>{user.role}</small></div>
        <button onClick={signOut}><SignOut/>Sign out</button>
      </header>
      <main id="content" tabIndex={-1}>
        {denied ? <><h1>Access denied</h1><p>Your role does not include this page.</p>
          <Link href="/">Return to workspace</Link></> : children}
      </main>
    </div>
  </div>;
}
