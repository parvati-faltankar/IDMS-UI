import React, { useState } from 'react';
import { Upload, FileText, Trash2 } from 'lucide-react';
import { FormField, Textarea } from './FormControls';

// Preserves the existing placeholder UI; upload, delete and notes persistence are not implemented.
const AttachmentsAndNotesSection: React.FC = () => {
  const [files] = useState<Array<{ name: string; size: string }>>([{ name: 'Product_Specifications.pdf', size: '2.4 MB' }]);

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-slate-900">Attachments and Notes</h2>

      {/* Upload Area */}
      <div className="border-2 border-dashed border-slate-300 rounded p-8 text-center hover:border-blue-500 hover:bg-blue-50 transition-all cursor-pointer">
        <Upload size={32} className="mx-auto text-slate-400 mb-2" />
        <p className="text-sm font-medium text-slate-900">Drop files here or click to upload</p>
        <p className="text-xs text-slate-500">PDF, DOC, XLS up to 10 MB</p>
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-slate-900">Uploaded Files</p>
          {files.map((file, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 bg-slate-50 rounded border border-slate-200">
              <div className="flex items-center gap-3">
                <FileText size={18} className="text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{file.name}</p>
                  <p className="text-xs text-slate-500">{file.size}</p>
                </div>
              </div>
              <button className="text-slate-400 hover:text-red-600">
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Notes */}
      <div className="grid grid-cols-2 gap-4">
        <FormField label="Internal Notes" help="Only visible to internal users">
          <Textarea className="h-24 resize-none" placeholder="Add internal notes..." />
        </FormField>
        <FormField label="External Notes" help="Visible to suppliers and external parties">
          <Textarea className="h-24 resize-none" placeholder="Add notes for supplier..." />
        </FormField>
      </div>
    </div>
  );
};

export default AttachmentsAndNotesSection;
