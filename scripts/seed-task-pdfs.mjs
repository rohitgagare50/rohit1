import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
if (!url || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your git-ignored .env file.');
  process.exit(1);
}

const manifestPath = join(root, 'seed-assets', 'task-manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (!Array.isArray(manifest) || manifest.length !== 64) {
  throw new Error(`Expected exactly 64 individual assignment PDFs in the task manifest; found ${manifest?.length ?? 0}.`);
}

const client = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = 'internship-files';
const importedDomains = new Set();
let imported = 0;
let errors = 0;

for (const task of manifest) {
  try {
    const { data: domain, error: domainError } = await client
      .from('internship_domains')
      .select('id,name')
      .eq('slug', task.domain_slug)
      .single();
    if (domainError || !domain) throw new Error(`Domain ${task.domain_slug} is missing. Run the Supabase setup first.`);

    const localPath = join(root, 'seed-assets', 'tasks', task.domain_slug, task.filename);
    const bytes = await readFile(localPath);
    const { error: uploadError } = await client.storage.from(bucket).upload(task.storage_path, bytes, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (uploadError) throw uploadError;

    const { error: rowError } = await client.from('task_templates').upsert({
      domain_id: domain.id,
      title: task.title,
      description: task.description,
      storage_path: task.storage_path,
      sort_order: task.task_number,
      active: true,
    }, { onConflict: 'domain_id,title' });
    if (rowError) throw rowError;

    imported += 1;
    importedDomains.add(task.domain_slug);
    console.log(`Imported ${domain.name} / Task ${task.task_number}: ${task.title}`);
  } catch (error) {
    errors += 1;
    console.error(`FAILED ${task.domain_slug} / ${task.filename}: ${error.message}`);
  }
}

// Backfill active or completed paid enrollments after all domain assignments are uploaded.
for (const domainSlug of importedDomains) {
  const { data: domain, error: domainError } = await client
    .from('internship_domains').select('id,name').eq('slug', domainSlug).single();
  if (domainError || !domain) { errors += 1; console.error(domainError?.message ?? `Missing domain ${domainSlug}`); continue; }

  const { data: templates, error: templateError } = await client
    .from('task_templates').select('id,sort_order').eq('domain_id', domain.id).eq('active', true)
    .order('sort_order', { ascending: true });
  if (templateError) { errors += 1; console.error(templateError.message); continue; }

  const { data: enrollments, error: enrollmentError } = await client
    .from('enrollments').select('id,duration_months').eq('domain_id', domain.id).in('status', ['active', 'completed']);
  if (enrollmentError) { errors += 1; console.error(enrollmentError.message); continue; }

  for (const enrollment of enrollments ?? []) {
    const required = enrollment.duration_months === 1 ? 2 : enrollment.duration_months === 2 ? 3 : 4;
    const { data: assigned, error: assignedError } = await client
      .from('assigned_tasks').select('task_template_id').eq('enrollment_id', enrollment.id);
    if (assignedError) { errors += 1; console.error(assignedError.message); continue; }
    const assignedIds = new Set((assigned ?? []).map((row) => row.task_template_id));
    const missing = (templates ?? []).filter((template) => !assignedIds.has(template.id)).slice(0, Math.max(0, required - assignedIds.size));

    if (missing.length) {
      const { error } = await client.from('assigned_tasks').insert(
        missing.map((template) => ({ enrollment_id: enrollment.id, task_template_id: template.id, status: 'pending' })),
      );
      if (error) { errors += 1; console.error(`Assignment failed for ${enrollment.id}: ${error.message}`); continue; }
    }

    const { count, error: countError } = await client.from('assigned_tasks')
      .select('id', { count: 'exact', head: true }).eq('enrollment_id', enrollment.id);
    if (countError) { errors += 1; console.error(countError.message); continue; }
    const actual = count ?? assignedIds.size + missing.length;
    const note = actual < required
      ? `Only ${actual} of ${required} unique tasks are assigned. Upload more tasks for this domain.`
      : null;
    const { error: updateError } = await client.from('enrollments').update({
      tasks_required_count: required,
      tasks_assigned_count: actual,
      task_assignment_complete: actual >= required,
      task_assignment_note: note,
    }).eq('id', enrollment.id);
    if (updateError) { errors += 1; console.error(updateError.message); }
  }
}

console.log('\nTask import summary');
console.log(`Imported/updated: ${imported}/64 task PDFs across ${importedDomains.size}/16 domains.`);
console.log(`Errors: ${errors}`);
if (errors > 0) process.exitCode = 1;
