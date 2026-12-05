export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type Profile = {
  id: string; full_name: string; age: number | null; mobile: string;
  email: string; college_name: string; course: string; created_at: string; updated_at: string;
};
type Domain = { id: string; name: string; slug: string; active: boolean; created_at: string };
type Package = { id: string; months: number; price_inr: number; active: boolean; updated_at: string };
type Enrollment = {
  id: string; user_id: string; domain_id: string; duration_months: number; amount_inr: number;
  status: string; starts_at: string | null; ends_at: string | null; activated_at: string | null;
  completed_at: string | null; tasks_required_count: number; tasks_assigned_count: number;
  task_assignment_complete: boolean; task_assignment_note: string | null; created_at: string; updated_at: string;
};
type Payment = {
  id: string; enrollment_id: string; user_id: string; order_id: string; cf_payment_id: string | null;
  amount_inr: number; currency: string; status: string; payment_session_id: string | null;
  paid_at: string | null; webhook_payload: Json | null; created_at: string; updated_at: string;
};
type TaskTemplate = { id: string; domain_id: string; title: string; description: string; storage_path: string; sort_order: number; active: boolean; created_at: string };
type AssignedTask = {
  id: string; enrollment_id: string; task_template_id: string; status: string;
  submission_path: string | null; submission_note: string | null; assigned_at: string;
  submitted_at: string | null; reviewed_at: string | null;
};
type Document = {
  id: string; enrollment_id: string; doc_type: string; status: string; storage_path: string | null;
  certificate_id: string | null; issued_at: string | null; issued_by: string | null;
  created_at: string; updated_at: string;
};
type TrainingResource = {
  id: string; title: string; description: string; domain_id: string | null;
  video_url: string | null; storage_path: string | null; active: boolean; created_at: string;
};
type UserRole = { id: string; user_id: string; role: string; created_at: string };

export type Database = {
  __InternalSupabase: { PostgrestVersion: "17.1" };
  public: {
    Tables: {
      profiles: Table<Profile, Partial<Profile> & { id: string }, Partial<Profile>>;
      user_roles: Table<UserRole, Partial<UserRole> & { user_id: string }, Partial<UserRole>>;
      internship_domains: Table<Domain, Partial<Domain> & { name: string; slug: string }, Partial<Domain>>;
      internship_packages: Table<Package, Partial<Package> & { months: number; price_inr: number }, Partial<Package>>;
      enrollments: Table<Enrollment, Partial<Enrollment> & { user_id: string; domain_id: string; duration_months: number; amount_inr: number }, Partial<Enrollment>>;
      payments: Table<Payment, Partial<Payment> & { enrollment_id: string; user_id: string; order_id: string; amount_inr: number }, Partial<Payment>>;
      task_templates: Table<TaskTemplate, Partial<TaskTemplate> & { domain_id: string; title: string; storage_path: string }, Partial<TaskTemplate>>;
      assigned_tasks: Table<AssignedTask, Partial<AssignedTask> & { enrollment_id: string; task_template_id: string }, Partial<AssignedTask>>;
      documents: Table<Document, Partial<Document> & { enrollment_id: string; doc_type: string }, Partial<Document>>;
      training_resources: Table<TrainingResource, Partial<TrainingResource> & { title: string }, Partial<TrainingResource>>;
    };
    Views: Record<string, never>;
    Functions: {
      admin_backfill_domain_tasks: { Args: { _domain_id: string }; Returns: number };
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;
type DefaultSchema = DatabaseWithoutInternals[Extract<keyof DatabaseWithoutInternals, "public">];

export type Tables<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Insert"];
export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> = DefaultSchema["Tables"][T]["Update"];
export type Enums<T extends keyof DefaultSchema["Enums"]> = DefaultSchema["Enums"][T];
export type CompositeTypes<T extends keyof DefaultSchema["CompositeTypes"]> = DefaultSchema["CompositeTypes"][T];

export const Constants = { public: { Enums: {} } } as const;
