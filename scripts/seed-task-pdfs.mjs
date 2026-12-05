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

// The source pack has exactly one PDF per domain. Each PDF contains four tasks.
// java-development and python-development map to the database slugs "java" and "python".
const domainPacks = [
  { domainSlug: 'android-development', filename: 'Inskillo_android-development_internship_tasks.pdf' },
  { domainSlug: 'artificial-intelligence', filename: 'Inskillo_artificial-intelligence_internship_tasks.pdf' },
  { domainSlug: 'business-development', filename: 'Inskillo_business-development_internship_tasks.pdf' },
  { domainSlug: 'cloud-computing', filename: 'Inskillo_cloud-computing_internship_tasks.pdf' },
  { domainSlug: 'content-writing', filename: 'Inskillo_content-writing_internship_tasks.pdf' },
  { domainSlug: 'cyber-security', filename: 'Inskillo_cyber-security_internship_tasks.pdf' },
  { domainSlug: 'data-analytics', filename: 'Inskillo_data-analytics_internship_tasks.pdf' },
  { domainSlug: 'data-science', filename: 'Inskillo_data-science_internship_tasks.pdf' },
  { domainSlug: 'digital-marketing', filename: 'Inskillo_digital-marketing_internship_tasks.pdf' },
  { domainSlug: 'full-stack-development', filename: 'Inskillo_full-stack-development_internship_tasks.pdf' },
  { domainSlug: 'graphic-design', filename: 'Inskillo_graphic-design_internship_tasks.pdf' },
  { domainSlug: 'java', filename: 'Inskillo_java-development_internship_tasks.pdf' },
  { domainSlug: 'machine-learning', filename: 'Inskillo_machine-learning_internship_tasks.pdf' },
  { domainSlug: 'python', filename: 'Inskillo_python-development_internship_tasks.pdf' },
  { domainSlug: 'ui-ux-design', filename: 'Inskillo_ui-ux-design_internship_tasks.pdf' },
  { domainSlug: 'web-development', filename: 'Inskillo_web-development_internship_tasks.pdf' },
];

const client = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const bucket = 'internship-files';
const importedDomains = new Set();
let importedPacks = 0;
let importedTaskEntries = 0;
let errors = 0;

for (const pack of domainPacks) {
  try {
    const { data: domain, error: domainError } = await client
      .from('internship_domains')
      .select('id,name')
      .eq('slug', pack.domainSlug)
      .single();
    if (domainError || !domain) {
      throw new Error('Domain ' + pack.domainSlug + ' is missing. Run the Supabase setup first.');
    }

    const localPath = join(root, 'seed-assets', 'domain-pdfs', pack.filename);
    const bytes = await readFile(localPath);
    const storagePath = 'task-packs/' + pack.domainSlug + '/' + pack.filename;
    const { error: uploadError } = await client.storage.from(bucket).upload(storagePath, bytes, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (uploadError) throw uploadError;

    for (let taskNumber = 1; taskNumber <= 4; taskNumber += 1) {
      const taskLabel = 'Task ' + String(taskNumber).padStart(2, '0');
      const description =
        'Complete ' + taskLabel + ' from the ' + domain.name +
        ' internship task PDF. The domain PDF contains all four tasks; follow only the section labelled ' +
        taskLabel + ' for this submission.';

      const { error: rowError } = await client.from('task_templates').upsert({
        domain_id: domain.id,
        title: taskLabel,
        description,
        storage_path: storagePath,
        sort_order: taskNumber,
        active: true,
      }, { onConflict: 'domain_id,title' });
      if (rowError) throw rowError;
      importedTaskEntries += 1;
    }

    importedPacks += 1;
    importedDomains.add(pack.domainSlug);
    console.log('Imported ' + domain.name + ' PDF pack and 4 task entries.');
  } catch (error) {
    errors += 1;
    console.error('FAILED ' + pack.domainSlug + ' / ' + pack.filename + ': ' + error.message);
  }
}

// Backfill active or completed paid enrollments after the domain task entries are available.
for (const domainSlug of importedDomains) {
  const { data: domain, error: domainError } = await client
    .from('internship_domains')
    .select('id,name')
    .eq('slug', domainSlug)
    .single();
  if (domainError || !domain) {
    errors += 1;
    console.error(domainError?.message ?? 'Missing domain ' + domainSlug);
    continue;
  }

  const { data: templates, error: templateError } = await client
    .from('task_templates')
    .select('id,sort_order')
    .eq('domain_id', domain.id)
    .eq('active', true)
    .order('sort_order', { ascending: true });
  if (templateError) {
    errors += 1;
    console.error(templateError.message);
    continue;
  }

  const { data: enrollments, error: enrollmentError } = await client
    .from('enrollments')
    .select('id,duration_months')
    .eq('domain_id', domain.id)
    .in('status', ['active', 'completed']);
  if (enrollmentError) {
    errors += 1;
    console.error(enrollmentError.message);
    continue;
  }

  for (const enrollment of enrollments ?? []) {
    const required = enrollment.duration_months === 1 ? 2 : enrollment.duration_months === 2 ? 3 : 4;
    const { data: assigned, error: assignedError } = await client
      .from('assigned_tasks')
      .select('task_template_id')
      .eq('enrollment_id', enrollment.id);
    if (assignedError) {
      errors += 1;
      console.error(assignedError.message);
      continue;
    }
    const assignedIds = new Set((assigned ?? []).map((row) => row.task_template_id));
    const missing = (templates ?? [])
      .filter((template) => !assignedIds.has(template.id))
      .slice(0, Math.max(0, required - assignedIds.size));

    if (missing.length) {
      const { error } = await client.from('assigned_tasks').insert(
        missing.map((template) => ({
          enrollment_id: enrollment.id,
          task_template_id: template.id,
          status: 'pending',
        })),
      );
      if (error) {
        errors += 1;
        console.error('Assignment failed for ' + enrollment.id + ': ' + error.message);
        continue;
      }
    }

    const { count, error: countError } = await client
      .from('assigned_tasks')
      .select('id', { count: 'exact', head: true })
      .eq('enrollment_id', enrollment.id);
    if (countError) {
      errors += 1;
      console.error(countError.message);
      continue;
    }
    const actual = count ?? assignedIds.size + missing.length;
    const note = actual < required
      ? 'Only ' + actual + ' of ' + required + ' required tasks are assigned. Check the domain task pack.'
      : null;
    const { error: updateError } = await client.from('enrollments').update({
      tasks_required_count: required,
      tasks_assigned_count: actual,
      task_assignment_complete: actual >= required,
      task_assignment_note: note,
    }).eq('id', enrollment.id);
    if (updateError) {
      errors += 1;
      console.error(updateError.message);
    }
  }
}

console.log('\nTask import summary');
console.log('Domain PDF packs imported: ' + importedPacks + '/' + domainPacks.length);
console.log('Task entries created/updated: ' + importedTaskEntries + ' (4 per imported domain).');
console.log('Each domain PDF is stored once and shared by its four independently tracked task entries.');
console.log('Errors: ' + errors);
if (errors > 0) process.exitCode = 1;
