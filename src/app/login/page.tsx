import Link from "next/link";
import { loginAction } from "@/lib/actions";
type Props = { searchParams: Promise<{ error?: string }> };
export default async function LoginPage({ searchParams }: Props) {
  const { error } = await searchParams;
  return <main className="container auth-wrap"><section className="auth-card"><span className="eyebrow">Welcome back</span><h1>Good to see you.</h1><p>Sign in to manage your business or pick up where you left off.</p>{error && <div className="alert" role="alert">{error}</div>}<form action={loginAction}><div className="field"><label htmlFor="identifier">Email, phone or username</label><input id="identifier" name="identifier" autoComplete="username" required /></div><div className="field"><label htmlFor="password">Password</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div><button className="btn" type="submit" style={{ width: "100%" }}>Continue to verification</button></form><div style={{ textAlign: "center", margin: "14px 0" }}><span className="small-copy">or</span></div><a className="btn secondary" href="/api/auth/google" style={{ width: "100%" }}>Continue with Google</a><p className="auth-foot">New to Neighbourhood? <Link className="text-link" href="/signup">Create an account</Link></p></section></main>;
}
