import { createClient } from '@supabase/supabase-js';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;

if (!url || !serviceKey) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY) in your git-ignored .env file.');
  process.exit(1);
}

/** Read a regular ZIP without extracting it. Supports stored and DEFLATE entries. */
function readZipEntries(zipBuffer) {
  const minEocdSize = 22;
  const maxCommentLength = 0xffff;
  let eocdOffset = -1;
  const searchStart = Math.max(0, zipBuffer.length - minEocdSize - maxCommentLength);

  for (let offset = zipBuffer.length - minEocdSize; offset >= searchStart; offset -= 1) {
    if (zipBuffer.readUInt32LE(offset) === 0x06054b50) {
      eocdOffset = offset;
      break;
    }
  }
  if (eocdOffset < 0) throw new Error('Task asset archive is not a valid ZIP file (end record missing).');

  const entryCount = zipBuffer.readUInt16LE(eocdOffset + 10);
  let centralOffset = zipBuffer.readUInt32LE(eocdOffset + 16);
  const entries = new Map();

  for (let index = 0; index < entryCount; index += 1) {
    if (zipBuffer.readUInt32LE(centralOffset) !== 0x02014b50) {
      throw new Error('Task asset archive has an invalid central directory entry.');
    }

    const flags = zipBuffer.readUInt16LE(centralOffset + 8);
    const method = zipBuffer.readUInt16LE(centralOffset + 10);
    const compressedSize = zipBuffer.readUInt32LE(centralOffset + 20);
    const uncompressedSize = zipBuffer.readUInt32LE(centralOffset + 24);
    const nameLength = zipBuffer.readUInt16LE(centralOffset + 28);
    const extraLength = zipBuffer.readUInt16LE(centralOffset + 30);
    const commentLength = zipBuffer.readUInt16LE(centralOffset + 32);
    const localHeaderOffset = zipBuffer.readUInt32LE(centralOffset + 42);
    const fileName = zipBuffer.subarray(centralOffset + 46, centralOffset + 46 + nameLength).toString('utf8');

    if (flags & 0x0001) throw new Error('Encrypted task ZIP entries are not supported: ' + fileName);
    if (fileName.startsWith('/') || fileName.split('/').includes('..')) {
      throw new Error('Unsafe path in task asset archive: ' + fileName);
    }
    if (zipBuffer.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      throw new Error('Task asset archive has an invalid local file header: ' + fileName);
    }

    const localNameLength = zipBuffer.readUInt16LE(localHeaderOffset + 26);
    const localExtraLength = zipBuffer.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
    const compressed = zipBuffer.subarray(dataStart, dataStart + compressedSize);

    let data;
    if (method === 0) data = Buffer.from(compressed);
    else if (method === 8) data = inflateRawSync(compressed);
    else throw new Error('Unsupported ZIP compression method ' + method + ' for ' + fileName);

    if (data.length !== uncompressedSize) throw new Error('Task asset archive size check failed for ' + fileName);
    entries.set(fileName, data);
    centralOffset += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

const archivePath = join(root, 'seed-assets', 'inskillo-domain-task-pdfs.zip');
const legacyManifestPath = join(root, 'seed-assets', 'task-manifest.json');
let manifest;
let sourceBytesFor;

try {
  const archive = readZipEntries(await readFile(archivePath));
  const manifestBytes = archive.get('task-manifest.json');
  if (!manifestBytes) throw new Error('The archive is missing task-manifest.json.');
  manifest = JSON.parse(manifestBytes.toString('utf8'));
  sourceBytesFor = (fileName) => {
    const bytes = archive.get('source-packs/' + fileName);
    if (!bytes) throw new Error('The archive is missing source-packs/' + fileName);
    return bytes;
  };
  console.log('Reading original domain PDFs from seed-assets/inskillo-domain-task-pdfs.zip');
} catch (archiveError) {
  // Backward-compatible path for a project with extracted source-packs/ files.
  try {
    manifest = JSON.parse(await readFile(legacyManifestPath, 'utf8'));
    sourceBytesFor = (fileName) => readFile(join(root, 'seed-assets', 'source-packs', fileName));
    console.log('Reading original domain PDFs from seed-assets/source-packs/');
  } catch {
    throw new Error('Task files not found. Add seed-assets/inskillo-domain-task-pdfs.zip or extract task-manifest.json and source-packs/. ' + archiveError.message);
  }
}

if (!Array.isArray(manifest) || manifest.length !== 64) {
  throw new Error('Expected 64 task definitions (4 per domain) in task-manifest.json; found ' + (manifest?.length ?? 0) + '.');
}

const grouped = new Map();
for (const task of manifest) {
  if (!task.domain_slug || !task.source_pdf || !task.title || !task.task_number) {
    throw new Error('A task manifest row is missing domain_slug, source_pdf, title or task_number.');
  }
  const group = grouped.get(task.domain_slug) ?? [];
  group.push(task);
  grouped.set(task.domain_slug, group);
}

if (grouped.size !== 16) throw new Error('Expected exactly 16 domain groups; found ' + grouped.size + '.');
for (const [domainSlug, tasks] of grouped) {
  const sourceFiles = new Set(tasks.map((task) => task.source_pdf));
  const taskNumbers = new Set(tasks.map((task) => Number(task.task_number)));
  if (tasks.length !== 4 || sourceFiles.size !== 1 || [1, 2, 3, 4].some((number) => !taskNumbers.has(number))) {
    throw new Error('Domain ' + domainSlug + ' must have Tasks 01-04 and exactly one shared source PDF.');
  }
}

const client = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const bucket = 'internship-files';
const importedDomains = new Set();
let importedPacks = 0;
let importedTaskEntries = 0;
let errors = 0;

for (const [domainSlug, tasks] of grouped) {
  try {
    const sourcePdf = tasks[0].source_pdf;
    const { data: domain, error: domainError } = await client
      .from('internship_domains')
      .select('id,name')
      .eq('slug', domainSlug)
      .single();
    if (domainError || !domain) throw new Error('Domain ' + domainSlug + ' is missing. Run the Supabase setup first.');

    const bytes = await sourceBytesFor(sourcePdf);
    const storagePath = 'task-packs/' + domainSlug + '/' + sourcePdf;
    const { error: uploadError } = await client.storage.from(bucket).upload(storagePath, bytes, {
      contentType: 'application/pdf',
      upsert: true,
    });
    if (uploadError) throw uploadError;

    for (const task of tasks.sort((a, b) => Number(a.task_number) - Number(b.task_number))) {
      const { error: rowError } = await client.from('task_templates').upsert({
        domain_id: domain.id,
        title: task.title,
        description: task.description || ('Complete Task ' + String(task.task_number).padStart(2, '0') + ' from the domain task PDF.'),
        storage_path: storagePath,
        sort_order: Number(task.task_number),
        active: true,
      }, { onConflict: 'domain_id,title' });
      if (rowError) throw rowError;
      importedTaskEntries += 1;
    }

    importedPacks += 1;
    importedDomains.add(domainSlug);
    console.log('Imported one PDF for ' + domain.name + ' and mapped ' + tasks.length + ' tasks to it.');
  } catch (error) {
    errors += 1;
    console.error('FAILED ' + domainSlug + ': ' + error.message);
  }
}

// Backfill active/completed paid enrollments. 1 month gets 2 tasks, 2 months gets 3, 3 months gets 4.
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
      ? 'Only ' + actual + ' of ' + required + ' required task entries are available for this domain.'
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
console.log('Domain PDFs uploaded: ' + importedPacks + '/16');
console.log('Task entries created/updated: ' + importedTaskEntries + '/64 (4 per domain PDF).');
console.log('Each domain PDF is stored once and referenced by all four task entries for that domain.');
console.log('Errors: ' + errors);
if (errors > 0) process.exitCode = 1;
