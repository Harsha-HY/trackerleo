import { Database, PdfImportRow, PdfImportRowStatus } from '../types/database';
import { fail, normalizeSupabaseError, ok, requireSupabaseClient, ServiceResult } from './serviceResult';

export type CreatePdfImportInput = Omit<
  Database['public']['Tables']['pdf_imports']['Insert'],
  'id'
>;
export type UpdatePdfImportInput = Database['public']['Tables']['pdf_imports']['Update'];

export const pdfImportService = {
  async listByWorkspace(workspaceId: string): Promise<ServiceResult<PdfImportRow[]>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!workspaceId) return fail('VALIDATION_ERROR', 'Workspace ID is required.');

    try {
      const { data, error } = await client
        .from('pdf_imports')
        .select('*')
        .eq('workspace_id', workspaceId)
        .order('created_at', { ascending: false });

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data ?? []);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to fetch PDF import history.');
      return fail(normalized.code, normalized.message);
    }
  },

  async create(input: CreatePdfImportInput): Promise<ServiceResult<PdfImportRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!input.workspace_id || !input.filename.trim()) {
      return fail('VALIDATION_ERROR', 'Workspace ID and filename are required.');
    }

    try {
      const { data, error } = await client
        .from('pdf_imports')
        .insert(input)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to create PDF import record.');
      return fail(normalized.code, normalized.message);
    }
  },

  async update(
    importId: string,
    patch: UpdatePdfImportInput
  ): Promise<ServiceResult<PdfImportRow>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!importId) return fail('VALIDATION_ERROR', 'PDF import ID is required.');

    try {
      const { data, error } = await client
        .from('pdf_imports')
        .update(patch)
        .eq('id', importId)
        .select('*')
        .single();

      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(data);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to update PDF import record.');
      return fail(normalized.code, normalized.message);
    }
  },

  async updateStatus(
    importId: string,
    status: PdfImportRowStatus,
    counts?: Partial<
      Pick<
        PdfImportRow,
        'extracted_count' | 'imported_count' | 'duplicate_count' | 'failed_count' | 'error_message'
      >
    >
  ): Promise<ServiceResult<PdfImportRow>> {
    return this.update(importId, {
      import_status: status,
      ...(counts ?? {}),
    });
  },

  /**
   * Optional upload of original PDF binary into Supabase Storage bucket `pdf-imports`.
   * Gracefully returns null path if bucket is unavailable or upload is skipped.
   */
  async uploadPdfBinary(workspaceId: string, file: File): Promise<string | null> {
    const client = requireSupabaseClient();
    if (!client || !workspaceId) return null;

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
      const path = `${workspaceId}/${Date.now()}-${safeName}`;
      const { data, error } = await client.storage.from('pdf-imports').upload(path, file, {
        contentType: 'application/pdf',
        upsert: false,
      });
      if (error || !data) return null;
      return data.path;
    } catch {
      return null;
    }
  },

  async getSignedDownloadUrl(storagePath: string): Promise<string | null> {
    const client = requireSupabaseClient();
    if (!client || !storagePath) return null;

    try {
      const { data, error } = await client.storage
        .from('pdf-imports')
        .createSignedUrl(storagePath, 300);
      if (error || !data?.signedUrl) return null;
      return data.signedUrl;
    } catch {
      return null;
    }
  },

  async remove(importId: string): Promise<ServiceResult<null>> {
    const client = requireSupabaseClient();
    if (!client) return fail('NOT_CONFIGURED', 'Supabase is not configured.');
    if (!importId) return fail('VALIDATION_ERROR', 'PDF import ID is required.');

    try {
      // Clear FK references softly in case ON DELETE SET NULL is handled on DB side or via trigger
      await client
        .from('businesses')
        .update({ source_pdf_id: null })
        .eq('source_pdf_id', importId);

      const { error } = await client.from('pdf_imports').delete().eq('id', importId);
      if (error) return fail('DATABASE_ERROR', error.message);
      return ok(null);
    } catch (err) {
      const normalized = normalizeSupabaseError(err, 'Failed to delete PDF import record.');
      return fail(normalized.code, normalized.message);
    }
  },
};
