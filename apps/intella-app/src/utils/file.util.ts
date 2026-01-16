/**
 * File utility functions
 * Handle file operations like base64 conversion
 */

/**
 * Convert a File to base64 data URI
 */
export async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result);
    };
    reader.onerror = (error) => {
      reject(error);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Convert multiple files to base64 attachments
 */
export async function filesToAttachments(
  files: File[]
): Promise<Array<{
  file_name: string;
  uri: string; // base64 data URI
  mime_type: string;
  type: string;
  size: number;
}>> {
  const attachments = await Promise.all(
    files.map(async (file) => {
      const base64Uri = await fileToBase64(file);
      return {
        file_name: file.name,
        uri: base64Uri,
        mime_type: file.type || 'application/octet-stream',
        type: file.type?.split('/')[0] || 'file', // 'image', 'video', 'audio', 'file'
        size: file.size,
      };
    })
  );

  return attachments;
}

