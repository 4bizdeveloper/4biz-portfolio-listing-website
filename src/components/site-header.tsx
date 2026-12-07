import Link from "next/link";
import Image from "next/image";
import { currentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/actions";
import { ResponsiveMenu } from "@/components/responsive-menu";

export async function SiteHeader() {
  const user = await currentUser();
  const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "4biz";
  return <header className="site-header"><div className="container header-row"><Link className="brand" href="/" aria-label={appName + " home"}><Image className="brand-logo" src="/4biz-logo.png" alt="" width={40} height={32} priority />{appName}</Link><nav className="nav desktop-nav" aria-label="Main navigation"><Link href="/directory">Explore</Link><Link href="/pricing">Pricing</Link><Link href="/dashboard/new">List your business</Link></nav><div className="nav-actions desktop-actions">{user ? <><Link className="btn secondary small" href={user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard"}>Dashboard</Link><form action={logoutAction}><button className="btn small" type="submit">Sign out</button></form></> : <><Link className="btn secondary small" href="/login">Sign in</Link><Link className="btn small" href="/signup">Get listed</Link></>}</div><ResponsiveMenu><nav className="mobile-nav-links" aria-label="Mobile navigation"><Link href="/directory">Explore directory</Link><Link href="/pricing">Pricing</Link><Link href="/dashboard/new">List your business</Link>{user ? <><Link href={user.role === "SUPER_ADMIN" ? "/admin" : "/dashboard"}>Dashboard</Link><form action={logoutAction}><button className="btn secondary small" type="submit">Sign out</button></form></> : <><Link href="/login">Sign in</Link><Link className="btn small" href="/signup">Get listed</Link></>}</nav></ResponsiveMenu></div></header>;
}
