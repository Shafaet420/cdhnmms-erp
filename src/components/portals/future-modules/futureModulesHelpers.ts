export type FutureModuleTab = 'library' | 'inventory' | 'transport' | 'hostel' | 'gateways';

export interface BookItem {
  id: string;
  title: string;
  author: string;
  category: string;
  isbn: string;
  totalCopies: number;
  availableCopies: number;
  shelfNo: string;
}

export interface IssuedBookRecord {
  id: string;
  bookId: string;
  bookTitle: string;
  studentId: string;
  studentName: string;
  rollNo: string;
  issueDate: string;
  dueDate: string;
  status: 'Issued' | 'Returned';
}

export interface InventoryItem {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  vendor: string;
  lastUpdated: string;
  status: 'In Stock' | 'Low Stock' | 'Out of Stock';
}

export interface RequisitionRecord {
  id: string;
  itemId: string;
  itemName: string;
  quantity: number;
  requestedBy: string;
  purpose: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  date: string;
}

export interface TransportRoute {
  id: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  routeTitle: string;
  pickupPoints: string[];
  monthlyFare: number;
  totalStudents: number;
  capacity: number;
  allottedStudentIds?: string[];
}

export interface HostelRoom {
  id: string;
  buildingName: string;
  roomNo: string;
  floor: string;
  capacity: number;
  allottedStudents: number;
  monthlyCharge: number;
  supervisor: string;
  phone: string;
  allottedStudentIds?: string[];
}

export interface GatewayConfigState {
  bkashMerchant: string;
  bkashStatus: boolean;
  nagadMerchant: string;
  nagadStatus: boolean;
  rocketMerchant: string;
  rocketStatus: boolean;
  biometricModel: string;
  biometricIP: string;
  biometricStatus: boolean;
  biometricLastSync?: string;
  rfidScannerStatus: boolean;
}

export const toBnNum = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
