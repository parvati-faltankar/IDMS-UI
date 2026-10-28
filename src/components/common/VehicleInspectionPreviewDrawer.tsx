import type React from 'react';
import CompactTransactionPreviewDrawer from './CompactTransactionPreviewDrawer';
import type { VehicleInspectionDocument } from '../../pages/vehicle-inspection/vehicleInspectionCatalogueData';

interface VehicleInspectionPreviewDrawerProps {
  document: VehicleInspectionDocument | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit?: (document: VehicleInspectionDocument) => void;
  onCancel?: (document: VehicleInspectionDocument) => void;
  canEdit?: boolean;
  canCancel?: boolean;
}

const VehicleInspectionPreviewDrawer: React.FC<VehicleInspectionPreviewDrawerProps> = ({
  document,
  isOpen,
  onClose,
  onEdit,
  onCancel,
  canEdit,
  canCancel,
}) => (
  <CompactTransactionPreviewDrawer
    document={document}
    isOpen={isOpen}
    documentTypeLabel='Vehicle Inspection'
    subtitle='Vehicle Inspection preview'
    onClose={onClose}
    onEdit={onEdit}
    onCancel={onCancel}
    canEdit={canEdit}
    canCancel={canCancel}
  />
);

export default VehicleInspectionPreviewDrawer;
