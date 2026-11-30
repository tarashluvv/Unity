'use client';

import { FileText, FileImage, FileSpreadsheet, File as FileIcon, Download } from 'lucide-react';

interface FilePreviewProps {
  fileName: string;
  fileType?: string;
  fileSize?: number;
  fileUrl?: string;
  className?: string;
}

export default function FilePreview({
  fileName,
  fileType,
  fileSize,
  fileUrl,
  className = '',
}: FilePreviewProps) {
  const getFileIcon = () => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const type = fileType?.toLowerCase() || '';

    if (
      type.includes('image') ||
      ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'].includes(ext || '')
    ) {
      return <FileImage className="text-green-400" size={22} />;
    }
    if (type.includes('pdf') || ext === 'pdf') {
      return <FileText className="text-red-400" size={22} />;
    }
    if (
      type.includes('sheet') ||
      type.includes('excel') ||
      ['xlsx', 'xls', 'csv'].includes(ext || '')
    ) {
      return <FileSpreadsheet className="text-green-500" size={22} />;
    }
    if (type.includes('word') || type.includes('document') || ['doc', 'docx'].includes(ext || '')) {
      return <FileText className="text-blue-400" size={22} />;
    }
    return <FileIcon className="text-gray-400" size={22} />;
  };

  const getFileBadge = () => {
    const ext = fileName.split('.').pop()?.toUpperCase();
    const type = fileType?.toLowerCase() || '';

    if (type.includes('pdf') || ext === 'PDF') {
      return (
        <span className="px-2 py-0.5 bg-red-500/20 text-red-400 text-[10px] font-semibold rounded-md border border-red-500/30">
          PDF
        </span>
      );
    }
    if (type.includes('image')) {
      return (
        <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-[10px] font-semibold rounded-md border border-green-500/30">
          IMG
        </span>
      );
    }
    if (
      type.includes('sheet') ||
      type.includes('excel') ||
      ['XLSX', 'XLS', 'CSV'].includes(ext || '')
    ) {
      return (
        <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-semibold rounded-md border border-emerald-500/30">
          {ext}
        </span>
      );
    }
    if (type.includes('word') || type.includes('document') || ['DOC', 'DOCX'].includes(ext || '')) {
      return (
        <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] font-semibold rounded-md border border-blue-500/30">
          {ext}
        </span>
      );
    }
    if (ext) {
      return (
        <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 text-[10px] font-semibold rounded-md border border-gray-500/30">
          {ext}
        </span>
      );
    }
    return null;
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return null;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isImage =
    fileType?.includes('image') ||
    ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(fileName.split('.').pop()?.toLowerCase() || '');

  return (
    <div className={`flex items-start gap-3 ${className}`}>
      {isImage && fileUrl ? (
        <div className="w-14 h-14 rounded-xl overflow-hidden bg-white/5 border border-gray-600/40 flex-shrink-0">
          <img
            src={fileUrl}
            alt={fileName}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              e.currentTarget.parentElement!.innerHTML = `<div class="w-full h-full flex items-center justify-center">${getFileIcon()}</div>`;
            }}
          />
        </div>
      ) : (
        <div className="mt-0.5 flex-shrink-0">{getFileIcon()}</div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          {getFileBadge()}
          {fileSize && (
            <span className="text-[10px] text-gray-500">{formatFileSize(fileSize)}</span>
          )}
        </div>
        <p className="text-[#d7d7d7] font-medium text-sm truncate">{fileName}</p>
      </div>
    </div>
  );
}
