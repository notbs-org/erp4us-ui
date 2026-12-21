import {
  documentByteLimit,
  documentTitleLimit,
  validFileName,
} from './documents-api';
import { UploadTask, type UploadTaskOwner } from './document-upload-task';
import { formatForFile, uploadAccept } from './document-types';
import type { Message } from './messages';

// Files the inbox takes: the formats Documents keeps, without native mail.
export const inboxAccept = uploadAccept;

/** A title from the file name: without its extension, within the limit. */
export function inboxTitle(name: string): string {
  const base = name.trim().replace(/\.[^.]{1,8}$/, '');
  return [...(base || name.trim())].slice(0, documentTitleLimit).join('');
}

/** Why a file cannot go to the inbox, or null. */
export function inboxRefusal(file: File): Message | null {
  const format = formatForFile(file.name);
  if (!format?.upload) return 'documentsTypeUnsupported';
  if (!validFileName(file.name.trim())) return 'documentsFileNameInvalid';
  if (file.size < 1 || file.size > documentByteLimit)
    return 'documentsFileSizeInvalid';
  if (format.maxBytes && file.size > format.maxBytes)
    return 'documentsMailSizeInvalid';
  return null;
}

/** Uploads one file as a new document without a record: it lands in the
 * uploader's inbox. Returns the document id, or why it failed. */
export async function uploadToInbox(
  file: File,
  owner: UploadTaskOwner,
): Promise<{ documentId: string } | { message: Message }> {
  const refused = inboxRefusal(file);
  const format = formatForFile(file.name);
  if (refused || !format)
    return { message: refused ?? 'documentsTypeUnsupported' };
  const task = new UploadTask(owner, file, format.mediaType);
  await task.start({ document: { title: inboxTitle(file.name) } });
  const state = task.state();
  if (state.kind === 'done') return { documentId: state.documentId };
  return {
    message:
      'message' in state && state.message
        ? state.message
        : 'documentsUnavailable',
  };
}
