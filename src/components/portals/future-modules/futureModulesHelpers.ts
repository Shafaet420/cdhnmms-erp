import { Institution, Student, Teacher } from '../../../types';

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
  rfidScannerStatus: boolean;
}

export const toBnNum = (n: number | string) =>
  String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

export const getInitialBooks = (madrasaFlag: boolean): BookItem[] =>
  madrasaFlag
    ? [
        {
          id: 'BK-001',
          title: 'আল-কুরআনুল কারীম (তাজবীদ সংস্করণ)',
          author: 'ইসলামিক ফাউন্ডেশন',
          category: 'হিফজ ও কুরআন',
          isbn: '978-984-06-1234-1',
          totalCopies: 50,
          availableCopies: 42,
          shelfNo: 'A-01',
        },
        {
          id: 'BK-002',
          title: 'সহীহ বুখারী শরীফ (১ম-১০ম খণ্ড)',
          author: 'ইমাম বুখারী (রহ.)',
          category: 'হাদীস শাস্ত্র',
          isbn: '978-984-06-5678-2',
          totalCopies: 15,
          availableCopies: 11,
          shelfNo: 'B-03',
        },
        {
          id: 'BK-003',
          title: 'প্রাথমিক বাংলা, ইংরেজি ও গণিত পাঠ্যবই সংকলন',
          author: 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড',
          category: 'প্রাথমিক পাঠ্য',
          isbn: '978-984-06-9012-3',
          totalCopies: 120,
          availableCopies: 98,
          shelfNo: 'C-02',
        },
        {
          id: 'BK-004',
          title: 'সহজ আরবি ও ইংরেজি ব্যাকরণ চর্চা',
          author: 'একাডেমিক প্রকাশনী',
          category: 'ভাষা ও সাহিত্য',
          isbn: '978-984-06-3344-5',
          totalCopies: 40,
          availableCopies: 28,
          shelfNo: 'D-01',
        },
      ]
    : [
        {
          id: 'BK-001',
          title: 'উচ্চতর গণিত ও বিজ্ঞান সহায়িকা',
          author: 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড',
          category: 'বিজ্ঞান ও গণিত',
          isbn: '978-984-06-1234-1',
          totalCopies: 50,
          availableCopies: 42,
          shelfNo: 'A-01',
        },
        {
          id: 'BK-002',
          title: 'বাংলা ভাষা ও সাহিত্য বিশ্বকোষ',
          author: 'বাংলা একাডেমি',
          category: 'ভাষা ও সাহিত্য',
          isbn: '978-984-06-5678-2',
          totalCopies: 25,
          availableCopies: 19,
          shelfNo: 'B-03',
        },
        {
          id: 'BK-003',
          title: 'প্রাথমিক ও মাধ্যমিক পাঠ্যবই সংকলন',
          author: 'জাতীয় শিক্ষাক্রম ও পাঠ্যপুস্তক বোর্ড',
          category: 'একাডেমিক পাঠ্য',
          isbn: '978-984-06-9012-3',
          totalCopies: 120,
          availableCopies: 98,
          shelfNo: 'C-02',
        },
        {
          id: 'BK-004',
          title: 'আধুনিক ইংরেজি ব্যাকরণ ও কম্পিউটার শিক্ষা',
          author: 'একাডেমিক প্রকাশনী',
          category: 'প্রযুক্তি ও ভাষা',
          isbn: '978-984-06-3344-5',
          totalCopies: 40,
          availableCopies: 28,
          shelfNo: 'D-01',
        },
      ];

export const getDefaultIssuedBooks = (
  isMadrasa: boolean,
  sessionYr: string,
  firstStudent?: Student,
  secondStudent?: Student
): IssuedBookRecord[] => [
  {
    id: 'ISS-001',
    bookId: 'BK-001',
    bookTitle: isMadrasa ? 'আল-কুরআনুল কারীম (তাজবীদ সংস্করণ)' : 'উচ্চতর গণিত ও বিজ্ঞান সহায়িকা',
    studentId: firstStudent?.id || 'std-001',
    studentName: firstStudent?.name_bn || 'শিক্ষার্থী ১',
    rollNo: firstStudent?.roll_no || '০১',
    issueDate: `${sessionYr}-০৩-১০`,
    dueDate: `${sessionYr}-০৩-২৪`,
    status: 'Issued',
  },
  {
    id: 'ISS-002',
    bookId: 'BK-003',
    bookTitle: isMadrasa ? 'প্রাথমিক বাংলা, ইংরেজি ও গণিত পাঠ্যবই সংকলন' : 'প্রাথমিক ও মাধ্যমিক পাঠ্যবই সংকলন',
    studentId: secondStudent?.id || 'std-002',
    studentName: secondStudent?.name_bn || 'শিক্ষার্থী ২',
    rollNo: secondStudent?.roll_no || '০২',
    issueDate: `${sessionYr}-০৩-০১`,
    dueDate: `${sessionYr}-০৩-১৫`,
    status: 'Returned',
  },
];

export const getDefaultRequisitions = (
  sessionYr: string,
  institution: Institution,
  firstTeacher?: Teacher,
  secondTeacher?: Teacher
): RequisitionRecord[] => [
  {
    id: 'REQ-01',
    itemId: 'INV-102',
    itemName: 'হোয়াইট বোর্ড (৪ x ৬ ফুট)',
    quantity: 2,
    requestedBy: firstTeacher?.name_bn || institution.principal_name || 'সিনিয়র শিক্ষক',
    purpose: 'নতুন শ্রেণিকক্ষের পাঠদানের জন্য',
    status: 'Pending',
    date: `${sessionYr}-০৩-১৫`,
  },
  {
    id: 'REQ-02',
    itemId: 'INV-103',
    itemName: 'ডিজিটাল পিএ সাউন্ড স্পিকার ও মাইক',
    quantity: 1,
    requestedBy: secondTeacher?.name_bn || 'সহকারী শিক্ষক',
    purpose: 'বার্ষিক অনুষ্ঠান ও সমাবেশের জন্য',
    status: 'Approved',
    date: `${sessionYr}-০৩-১০`,
  },
];

export const getDefaultInventory = (
  sessionYr: string,
  campusLocation: string,
  districtLocation: string
): InventoryItem[] => [
  {
    id: 'INV-101',
    name: 'উডেন স্টুডেন্ট বেঞ্চ ও ডেস্ক',
    category: 'আসবাবপত্র',
    quantity: 85,
    unit: 'সেট',
    unitPrice: 4200,
    vendor: `মেসার্স ${districtLocation} ফার্নিচার`,
    lastUpdated: `${sessionYr}-০২-১০`,
    status: 'In Stock',
  },
  {
    id: 'INV-102',
    name: 'হোয়াইট বোর্ড (৪ x ৬ ফুট)',
    category: 'ক্লাসরুম সরঞ্জাম',
    quantity: 14,
    unit: 'টি',
    unitPrice: 2800,
    vendor: 'রাজিব স্টেশনারি মার্ট',
    lastUpdated: `${sessionYr}-০১-১৮`,
    status: 'In Stock',
  },
  {
    id: 'INV-103',
    name: 'ডিজিটাল পিএ সাউন্ড স্পিকার ও মাইক',
    category: 'অডিও ও সাউন্ড',
    quantity: 6,
    unit: 'সেট',
    unitPrice: 18500,
    vendor: `${campusLocation} ইলেকট্রনিক্স`,
    lastUpdated: `${sessionYr}-০২-০১`,
    status: 'Low Stock',
  },
  {
    id: 'INV-104',
    name: 'অফিস এক্সিকিউটিভ কম্পিউটার ও প্রিন্টার',
    category: 'আইটি সরঞ্জাম',
    quantity: 5,
    unit: 'সেট',
    unitPrice: 45000,
    vendor: 'স্টার টেক কম্পিউটার্স',
    lastUpdated: `${sessionYr}-০১-১৫`,
    status: 'In Stock',
  },
];

export const getDefaultRoutes = (
  institution: Institution,
  campusLocation: string,
  districtLocation: string
): TransportRoute[] => [
  {
    id: 'TR-01',
    vehicleNo: `${districtLocation}-ছ ১১-২৪৫৮`,
    driverName: 'মোঃ আব্দুল খালেক',
    driverPhone: '+880 1718-998877',
    routeTitle: `${districtLocation} সদর - ${campusLocation} - ${institution.name_bn} ক্যাম্পাস`,
    pickupPoints: [`${districtLocation} মোড়`, 'কেন্দ্রীয় বাজার', `${campusLocation} চৌরাস্তা`, 'ক্যাম্পাস মেইন গেট'],
    monthlyFare: 800,
    totalStudents: 28,
    capacity: 32,
  },
  {
    id: 'TR-02',
    vehicleNo: `${districtLocation}-ছ ১২-৮৯৯০`,
    driverName: 'মোঃ বাবুল হোসেন',
    driverPhone: '+880 1819-445566',
    routeTitle: `উত্তর সংযোগ মোড় - বাইপাস - ${institution.name_bn} ক্যাম্পাস`,
    pickupPoints: ['সংযোগ মোড়', 'স্টেশন রোড', 'কলেজ গেট', 'প্রতিষ্ঠান ফটক'],
    monthlyFare: 1000,
    totalStudents: 25,
    capacity: 30,
  },
];

export const getDefaultRooms = (
  institution: Institution,
  firstTeacher?: Teacher,
  secondTeacher?: Teacher
): HostelRoom[] => [
  {
    id: 'HST-101',
    buildingName: `${institution.name_bn} ছাত্রাবাস (ভবন ১)`,
    roomNo: '১০১',
    floor: '১ম তলা',
    capacity: 8,
    allottedStudents: 7,
    monthlyCharge: 3500,
    supervisor: firstTeacher?.name_bn || institution.principal_name || 'হোস্টেল সুপার',
    phone: firstTeacher?.mobile || institution.phone || '+880 1711-223344',
  },
  {
    id: 'HST-102',
    buildingName: `${institution.name_bn} ছাত্রাবাস (ভবন ১)`,
    roomNo: '১০২',
    floor: '১ম তলা',
    capacity: 8,
    allottedStudents: 8,
    monthlyCharge: 3500,
    supervisor: firstTeacher?.name_bn || institution.principal_name || 'হোস্টেল সুপার',
    phone: firstTeacher?.mobile || institution.phone || '+880 1711-223344',
  },
  {
    id: 'HST-201',
    buildingName: `${institution.name_bn} আবাসিক হল (ভবন ২)`,
    roomNo: '২০১',
    floor: '২য় তলা',
    capacity: 6,
    allottedStudents: 5,
    monthlyCharge: 4000,
    supervisor: secondTeacher?.name_bn || 'সহকারী হোস্টেল সুপার',
    phone: secondTeacher?.mobile || institution.phone || '+880 1812-778899',
  },
];
