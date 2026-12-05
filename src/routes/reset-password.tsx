import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteLayout } from "@/components/site-layout";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({ component: ResetPasswordPage, head: () => ({ meta: [{ title: "Set New Password | Inskillo Technologies" }] }) });
function ResetPasswordPage() {
  const navigate=useNavigate(); const [password,setPassword]=useState(""); const [confirm,setConfirm]=useState(""); const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [loading,setLoading]=useState(false);
  async function submit(event:React.FormEvent<HTMLFormElement>){event.preventDefault();setMessage("");setError("");if(password.length<8){setError("Password must be at least 8 characters.");return;}if(password!==confirm){setError("Passwords do not match.");return;}setLoading(true);try{const {error:authError}=await supabase.auth.updateUser({password});if(authError)throw authError;setMessage("Your password has been updated. You can now log in.");setPassword("");setConfirm("");setTimeout(()=>void navigate({to:"/login"}),1500);}catch(e){setError(e instanceof Error?e.message:"Could not update password. Open the reset link again.");}finally{setLoading(false);}}
  return <SiteLayout><section className="mx-auto max-w-md px-4 py-14 sm:px-6 md:py-20"><div className="rounded-2xl border border-border bg-white p-8 shadow-sm"><div className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-primary"><LockKeyhole/></div><h1 className="mt-5 text-2xl font-extrabold text-brand-navy">Create a new password</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">Choose a new password for your student account.</p><form onSubmit={submit} className="mt-6 space-y-4"><div className="space-y-2"><Label htmlFor="password">New password</Label><Input id="password" type="password" minLength={8} required value={password} onChange={(e)=>setPassword(e.target.value)}/></div><div className="space-y-2"><Label htmlFor="confirm">Confirm password</Label><Input id="confirm" type="password" minLength={8} required value={confirm} onChange={(e)=>setConfirm(e.target.value)}/></div>{message&&<p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}{error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}<Button className="w-full" type="submit" disabled={loading}>{loading?"Updating...":"Update password"}</Button></form><Link to="/login" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary"><ArrowLeft className="size-4"/> Back to login</Link></div></section></SiteLayout>;
}
