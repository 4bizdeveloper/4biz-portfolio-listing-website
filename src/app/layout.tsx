import type { Metadata } from "next";
import localFont from "next/font/local";
import Link from "next/link";
import Image from "next/image";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";

const inter = localFont({ src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2", variable: "--font-inter", display: "swap", weight: "100 900" });
const jakarta = localFont({ src: "../../node_modules/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2", variable: "--font-jakarta", display: "swap", weight: "200 800" });
const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "4biz";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://4biz.com"),
  title: { default: appName + " — Discover trusted local businesses", template: "%s | " + appName },
  description: "Discover trusted local businesses and services on 4biz.com, or create a polished portfolio for your business.",
  applicationName: appName,
  icons: { icon: [{ url: "/favicon.png", type: "image/png", sizes: "48x48" }], shortcut: "/favicon.png", apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }] },
  openGraph: { type: "website", siteName: appName, title: appName + " — Discover trusted local businesses", description: "Find trusted local businesses and services, and connect with the people behind them." },
  twitter: { card: "summary_large_image", title: appName, description: "Find trusted local businesses and services on 4biz.com." },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className={inter.variable + " " + jakarta.variable}><body><SiteHeader />{children}<footer className="site-footer"><div className="container footer-row"><div><Link className="brand" href="/" aria-label={appName + " home"}><Image className="brand-logo" src="/4biz-logo.png" alt="" width={40} height={32} />{appName}</Link><p className="small-copy">A better way to find trusted local businesses and services.</p></div><nav className="footer-links" aria-label="Footer"><Link href="/directory">Directory</Link><Link href="/pricing">Pricing</Link><Link href="/dashboard">For businesses</Link></nav></div></footer></body></html>
}
