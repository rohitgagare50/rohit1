import { useCallback, useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertCircle, ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Download, FileText, GraduationCap, LogOut, RefreshCw, Upload, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { beginEnrollmentPayment } from "@/lib/enrollment-payment";
import { SiteLayout } from "@/components/site-layout";
import { TRACKED_DOCUMENTS } from "@/lib/internship-catalog";

export const Route = createFileRoute("/dashboard")({ head: () => ({ meta: [{ title: "Student Dashboard | Inskillo Technologies" }] }), component: StudentDashboard });

const documentLabels: Record<string, string> = { offer_letter: "Offer Letter", lor: "Letter of Recommendation (LOR)", internship_certificate: "Internship Certificate" };
const statusStyles: Record<string, string> = { active: "bg-green-100 text-green-800", paid: "bg-green-100 text-green-800", pending_payment: "bg-amber-100 text-amber-800", pending: "bg-amber-100 text-amber-800", submitted: "bg-blue-100 text-blue-800", under_review: "bg-violet-100 text-violet-800", approved: "bg-green-100 text-green-800", rejected: "bg-red-100 text-red-800", issued: "bg-green-100 text-green-800", not_applicable: "bg-slate-100 text-slate-600" };
function Status({ value }: { value: string }) { return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[value] ?? "bg-slate-100 text-slate-700"}`}>{value.replaceAll("_", " ")}</span>; }

function StudentDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true); const [message, setMessage] = useState(""); const [user, setUser] = useState<any>(null); const [profile, setProfile] = useState<any>(null); const [enrollments, setEnrollments] = useState<any[]>([]); const [tasks, setTasks] = useState<any[]>([]); const [documents, setDocuments] = useState<any[]>([]); const [training, setTraining] = useState<any[]>([]); const [refreshing, setRefreshing] = useState(false); const [uploadingTask, setUploadingTask] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setMessage("");
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) { await navigate({ to: "/login" }); return; }
      setUser(authData.user);
      const db = supabase as any;
      const [profileRes, enrollmentRes, trainingRes] = await Promise.all([
        db.from("profiles").select("*").eq("id", authData.user.id).maybeSingle(),
        db.from("enrollments").select("*, internship_domains(name,slug)").eq("user_id", authData.user.id).order("created_at", { ascending: false }),
        db.from("training_resources").select("*").eq("active", true).order("created_at", { ascending: false }),
      ]);
      if (profileRes.error) throw profileRes.error;
      setProfile(profileRes.data);
      if (enrollmentRes.error) throw enrollmentRes.error;
      const loadedEnrollments = enrollmentRes.data ?? [];
      setEnrollments(loadedEnrollments);
      setTraining(trainingRes.data ?? []);
      const activeEnrollment = loadedEnrollments.find((item: any) => item.status === "active") ?? loadedEnrollments[0];
      if (activeEnrollment) {
        const [taskRes, docsRes] = await Promise.all([
          db.from("assigned_tasks").select("*, task_templates(title,description,storage_path,domain_id)").eq("enrollment_id", activeEnrollment.id).order("assigned_at"),
          db.from("documents").select("*").eq("enrollment_id", activeEnrollment.id),
        ]);
        if (taskRes.error) throw taskRes.error;
        if (docsRes.error) throw docsRes.error;
        setTasks(taskRes.data ?? []); setDocuments(docsRes.data ?? []);
      } else { setTasks([]); setDocuments([]); }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to load your dashboard. Check the database setup."); }
    finally { setLoading(false); setRefreshing(false); }
  }, [navigate]);

  useEffect(() => { void loadData(); }, [loadData]);
  const activeEnrollment = enrollments.find((item) => item.status === "active") ?? enrollments[0];

  async function signOut() { await supabase.auth.signOut(); await navigate({ to: "/" }); }
  async function continuePayment() {
    if (!user) return;
    setRefreshing(true); setMessage("");
    try {
      const meta = user.user_metadata ?? {};
      const pendingEnrollment = enrollments.find((item: any) => item.status === "pending_payment");
      const domainSlug = pendingEnrollment?.internship_domains?.slug ?? meta.selected_domain_slug;
      const months = Number(pendingEnrollment?.duration_months ?? meta.selected_duration_months ?? 1);
      if (!domainSlug) throw new Error("No pending internship application was found. Please apply again from the Internships page.");
      await beginEnrollmentPayment({
        domainSlug,
        months,
        enrollmentId: pendingEnrollment?.id ?? null,
        profile: { full_name: profile?.full_name ?? meta.full_name ?? "", age: profile?.age ?? meta.age ?? null, mobile: profile?.mobile ?? meta.mobile ?? "", email: user.email, college_name: profile?.college_name ?? meta.college_name ?? "", course: profile?.course ?? meta.course ?? "" },
      });
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not start payment."); }
    finally { setRefreshing(false); }
  }

  async function downloadPrivateFile(path: string, filename?: string) {
    const { data, error } = await supabase.storage.from("internship-files").createSignedUrl(path, 300, { download: filename ?? true });
    if (error) { setMessage(error.message); return; }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function submitTask(task: any, file?: File) {
    if (!file || !user || !activeEnrollment) return;
    if (file.size > 15 * 1024 * 1024) { setMessage("Maximum submission size is 15 MB."); return; }
    setUploadingTask(task.id); setMessage("");
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `submissions/${user.id}/${activeEnrollment.id}/${task.id}/${crypto.randomUUID()}-${safeName}`;
      const { error: uploadError } = await supabase.storage.from("internship-files").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
      if (uploadError) throw uploadError;
      const { error: updateError } = await (supabase as any).from("assigned_tasks").update({ status: "submitted", submission_path: path, submitted_at: new Date().toISOString() }).eq("id", task.id);
      if (updateError) throw updateError;
      await loadData();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Task submission failed."); }
    finally { setUploadingTask(null); }
  }

  const timeline = [
    { label: "Registration completed", done: Boolean(profile) },
    { label: "Payment successful", done: activeEnrollment?.status === "active" || activeEnrollment?.status === "completed" },
    { label: "Internship activated", done: activeEnrollment?.status === "active" || activeEnrollment?.status === "completed" },
    { label: "Offer Letter", done: documents.some((doc) => doc.doc_type === "offer_letter" && doc.status === "issued") },
    { label: "Tasks assigned", done: tasks.length > 0 && tasks.length >= (activeEnrollment?.tasks_required_count ?? tasks.length) },
    { label: "Task submissions", done: tasks.length > 0 && tasks.length >= (activeEnrollment?.tasks_required_count ?? tasks.length) && tasks.every((task) => ["submitted", "under_review", "approved"].includes(task.status)) },
    { label: "Admin review", done: tasks.length > 0 && tasks.length >= (activeEnrollment?.tasks_required_count ?? tasks.length) && tasks.every((task) => ["approved", "rejected"].includes(task.status)) },
    { label: "Internship completed", done: activeEnrollment?.status === "completed" },
    { label: "LOR issued", done: documents.some((doc) => doc.doc_type === "lor" && doc.status === "issued") },
    { label: "Internship Certificate issued", done: documents.some((doc) => doc.doc_type === "internship_certificate" && doc.status === "issued") },
  ];

  if (loading) return <SiteLayout><div className="mx-auto max-w-6xl px-4 py-16 text-sm text-muted-foreground">Loading your student dashboard...</div></SiteLayout>;
  return <SiteLayout><section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 md:py-12">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm font-semibold text-primary">STUDENT PORTAL</p><h1 className="mt-1 text-3xl font-extrabold text-brand-navy">Welcome, {profile?.full_name ?? user?.user_metadata?.full_name ?? "Student"}</h1><p className="mt-1 text-sm text-muted-foreground">Your internship, tasks and documents in one place.</p></div><div className="flex gap-2"><Button variant="outline" size="sm" onClick={()=>{setRefreshing(true); void loadData();}} disabled={refreshing}><RefreshCw className="size-4"/> Refresh</Button><Button variant="outline" size="sm" onClick={signOut}><LogOut className="size-4"/> Logout</Button></div></div>
    {message && <div role="alert" className="mt-5 flex items-start gap-2 rounded-xl bg-amber-50 p-4 text-sm text-amber-900"><AlertCircle className="mt-0.5 size-4 shrink-0"/>{message}</div>}
    {!activeEnrollment ? <div className="mt-8 rounded-2xl border border-orange-200 bg-orange-50 p-6"><h2 className="text-xl font-bold text-brand-navy">Complete your internship enrollment</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">Your account is ready. Continue to payment to activate your selected internship.</p><Button onClick={continuePayment} disabled={refreshing} className="mt-5">{refreshing ? "Preparing checkout..." : "Continue to payment"} <ArrowRight/></Button></div> : <>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><StatCard label="Internship domain" value={activeEnrollment.internship_domains?.name ?? "—"} icon={<GraduationCap/>}/><StatCard label="Duration" value={`${activeEnrollment.duration_months ?? activeEnrollment.months ?? "—"} months`} icon={<CalendarDays/>}/><StatCard label="Payment" value={activeEnrollment.status === "active" ? "Successful" : activeEnrollment.status.replaceAll("_", " ")} icon={<CheckCircle2/>}/><StatCard label="Assigned tasks" value={`${tasks.length} / ${activeEnrollment.tasks_required_count ?? "—"}`} icon={<ClipboardList/>}/></div>
      {activeEnrollment.status !== "active" && activeEnrollment.status !== "completed" && <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="font-semibold text-amber-900">Payment is not yet verified</p><p className="mt-1 text-sm text-amber-800">Your internship and private task files will unlock after Cashfree confirms payment.</p><Button onClick={continuePayment} disabled={refreshing} className="mt-3">Continue payment <ArrowRight/></Button></div>}
      <div className="mt-7 grid gap-6 lg:grid-cols-[1.2fr_.8fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-brand-navy">Internship tracking</h2><p className="mt-1 text-sm text-muted-foreground">Follow each stage of your internship.</p></div><Status value={activeEnrollment.status}/></div><div className="mt-6 grid gap-0 sm:grid-cols-2">{timeline.map((item,index)=><div key={item.label} className="flex items-start gap-3 border-l-2 border-slate-200 py-2 pl-4"><span className={`-ml-[22px] mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${item.done?"bg-green-500":"bg-slate-300"}`}>{item.done && <CheckCircle2 className="size-3 text-white"/>}</span><div className="pb-2"><p className={`text-sm font-semibold ${item.done?"text-brand-navy":"text-muted-foreground"}`}>{index+1}. {item.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.done?"Completed":"Pending"}</p></div></div>)}</div></section>
          <section className="rounded-2xl border border-border bg-white p-5 sm:p-6"><div className="flex items-center gap-2"><ClipboardList className="size-5 text-primary"/><h2 className="text-xl font-bold text-brand-navy">My tasks</h2></div><p className="mt-1 text-sm text-muted-foreground">Download each task PDF and upload your completed work.</p>{activeEnrollment.tasks_assigned_count < activeEnrollment.tasks_required_count && <div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">Only {activeEnrollment.tasks_assigned_count} of {activeEnrollment.tasks_required_count} required tasks are currently assigned. The admin needs to finish configuring the remaining tasks for this domain. Your existing task is still available below.</div>}<div className="mt-4 space-y-3">{tasks.length===0?<p className="rounded-lg bg-slate-50 p-4 text-sm text-muted-foreground">Tasks will appear here after your payment is verified and tasks are configured for your domain.</p>:tasks.map((task,index)=><div key={task.id} className="rounded-xl border border-border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold text-primary">TASK {index+1}</p><h3 className="mt-1 font-bold text-brand-navy">{task.task_templates?.title ?? "Internship task"}</h3><p className="mt-1 max-w-xl text-sm text-muted-foreground">{task.task_templates?.description ?? "Download the PDF for full task instructions."}</p></div><Status value={task.status}/></div><div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>downloadPrivateFile(task.task_templates.storage_path, `${task.task_templates.title}.pdf`)} disabled={!task.task_templates?.storage_path}><Download className="size-4"/> Download PDF</Button>{task.submission_path && <Button size="sm" variant="outline" onClick={()=>downloadPrivateFile(task.submission_path)}><FileText className="size-4"/> View submission</Button>}</div>{!["approved","under_review"].includes(task.status) && <div className="mt-4 border-t border-border pt-3"><Label htmlFor={`task-file-${task.id}`} className="text-xs">Upload completed task (PDF, DOCX, ZIP or image; max 15 MB)</Label><Input id={`task-file-${task.id}`} className="mt-2" type="file" accept=".pdf,.doc,.docx,.zip,.png,.jpg,.jpeg" disabled={uploadingTask===task.id || activeEnrollment.status!=="active"} onChange={(e)=>{const file=e.currentTarget.files?.[0]; if(file) void submitTask(task,file); e.currentTarget.value="";}} />{uploadingTask===task.id && <p className="mt-2 text-xs text-primary">Uploading submission...</p>}</div>}</div>)}</div></section>
        </div>
        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-white p-5"><div className="flex items-center gap-2"><FileText className="size-5 text-primary"/><h2 className="text-lg font-bold text-brand-navy">My documents</h2></div><div className="mt-4 space-y-3">{TRACKED_DOCUMENTS.map((doc)=>{const item=documents.find((d)=>d.doc_type===doc.key);return <div key={doc.key} className="rounded-xl bg-slate-50 p-3"><div className="flex items-start justify-between gap-2"><p className="text-sm font-semibold text-brand-navy">{doc.label}</p><Status value={item?.status ?? "pending"}/></div>{item?.certificate_id && <p className="mt-1 text-xs text-muted-foreground">Certificate ID: {item.certificate_id}</p>}{item?.status==="issued" && item.storage_path && <Button variant="link" size="sm" className="mt-2 h-auto px-0" onClick={()=>downloadPrivateFile(item.storage_path, `${doc.key}.pdf`)}><Download className="size-3"/> Download document</Button>}</div>;})}</div><p className="mt-3 text-xs leading-5 text-muted-foreground">Documents are uploaded and issued manually by the admin.</p></section>
          <section className="rounded-2xl border border-border bg-white p-5"><div className="flex items-center gap-2"><BookOpen className="size-5 text-primary"/><h2 className="text-lg font-bold text-brand-navy">Training section</h2></div><div className="mt-4 space-y-3">{training.length===0?<p className="text-sm text-muted-foreground">Training materials will appear here when added by admin.</p>:training.map((item)=> <div key={item.id} className="rounded-xl bg-slate-50 p-3"><p className="font-semibold text-brand-navy">{item.title}</p>{item.description && <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>}{item.video_url && <a className="mt-2 inline-flex text-sm font-semibold text-primary" href={item.video_url} target="_blank" rel="noreferrer">Open training <ArrowRight className="ml-1 size-4"/></a>}{item.storage_path && <Button size="sm" variant="link" className="mt-1 h-auto px-0" onClick={()=>downloadPrivateFile(item.storage_path)}><Download className="size-3"/> Download resource</Button>}</div>)}</div></section>
          <section className="rounded-2xl border border-border bg-white p-5"><div className="flex items-center gap-2"><UserRound className="size-5 text-primary"/><h2 className="text-lg font-bold text-brand-navy">Profile</h2></div><div className="mt-3 space-y-2 text-sm"><InfoRow label="Name" value={profile?.full_name}/><InfoRow label="Email" value={user?.email}/><InfoRow label="Mobile" value={profile?.mobile}/><InfoRow label="College" value={profile?.college_name}/><InfoRow label="Course" value={profile?.course}/></div></section>
        </div>
      </div>
    </>}
  </section></SiteLayout>;
}

function StatCard({label,value,icon}:{label:string;value:string;icon:React.ReactNode}) { return <div className="rounded-xl border border-border bg-white p-4"><div className="flex items-center justify-between text-primary">{icon}<span className="text-xs font-semibold text-muted-foreground">{label}</span></div><p className="mt-3 text-lg font-extrabold text-brand-navy">{value}</p></div>; }
function InfoRow({label,value}:{label:string;value?:string|null}) { return <div className="flex justify-between gap-3 border-b border-slate-100 pb-2"><span className="text-muted-foreground">{label}</span><span className="text-right font-medium text-brand-navy">{value || "—"}</span></div>; }
