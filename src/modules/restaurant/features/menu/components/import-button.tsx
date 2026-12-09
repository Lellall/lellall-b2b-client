import React from 'react';
import { FileSpreadsheet } from 'lucide-react';

// The "Import from Excel" button. A real, bordered button so it is easy to see next to "Add New Menu".
export const ImportButton: React.FC<{ onClick: () => void; label?: string; className?: string }> = ({
  onClick,
  label = 'Import from Excel',
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[15px] border-[1.5px] border-[#05431E] bg-white text-[#05431E] text-sm font-medium shadow-sm transition hover:bg-[#05431E]/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#05431E] focus-visible:ring-offset-2 ${className}`}
  >
    <FileSpreadsheet size={18} aria-hidden="true" />
    {label}
  </button>
);

export default ImportButton;
