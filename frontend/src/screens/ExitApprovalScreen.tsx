// screens/ExitApprovalScreen.tsx
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StatusBar,
  Alert,
  TextInput,
  RefreshControl,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
const PickerItem = Picker.Item as any;

import { exitFormalityAPI, employeeAPI, documentTemplateAPI, monthlyPayrollAPI, BASE_URL } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';
import FileViewer from 'react-native-file-viewer';
import ViewShot from 'react-native-view-shot';
import { generatePDF } from 'react-native-html-to-pdf';
import Svg, { Path } from 'react-native-svg';

const BALA_SIGNATURE_IMAGE = require('../assets/bala.signature.png');

const COLORS = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  white: '#FFFFFF',
  black: '#000000',
  gray: '#666666',
  lightGray: '#E5E7EB',
  error: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
  info: '#3B82F6',
  blue: '#3498db',
  green: '#27ae60',
  red: '#e74c3c',
  purple: '#9b59b6',
  orange: '#f39c12',
  indigo: '#4F46E5',
  indigoLight: '#EEF2FF',
  blueLight: '#EBF5FF',
  greenLight: '#E8F5E9',
  redLight: '#FEE2E2',
  yellowLight: '#FEF3C7',
  background: '#F5F7FA',
  cardBg: '#FFFFFF',
  border: '#E8ECF0',
  textPrimary: '#2C3E50',
  textSecondary: '#7F8C8D',
  filterBg: '#F8FAFC',
  selectedBg: '#E6F0FF',
  dropdownBg: '#FFFFFF',
  dropdownText: '#000000',
};

interface AssetItem {
  item?: string;
  category?: string;
  serialNumber?: string;
  status?: string;
  remarks?: string;
  returned?: boolean;
  type?: string;
  assetType?: string;
  assetDetails?: string;
  returnDate?: string;
}

interface ExitForm {
  _id: string;
  employeeId?: {
    _id?: string;
    employeeId: string;
    email?: string;
    dateOfJoining?: string;
    dateofjoin?: string;
    lastWorkingDay?: string;
    exitDate?: string;
    gender?: string;
    location?: string;
    profilePicture?: string;
    photo?: string;
    position?: string;
    designation?: string;
    department?: string;
    division?: string;
  };
  employeeName: string;
  email?: string;
  department?: string;
  division?: string;
  position?: string;
  dateOfJoining?: string;
  proposedLastWorkingDay?: string;
  lastWorkingDayConfirmed?: string;
  completedDate?: string;
  reasonForLeaving?: string;
  reasonDetails?: string;
  status: string;
  currentStage?: string;
  approvedByManager?: boolean;
  clearanceDepartments?: Array<{
    department: string;
    status: string;
    remarks?: string;
    approvedBy?: string;
    clearedBy?: string;
    approvedAt?: string;
    approvedDate?: string;
    clearedAt?: string;
    updatedAt?: string;
  }>;
  itClearance?: {
    status?: string;
    clearedBy?: string;
    clearedDate?: string;
  };
  itAssetClearanceInfo?: {
    status?: string;
    completedBy?: string;
    completedDate?: string;
    remarks?: string;
  };
  feedback?: string;
  suggestions?: string;
  assetsToReturn?: AssetItem[];
  employeeDetails?: {
    dateOfJoining?: string;
    address?: string;
    phone?: string;
    email?: string;
    employeeId?: string;
    position?: string;
    department?: string;
    location?: string;
    profilePicture?: string;
    photo?: string;
  };
  createdAt?: string;
  submittedDate?: string;
  resignationDate?: string;
  joinDate?: string;
  location?: string;
  rejectionReason?: string;
}

interface ApiEmployee {
  _id?: string;
  employeeId?: string;
  name?: string;
  employeename?: string;
  email?: string;
  location?: string;
  department?: string;
  division?: string;
  position?: string;
  designation?: string;
  dateOfJoining?: string;
  dateofjoin?: string;
  doj?: string;
  joiningDate?: string;
  date_of_joining?: string;
  profilePicture?: string;
  photo?: string;
  gender?: string;
}

interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  email?: string;
  location?: string;
  department?: string;
  division?: string;
  position?: string;
  dateOfJoining?: string;
  lastWorkingDay?: string;
  exitDate?: string;
  profilePicture?: string;
  gender?: string;
}

interface FilterState {
  employeeName: string;
  employeeId: string;
  division: string;
  status: string;
  location: string;
}

interface RejectModal {
  visible: boolean;
  formId: string | null;
  reason: string;
}

interface ClearanceModal {
  visible: boolean;
  formId: string | null;
  department: string;
  status: string;
  remarks: string;
}

interface LetterData {
  date: string;
  employeeName: string;
  employeeAddress: string;
  employeePhone: string;
  employeeId: string;
  designation: string;
  department: string;
  joinDate: string;
  lastWorkingDate: string;
  joinDateOrdinal: string;
  lastWorkingDateOrdinal: string;
  salutation: string;
  pronounPossessive: string;
  pronounObject: string;
  yearsOfService: number;
  monthsOfService: number;
  companyName: string;
  companyAddress: string;
  hrManager: string;
  resignationDate: string;
  finalSettlement: string;
  assetsReturned: string;
  formalityCompleted: string;
}

const ExitApprovalScreen = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exitForms, setExitForms] = useState<ExitForm[]>([]);
  const [filteredForms, setFilteredForms] = useState<ExitForm[]>([]);
  const [selectedForm, setSelectedForm] = useState<ExitForm | null>(null);
  const [showRelievingLetter, setShowRelievingLetter] = useState(false);
  const [showExperienceLetter, setShowExperienceLetter] = useState(false);
  const [letterData, setLetterData] = useState<LetterData | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [directorSignatureUri, setDirectorSignatureUri] = useState<string>('');
  const [showDepartureRecords, setShowDepartureRecords] = useState(false);
  const [departureLoading, setDepartureLoading] = useState(false);
  const [departureEmployee, setDepartureEmployee] = useState<{
    employeeId: string;
    name: string;
    division: string;
    position: string;
    location: string;
    photoUri: string | null;
  } | null>(null);
  const [departureHistory, setDepartureHistory] = useState<any[]>([]);
  const viewShotRef = React.useRef<ViewShot>(null);
  const experienceViewShotRef = React.useRef<ViewShot>(null);

  // Filters
  const [filters, setFilters] = useState<FilterState>({
    employeeName: '',
    employeeId: '',
    division: '',
    status: 'all',
    location: ''
  });
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);

  // Modal states
  const [rejectModal, setRejectModal] = useState<RejectModal>({
    visible: false,
    formId: null,
    reason: ''
  });
  const [clearanceModal, setClearanceModal] = useState<ClearanceModal>({
    visible: false,
    formId: null,
    department: '',
    status: '',
    remarks: ''
  });

  // Get current user role from session storage
  const [userRole, setUserRole] = useState('');
  const companyName = 'CALDIM ENGINEERING PVT LTD';
  const companyAddress = 'No.118, Minimac Center, Arcot Road, Valasaravakkam, Chennai - 600 087.';
  const hrManager = 'HR Manager';

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userStr = await AsyncStorage.getItem('user');
        if (userStr) {
          const user = JSON.parse(userStr);
          setUserRole((user.role || 'admin').toLowerCase());
        } else {
          setUserRole('admin');
        }
      } catch (error) {
        console.error('Error loading user data:', error);
        setUserRole('admin');
      }
    };
    loadUserData();
    fetchExitForms();
    fetchEmployees();
    fetchDirectorSignature();
  }, []);

  const fetchDirectorSignature = async () => {
    try {
      const res = await documentTemplateAPI.getDirectorProfile();
      const rawSig = res?.data?.data?.signatureImage || '';
      if (rawSig) {
        if (rawSig.startsWith('http://') || rawSig.startsWith('https://') || rawSig.startsWith('data:')) {
          setDirectorSignatureUri(rawSig);
        } else {
          const clean = rawSig.startsWith('/') ? rawSig : `/${rawSig}`;
          setDirectorSignatureUri(`${BASE_URL}${clean}`);
        }
      }
    } catch (e) {
      // Optional director profile signature; fallback SVG will be used
    }
  };

  const filterForms = React.useCallback(() => {
    let result = [...exitForms];
    
    if (filters.status !== 'all') {
      result = result.filter(form => form.status === filters.status);
    }

    if (filters.employeeName) {
      result = result.filter(form => form.employeeName === filters.employeeName);
    }

    if (filters.employeeId) {
      result = result.filter(form => (form.employeeId?.employeeId || '') === filters.employeeId);
    }

    if (filters.division) {
      result = result.filter(form => form.department === filters.division || form.division === filters.division);
    }

    if (filters.location) {
      const loc = filters.location.toLowerCase();
      result = result.filter(form => {
        const formLoc = (form.location || '').toLowerCase();
        if (formLoc) return formLoc === loc;
        const empCode = form.employeeId?.employeeId;
        const emp = employees.find(e => e.employeeId === empCode);
        const empLoc = (emp?.location || '').toLowerCase();
        return empLoc === loc;
      });
    }

    setFilteredForms(result);
  }, [exitForms, filters, employees]);

  useEffect(() => {
    filterForms();
  }, [filterForms]);

  const fetchExitForms = async () => {
    setLoading(true);
    try {
      const res = await exitFormalityAPI.getAll({});
      setExitForms(res.data.data || []);
    } catch (error) {
      console.error('Error fetching exit forms:', error);
      Alert.alert('Error', 'Failed to load exit forms');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchExitForms();
  };

  const fetchEmployees = async () => {
    try {
      const res = await employeeAPI.getAllEmployees('all');
      const apiEmployees: any[] = res.data || [];
      
      // Transform API employees to match our Employee interface with proper type safety
      const transformedEmployees: Employee[] = apiEmployees
        .filter(emp => emp.employeeId) // Filter out entries without employeeId
        .map(emp => ({
          _id: emp._id || '',
          employeeId: emp.employeeId || '', // Now safe due to filter
          name: emp.name || emp.employeename || '',
          email: emp.email || '',
          location: emp.location || '',
          department: emp.department || '',
          division: emp.division || '',
          position: emp.position || emp.designation || '',
          dateOfJoining: emp.dateOfJoining || emp.dateofjoin || emp.doj || emp.joiningDate || emp.date_of_joining || '',
          lastWorkingDay: emp.lastWorkingDay || '',
          exitDate: emp.exitDate || '',
          profilePicture: emp.profilePicture || emp.photo || '',
          gender: emp.gender || '',
        }));
      
      setEmployees(transformedEmployees);
    } catch (error) {
      console.error('Error fetching employees:', error);
    }
  };

  // Derive unique filter options from exitForms
  const uniqueEmployeeNames = useMemo(() => 
    [...new Set(exitForms.map(form => form.employeeName).filter(Boolean))].sort(),
  [exitForms]);

  const uniqueEmployeeIds = useMemo(() => 
    [...new Set(exitForms.map(form => form.employeeId?.employeeId).filter(Boolean))].sort(),
  [exitForms]);

  const uniqueDivisions = useMemo(() => 
    [...new Set(exitForms.map(form => form.department || form.division).filter(Boolean))].sort(),
  [exitForms]);

  const uniqueLocations = useMemo(() => {
    const locs = exitForms.map(form => {
      if (form.location) return form.location;
      const emp = employees.find(e => e.employeeId === form.employeeId?.employeeId);
      return emp?.location;
    }).filter(Boolean) as string[];
    
    // Normalize and unique
    const uniqueMap = new Map();
    locs.forEach(l => {
      if(l) uniqueMap.set(l.toLowerCase(), l);
    });
    return Array.from(uniqueMap.values()).sort();
  }, [exitForms, employees]);

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'submitted', label: 'Submitted' },
    { value: 'under_review', label: 'Under Review' },
    { value: 'clearance_in_progress', label: 'Clearance In Progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'rejected', label: 'Rejected' }
  ];


  const resolveApproverRole = (rawApprover?: string, dept?: string): string => {
    const deptFallback: Record<string, string> = {
      it: 'IT Admin',
      hr: 'HR',
      finance: 'Finance',
      admin: 'Admin',
      manager: 'Manager',
      team_lead: 'Team Lead',
    };
    const fallbackRole = deptFallback[(dept || '').toLowerCase()] || 'Admin';
    const raw = (rawApprover || '').trim();
    if (!raw) return fallbackRole;

    const roleKeywords = ['admin', 'hr', 'it admin', 'manager', 'director', 'team lead', 'finance', 'lead'];
    if (roleKeywords.includes(raw.toLowerCase())) {
      return raw;
    }

    const empMatch = employees.find(
      e => (e.name || '').trim().toLowerCase() === raw.toLowerCase()
    );
    if (empMatch?.position) {
      return empMatch.position;
    }

    return fallbackRole;
  };

  const getMatchedEmployee = (form: ExitForm): Employee | undefined => {
    const empCode = (form.employeeId?.employeeId || form.employeeDetails?.employeeId || '').trim().toLowerCase();
    if (empCode) {
      const byId = employees.find(e => (e.employeeId || '').trim().toLowerCase() === empCode);
      if (byId) return byId;
    }
    const empName = (form.employeeName || '').trim().toLowerCase();
    if (empName) {
      return employees.find(e => (e.name || '').trim().toLowerCase() === empName);
    }
    return undefined;
  };

  const getEmployeePhotoUri = (form: ExitForm): string | null => {
    const matched = getMatchedEmployee(form);
    const raw =
      form.employeeId?.profilePicture ||
      form.employeeId?.photo ||
      form.employeeDetails?.profilePicture ||
      form.employeeDetails?.photo ||
      matched?.profilePicture ||
      '';
    if (!raw) return null;
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) {
      return raw;
    }
    const cleanPath = raw.startsWith('/') ? raw : `/${raw}`;
    return `${BASE_URL}${cleanPath}`;
  };

  const parseSafeDate = (val?: string | Date | null): Date | null => {
    if (!val) return null;
    if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
    const s = String(val).trim();
    if (!s || s === 'null' || s === 'undefined') return null;

    // Handle YYYY-MM-DD (avoid timezone shifts)
    const ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (ymd) {
      const d = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
      return isNaN(d.getTime()) ? null : d;
    }

    // Handle DD-MM-YYYY or DD/MM/YYYY
    const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (dmy) {
      const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
      return isNaN(d.getTime()) ? null : d;
    }

    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  };

  const formatOrdinalDate = (dateObj: Date | null): string => {
    if (!dateObj || isNaN(dateObj.getTime())) return '-';
    const day = dateObj.getDate();
    const mod100 = day % 100;
    const suffix =
      mod100 >= 11 && mod100 <= 13
        ? 'th'
        : day % 10 === 1
        ? 'st'
        : day % 10 === 2
        ? 'nd'
        : day % 10 === 3
        ? 'rd'
        : 'th';
    const month = dateObj.toLocaleDateString('en-GB', { month: 'long' });
    const year = dateObj.getFullYear();
    return `${day}${suffix} ${month} ${year}`;
  };

  const calculateServicePeriod = (start: Date | null, end: Date | null): { years: number; months: number } => {
    if (!start || !end || isNaN(start.getTime()) || isNaN(end.getTime())) {
      return { years: 0, months: 0 };
    }
    let years = end.getFullYear() - start.getFullYear();
    let months = end.getMonth() - start.getMonth();
    if (end.getDate() < start.getDate()) {
      months -= 1;
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years < 0) return { years: 0, months: 0 };
    return { years, months };
  };

  const buildLetterData = (form: ExitForm, empOverride?: any): LetterData => {
    const matched = empOverride || getMatchedEmployee(form);

    const rawJoinDate =
      empOverride?.dateOfJoining ||
      matched?.dateOfJoining ||
      form.employeeId?.dateOfJoining ||
      form.dateOfJoining ||
      empOverride?.dateofjoin ||
      matched?.dateofjoin ||
      form.employeeId?.dateofjoin ||
      empOverride?.hireDate ||
      empOverride?.doj ||
      empOverride?.joiningDate ||
      empOverride?.date_of_joining ||
      form.employeeDetails?.dateOfJoining ||
      form.joinDate ||
      '';

    const rawEndDate =
      form.lastWorkingDayConfirmed ||
      matched?.lastWorkingDay ||
      matched?.exitDate ||
      form.employeeId?.lastWorkingDay ||
      form.employeeId?.exitDate ||
      form.proposedLastWorkingDay ||
      form.completedDate ||
      '';

    const joinDate = parseSafeDate(rawJoinDate);
    const lwd = parseSafeDate(rawEndDate);
    const { years, months } = calculateServicePeriod(joinDate, lwd);

    const genderLower = (matched?.gender || form.employeeId?.gender || '').toLowerCase();
    const isFemale = genderLower === 'female' || genderLower === 'f';

    return {
      date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      employeeName: form.employeeName,
      employeeAddress: form.employeeDetails?.address || 'Not specified',
      employeePhone: form.employeeDetails?.phone || 'Not specified',
      employeeId: form.employeeId?.employeeId || form.employeeDetails?.employeeId || '',
      designation:
        form.employeeDetails?.position ||
        form.position ||
        form.employeeId?.position ||
        form.employeeId?.designation ||
        matched?.position ||
        '',
      department:
        form.employeeDetails?.department ||
        form.department ||
        form.division ||
        form.employeeId?.department ||
        matched?.department ||
        '',
      joinDate: joinDate ? joinDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : '-',
      lastWorkingDate: lwd ? lwd.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }) : '-',
      joinDateOrdinal: formatOrdinalDate(joinDate),
      lastWorkingDateOrdinal: formatOrdinalDate(lwd),
      salutation: isFemale ? 'Ms.' : 'Mr.',
      pronounPossessive: isFemale ? 'her' : 'his',
      pronounObject: isFemale ? 'her' : 'him',
      yearsOfService: years,
      monthsOfService: months,
      companyName: companyName,
      companyAddress: companyAddress,
      hrManager: hrManager,
      resignationDate: (parseSafeDate(form.createdAt || form.resignationDate) || new Date()).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      finalSettlement: 'Full and final settlement has been processed.',
      assetsReturned: 'All company assets have been returned.',
      formalityCompleted: 'All exit formalities have been completed.'
    };
  };

  const resolveEmployeeForLetter = async (form: ExitForm) => {
    const matched = getMatchedEmployee(form);
    const lookupId = form.employeeId?._id || form.employeeId?.employeeId || form.employeeDetails?.employeeId;
    if (lookupId) {
      try {
        const res = await employeeAPI.getEmployeeById(lookupId);
        if (res?.data) {
          return { ...matched, ...res.data };
        }
      } catch {
        // Fallback to matched employee from list
      }
    }
    return matched;
  };

  const handleGenerateRelievingLetter = async (form: ExitForm) => {
    if (form.status !== 'completed') {
      Alert.alert('Warning', 'Relieving letter can only be generated for completed exit requests.');
      return;
    }
    const emp = await resolveEmployeeForLetter(form);
    setLetterData(buildLetterData(form, emp));
    setShowRelievingLetter(true);
  };

  const handleGenerateExperienceLetter = async (form: ExitForm) => {
    if (form.status !== 'completed') {
      Alert.alert('Warning', 'Experience letter can only be generated for completed exit requests.');
      return;
    }
    const emp = await resolveEmployeeForLetter(form);
    setLetterData(buildLetterData(form, emp));
    setShowExperienceLetter(true);
  };

  const formatSalaryMonth = (ym?: string) => {
    if (!ym) return '-';
    const parts = String(ym).split('-');
    if (parts.length !== 2) return ym;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec'];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${months[mIdx] || parts[1]} ${parts[0]}`;
  };

  const formatINR = (val?: number) => {
    const num = Math.round(Number(val) || 0);
    return num.toLocaleString('en-IN');
  };

  const handleOpenDepartureRecords = async (form: ExitForm) => {
    const emp = await resolveEmployeeForLetter(form);
    const empCode = form.employeeId?.employeeId || form.employeeDetails?.employeeId || emp?.employeeId || '';
    const empName = form.employeeName || emp?.name || '-';
    const division = form.division || form.department || emp?.division || emp?.department || '-';
    const position = form.position || form.employeeDetails?.position || form.employeeId?.position || form.employeeId?.designation || emp?.position || emp?.designation || '-';
    const location = form.location || form.employeeDetails?.location || form.employeeId?.location || emp?.location || '-';

    setDepartureEmployee({
      employeeId: empCode || '-',
      name: empName,
      division,
      position,
      location,
      photoUri: getEmployeePhotoUri(form),
    });
    setDepartureHistory([]);
    setShowDepartureRecords(true);

    if (!empCode) return;
    setDepartureLoading(true);
    try {
      const res = await monthlyPayrollAPI.getEmployeeHistory(empCode);
      const list = Array.isArray(res.data) ? res.data : (res.data?.data || []);
      const sorted = [...list].sort((a, b) =>
        String(a.salaryMonth || '').localeCompare(String(b.salaryMonth || ''))
      );
      setDepartureHistory(sorted);
    } catch (error) {
      console.error('Error fetching departure records:', error);
      Alert.alert('Error', 'Failed to load salary history for this employee.');
    } finally {
      setDepartureLoading(false);
    }
  };

  const buildLetterHtml = (bodyHtml: string) => `
    <html>
      <head>
        <style>
          * { box-sizing: border-box; }
          body { font-family: Arial, sans-serif; margin: 0; padding: 0; color: #111827; background: #ffffff; }
          .page { position: relative; min-height: 100vh; display: flex; flex-direction: column; justify-content: space-between; }
          .header-wrap { position: relative; width: 100%; height: 112px; background: #ffffff; overflow: hidden; }
          .header-orange-top { position: absolute; top: 0; right: 0; width: 58%; height: 22px; background: #f37021; }
          .header-navy { position: absolute; top: 0; left: 0; width: 54%; height: 106px; background: #1e2b58; clip-path: polygon(0 0, 92% 0, 100% 50%, 88% 100%, 0 100%); display: flex; align-items: center; padding: 0 24px; gap: 14px; z-index: 2; }
          .header-orange-slash { position: absolute; top: 0; left: 46%; width: 14%; height: 106px; background: #f37021; clip-path: polygon(45% 0, 65% 0, 100% 50%, 60% 100%, 40% 100%, 80% 50%); z-index: 1; }
          .logo-text-title { color: #ffffff; font-size: 32px; font-weight: 800; letter-spacing: 2px; line-height: 1; }
          .logo-text-sub { color: #f37021; font-size: 9px; font-weight: 700; letter-spacing: 1.5px; margin-top: 4px; }
          .contact-info { position: absolute; top: 32px; right: 24px; text-align: right; font-size: 11px; color: #1f2937; line-height: 1.45; z-index: 3; }
          .contact-row { display: flex; align-items: center; justify-content: flex-end; gap: 8px; margin-bottom: 4px; font-weight: 600; }
          .contact-icon { display: inline-flex; width: 18px; height: 18px; border-radius: 50%; background: #1e2b58; color: #ffffff; align-items: center; justify-content: center; font-size: 10px; }
          .watermark { position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); opacity: 0.06; z-index: 0; pointer-events: none; }
          .content { position: relative; z-index: 1; padding: 28px 44px 20px 44px; flex: 1; }
          .date-row { text-align: right; font-size: 13px; margin-bottom: 26px; }
          .to-section { margin-bottom: 24px; font-size: 14px; }
          .subject { font-weight: bold; margin-bottom: 20px; font-size: 14px; }
          .title-center { text-align: center; font-size: 15px; font-weight: bold; text-decoration: underline; margin: 10px 0 28px 0; letter-spacing: 0.4px; }
          .body-text { font-size: 14px; line-height: 1.75; text-align: left; }
          .body-text p { margin: 0 0 16px 0; }
          .signature { margin-top: 60px; text-align: left; }
          .signature-company { font-style: italic; font-size: 12px; color: #374151; margin-bottom: 6px; }
          .signature-svg { display: block; margin: 2px 0 4px 0; }
          .signature-line { width: 190px; border-top: 1px solid #374151; margin-bottom: 6px; }
          .signature-title { font-weight: bold; font-size: 13px; color: #111827; }
          .footer-wrap { position: relative; width: 100%; height: 64px; margin-top: 24px; overflow: hidden; }
          .footer-orange { position: absolute; bottom: 0; left: 0; width: 100%; height: 20px; background: #f37021; }
          .footer-navy { position: absolute; bottom: 0; right: 0; width: 48%; height: 56px; background: #1e2b58; clip-path: polygon(10% 0, 100% 0, 100% 100%, 0 100%); color: #ffffff; display: flex; flex-direction: column; justify-content: center; align-items: flex-end; padding: 6px 24px; font-size: 11px; line-height: 1.4; }
        </style>
      </head>
      <body>
        <div class="page">
          <div class="header-wrap">
            <div class="header-orange-top"></div>
            <div class="header-orange-slash"></div>
            <div class="header-navy">
              <svg width="52" height="40" viewBox="0 0 80 60" fill="none">
                <path d="M8 38 L28 12 L40 12 L40 48 L18 48 Z" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" fill="none"/>
                <path d="M46 12 L58 12 L74 34 L64 48 L46 48 Z" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" fill="none"/>
              </svg>
              <div>
                <div class="logo-text-title">CALDIM</div>
                <div class="logo-text-sub">ENGINEERING PRIVATE LIMITED</div>
              </div>
            </div>
            <div class="contact-info">
              <div class="contact-row"><span>044-47860455</span><span class="contact-icon">&#9742;</span></div>
              <div class="contact-row"><span>No.118, Minimac Center, Arcot Road,<br/>Valasaravakkam, Chennai - 600 087.</span><span class="contact-icon">&#9906;</span></div>
            </div>
          </div>

          <div class="watermark">
            <svg width="320" height="240" viewBox="0 0 80 60" fill="none">
              <path d="M8 38 L28 12 L40 12 L40 48 L18 48 Z" stroke="#1e2b58" stroke-width="6" stroke-linejoin="round" fill="none"/>
              <path d="M46 12 L58 12 L74 34 L64 48 L46 48 Z" stroke="#f37021" stroke-width="6" stroke-linejoin="round" fill="none"/>
            </svg>
          </div>

          ${bodyHtml}

          <div class="footer-wrap">
            <div class="footer-orange"></div>
            <div class="footer-navy">
              <div>Website : www.caldimengg.com</div>
              <div>CIN U74999TN2016PTC110683</div>
            </div>
          </div>
        </div>
      </body>
    </html>
  `;

  const downloadPdfLetter = async (htmlContent: string, fileName: string) => {
    try {
      const file = await generatePDF({
        html: htmlContent,
        fileName,
        directory: 'Documents',
      });
      try {
        await FileViewer.open(file.filePath, { showOpenWithDialog: true });
      } catch (e) {
        Alert.alert('Error', 'No app found to open this file. Please install a viewer.');
      }
    } catch (error: any) {
      if (error.message && error.message.includes('User did not share')) {
        return;
      }
      console.error('Error generating PDF:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    }
  };

  const resolvedFallbackSignatureUri = Image.resolveAssetSource(BALA_SIGNATURE_IMAGE)?.uri || '';
  const effectiveSignatureUri = directorSignatureUri || resolvedFallbackSignatureUri;

  const SIGNATURE_HTML = `
    <div class="signature">
      <div class="signature-company">For Caldim Engineering Private.Ltd</div>
      ${
        effectiveSignatureUri
          ? `<img class="signature-svg" src="${effectiveSignatureUri}" style="max-width: 160px; max-height: 48px; object-fit: contain;" />`
          : `<svg class="signature-svg" width="150" height="44" viewBox="0 0 180 56" fill="none">
              <path d="M18 40 C10 38, 12 20, 26 11 C34 6, 38 14, 30 26 C24 35, 16 42, 22 44 C28 46, 36 34, 42 30" stroke="#1f2937" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M52 16 L52 40 M52 20 C62 16, 68 23, 56 28 C68 30, 68 39, 52 40" stroke="#1f2937" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
              <path d="M70 36 C74 30, 80 30, 80 35 C80 39, 73 40, 71 36 C78 36, 86 20, 92 12 C90 22, 86 36, 94 37 C100 38, 108 32, 122 33 C132 34, 142 33, 154 32" stroke="#1f2937" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>`
      }
      <div class="signature-line"></div>
      <div class="signature-title">Authorized Signatory</div>
    </div>
  `;

  const formatLetterFileName = (prefix: string, empId?: string, empName?: string) => {
    const clean = (val?: string) =>
      (val || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    return [prefix, clean(empId), clean(empName)].filter(Boolean).join('_');
  };

  const downloadRelievingLetter = async () => {
    if (!letterData) return;
    const bodyHtml = `
      <div class="content">
        <div class="date-row">Date: <strong>${letterData.date}</strong></div>
        <div class="to-section">
          <div><strong>To:</strong></div>
          <div style="font-size: 16px; font-weight: bold; margin-top: 8px;">${letterData.employeeName}</div>
          <div>${letterData.designation}</div>
        </div>
        <div class="subject">SUBJECT: <span style="font-weight: normal;">Relieving Order</span></div>
        <div class="body-text">
          <p>Dear <strong>${letterData.employeeName}</strong>,</p>
          <p>This is to acknowledge the receipt of your resignation letter dated <strong>${letterData.resignationDate}</strong>.</p>
          <p>While accepting the same, we thank you very much for the close association you had with us during the tenure from <strong>${letterData.joinDateOrdinal}</strong> to <strong>${letterData.lastWorkingDateOrdinal}</strong> as a <strong>${letterData.designation}</strong>. You have been relieved from your service with effect from the closing working hours of <strong>${letterData.lastWorkingDateOrdinal}</strong> and your work with us is found to be satisfactory.</p>
          <p>We wish you all the best in your future career.</p>
          <p>Thanking you,</p>
        </div>
        ${SIGNATURE_HTML}
      </div>
    `;
    await downloadPdfLetter(
      buildLetterHtml(bodyHtml),
      formatLetterFileName('Relieving_Letter', letterData.employeeId, letterData.employeeName)
    );
  };

  const downloadExperienceLetter = async () => {
    if (!letterData) return;
    const yearLabel = letterData.yearsOfService === 1 ? 'year' : 'years';
    const monthLabel = letterData.monthsOfService === 1 ? 'month' : 'months';
    const bodyHtml = `
      <div class="content">
        <div class="date-row">Date: <strong>${letterData.date}</strong></div>
        <div class="title-center">TO WHOMSOEVER IT MAY CONCERN</div>
        <div class="body-text">
          <p>This is to certify that <strong>${letterData.salutation} ${letterData.employeeName}</strong> has worked as a <strong>${letterData.designation || 'Employee'}</strong> in our organization from <strong>${letterData.joinDateOrdinal}</strong> to <strong>${letterData.lastWorkingDateOrdinal}</strong>. During ${letterData.pronounPossessive} tenure, ${letterData.pronounPossessive} performance and conduct were found to be satisfactory.</p>
          <p>The total period of employment with our organization is <strong>${letterData.yearsOfService} ${yearLabel} ${letterData.monthsOfService} ${monthLabel}</strong>.</p>
          <p>We wish ${letterData.pronounObject} all success in ${letterData.pronounPossessive} future endeavors.</p>
          <p>Thanking you,</p>
        </div>
        ${SIGNATURE_HTML}
      </div>
    `;
    await downloadPdfLetter(
      buildLetterHtml(bodyHtml),
      formatLetterFileName('Experience_Letter', letterData.employeeId, letterData.employeeName)
    );
  };

  const handleManagerApprove = (formId: string) => {
    Alert.alert(
      'Manager Approval',
      'Are you sure you want to approve this exit request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve',
          onPress: async () => {
            setActionLoading(true);
            try {
              await exitFormalityAPI.managerApprove(formId);
              Alert.alert('Success', 'Manager approval recorded.');
              fetchExitForms();
              setSelectedForm(null);
            } catch (error: any) {
              console.error('Manager approval failed:', error);
              Alert.alert('Error', error.response?.data?.error || 'Failed to approve');
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleHRApprove = (formId: string) => {
    Alert.alert(
      'Final Approval',
      'Confirm FINAL approval and completion of exit?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve & Complete',
          onPress: async () => {
            setActionLoading(true);
            try {
              await exitFormalityAPI.approve(formId);
              Alert.alert('Success', 'Exit process completed successfully.');
              fetchExitForms();
              setSelectedForm(null);
            } catch (error: any) {
              console.error('HR approval failed:', error);
              Alert.alert('Error', error.response?.data?.error || 'Failed to complete');
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleDelete = (formId: string) => {
    Alert.alert(
      'Delete Exit Request',
      'Are you sure you want to delete this exit request? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await exitFormalityAPI.remove(formId);
              Alert.alert('Success', 'Exit request deleted.');
              fetchExitForms();
              if (selectedForm?._id === formId) setSelectedForm(null);
            } catch (error: any) {
              console.error('Delete failed:', error);
              Alert.alert('Error', error.response?.data?.error || 'Failed to delete');
            } finally {
              setActionLoading(false);
            }
          }
        }
      ]
    );
  };

  const handleReject = (formId: string) => {
    setRejectModal({ visible: true, formId, reason: '' });
  };

  const submitRejection = async () => {
    if (!rejectModal.reason) {
      Alert.alert('Error', 'Please enter a reason for rejection');
      return;
    }
    
    if (!rejectModal.formId) {
      Alert.alert('Error', 'Invalid form ID');
      return;
    }
    
    setActionLoading(true);
    try {
      await exitFormalityAPI.reject(rejectModal.formId, rejectModal.reason);
      Alert.alert('Success', 'Exit request rejected/cancelled.');
      fetchExitForms();
      setSelectedForm(null);
      setRejectModal({ visible: false, formId: null, reason: '' });
    } catch (error: any) {
      console.error('Rejection failed:', error);
      Alert.alert('Error', error.response?.data?.error || 'Failed to reject');
    } finally {
      setActionLoading(false);
    }
  };

  // open clearance modal via selected form UI interactions

  const submitClearanceUpdate = async () => {
    if (!clearanceModal.formId) {
      Alert.alert('Error', 'Invalid form ID');
      return;
    }
    
    setActionLoading(true);
    try {
      await exitFormalityAPI.updateClearance(
        clearanceModal.formId, 
        clearanceModal.department, 
        clearanceModal.status, 
        clearanceModal.remarks
      );
      const updatedForm = await exitFormalityAPI.getExitById(clearanceModal.formId);
      setSelectedForm(updatedForm.data.data);
      fetchExitForms();
      setClearanceModal({ visible: false, formId: null, department: '', status: '', remarks: '' });
      Alert.alert('Success', `Clearance updated for ${clearanceModal.department}`);
    } catch (error) {
      console.error('Clearance update failed:', error);
      Alert.alert('Error', 'Failed to update clearance');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return COLORS.green;
      case 'rejected': 
      case 'cancelled': return COLORS.red;
      case 'submitted': return COLORS.blue;
      case 'under_review': return COLORS.warning;
      case 'clearance_in_progress': return COLORS.purple;
      default: return COLORS.gray;
    }
  };

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case 'completed': return COLORS.greenLight;
      case 'rejected': 
      case 'cancelled': return COLORS.redLight;
      case 'submitted': return COLORS.blueLight;
      case 'under_review': return COLORS.yellowLight;
      case 'clearance_in_progress': return '#9b59b620';
      default: return COLORS.filterBg;
    }
  };

  const isFilterApplied = filters.employeeName || filters.employeeId || filters.division || filters.status !== 'all' || filters.location;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      <CommonHeader 
        title="Exit Approval" 
        showBack={true}
      />

      <ScrollView 
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16 }}
        showsVerticalScrollIndicator={true}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Filter Bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
            onPress={() => setShowFilterModal(true)}
          >
            <Icon name="filter-list" size={20} color={COLORS.primary} />
            <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '500', color: COLORS.textPrimary }}>Filter Options</Text>
          </TouchableOpacity>

          {isFilterApplied && (
            <TouchableOpacity 
              onPress={() => setFilters({
                employeeName: '',
                employeeId: '',
                division: '',
                status: 'all',
                location: ''
              })}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <Icon name="clear-all" size={18} color={COLORS.red} />
              <Text style={{ color: COLORS.red, fontSize: 13, marginLeft: 4 }}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Results Count */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 14, color: COLORS.textSecondary }}>
            Showing {filteredForms.length} {filteredForms.length === 1 ? 'record' : 'records'}
          </Text>
          {loading && (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={{ marginLeft: 8, color: COLORS.primary, fontSize: 12 }}>Loading...</Text>
            </View>
          )}
        </View>

        {/* Exit Forms Table */}
        {loading && !refreshing ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>Loading exit forms...</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredForms.length === 0 ? (
              <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 40, alignItems: 'center' }}>
                <Icon name="info-outline" size={40} color={COLORS.gray} />
                <Text style={{ marginTop: 12, color: COLORS.gray, fontSize: 16 }}>No exit requests found</Text>
                <Text style={{ marginTop: 4, color: COLORS.textSecondary, fontSize: 13 }}>Try adjusting your filters</Text>
              </View>
            ) : (
              filteredForms.map((form) => (
                <View
                  key={form._id}
                  style={{
                    backgroundColor: COLORS.white,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    padding: 14,
                  }}
                >
                  {/* Top Row: Name + ID + Status */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.textPrimary }} numberOfLines={1}>
                        {form.employeeName}
                      </Text>
                      <Text style={{ fontSize: 12, color: COLORS.textSecondary, marginTop: 2 }}>
                        ID: {form.employeeId?.employeeId || '-'}
                      </Text>
                    </View>

                    <View
                      style={{
                        backgroundColor: getStatusBgColor(form.status),
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 12,
                      }}
                    >
                      <Text style={{ fontSize: 11, color: getStatusColor(form.status), fontWeight: '700' }}>
                        {form.status?.toUpperCase().replace(/_/g, ' ')}
                      </Text>
                    </View>
                  </View>

                  {/* Middle Info Grid */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, marginBottom: 10, rowGap: 8 }}>
                    <View style={{ width: '50%', paddingRight: 8 }}>
                      <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Division</Text>
                      <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.textPrimary, marginTop: 2 }} numberOfLines={1}>
                        {form.department || form.division || '-'}
                      </Text>
                    </View>
                    <View style={{ width: '50%' }}>
                      <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Last Working Day</Text>
                      <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.textPrimary, marginTop: 2 }}>
                        {form.proposedLastWorkingDay ? new Date(form.proposedLastWorkingDay).toLocaleDateString() : '-'}
                      </Text>
                    </View>
                    <View style={{ width: '100%' }}>
                      <Text style={{ fontSize: 11, color: COLORS.textSecondary }}>Reason</Text>
                      <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 2 }} numberOfLines={1}>
                        {form.reasonForLeaving?.replace(/_/g, ' ') || '-'}
                      </Text>
                    </View>
                  </View>

                  {/* Bottom Row: Left-aligned Action Icons */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 }}>
                    <TouchableOpacity onPress={() => setSelectedForm(form)} style={{ padding: 8, backgroundColor: COLORS.indigoLight, borderRadius: 20 }}>
                      <Icon name="visibility" size={18} color={COLORS.indigo} />
                    </TouchableOpacity>

                    {(['projectmanager', 'teamlead', 'admin'].includes(userRole) && !form.approvedByManager && form.status !== 'completed' && form.status !== 'rejected') && (
                      <TouchableOpacity onPress={() => handleManagerApprove(form._id)} style={{ padding: 8, backgroundColor: COLORS.greenLight, borderRadius: 20 }}>
                        <Icon name="check" size={18} color={COLORS.green} />
                      </TouchableOpacity>
                    )}

                    {(['hr', 'admin'].includes(userRole) && form.status !== 'completed' && form.status !== 'rejected') && (
                      <TouchableOpacity onPress={() => handleHRApprove(form._id)} style={{ padding: 8, backgroundColor: COLORS.greenLight, borderRadius: 20 }}>
                        <Icon name="check-circle" size={18} color={COLORS.green} />
                      </TouchableOpacity>
                    )}

                    {(form.status !== 'completed' && form.status !== 'rejected' && form.status !== 'cancelled') && (
                      <TouchableOpacity onPress={() => handleReject(form._id)} style={{ padding: 8, backgroundColor: COLORS.redLight, borderRadius: 20 }}>
                        <Icon name="close" size={18} color={COLORS.red} />
                      </TouchableOpacity>
                    )}

                    {(['admin', 'hr'].includes(userRole)) && (
                      <TouchableOpacity onPress={() => handleDelete(form._id)} style={{ padding: 8, backgroundColor: COLORS.redLight, borderRadius: 20 }}>
                        <Icon name="delete" size={18} color={COLORS.red} />
                      </TouchableOpacity>
                    )}

                    {form.status === 'completed' && (
                      <TouchableOpacity onPress={() => handleGenerateRelievingLetter(form)} style={{ padding: 8, backgroundColor: '#9b59b620', borderRadius: 20 }}>
                        <Icon name="description" size={18} color={COLORS.purple} />
                      </TouchableOpacity>
                    )}

                    {form.status === 'completed' && (
                      <TouchableOpacity onPress={() => handleGenerateExperienceLetter(form)} style={{ padding: 8, backgroundColor: '#E0F2FE', borderRadius: 20 }}>
                        <Icon name="workspace-premium" size={18} color="#0284C7" />
                      </TouchableOpacity>
                    )}

                    {form.status === 'completed' && (
                      <TouchableOpacity onPress={() => handleOpenDepartureRecords(form)} style={{ padding: 8, backgroundColor: '#FFF7ED', borderRadius: 20 }}>
                        <Icon name="receipt-long" size={18} color="#EA580C" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Details Modal - Web-style Exit Request Details */}
      <Modal
        visible={selectedForm !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedForm(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)' }}>
          <View style={{ flex: 1, backgroundColor: '#F8FAFC', marginTop: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' }}>
            {selectedForm && (() => {
              const matchedEmp = getMatchedEmployee(selectedForm);
              const photoUri = getEmployeePhotoUri(selectedForm);
              const empCode = selectedForm.employeeId?.employeeId || selectedForm.employeeDetails?.employeeId || '-';
              const emailVal = selectedForm.email || selectedForm.employeeDetails?.email || selectedForm.employeeId?.email || matchedEmp?.email || '-';
              const divisionVal = selectedForm.division || selectedForm.department || selectedForm.employeeDetails?.department || matchedEmp?.division || matchedEmp?.department || '-';
              const positionVal = selectedForm.position || selectedForm.employeeDetails?.position || selectedForm.employeeId?.position || selectedForm.employeeId?.designation || matchedEmp?.position || '-';
              const rawDoj =
                matchedEmp?.dateOfJoining ||
                selectedForm.employeeId?.dateOfJoining ||
                selectedForm.employeeId?.dateofjoin ||
                selectedForm.dateOfJoining ||
                selectedForm.employeeDetails?.dateOfJoining ||
                selectedForm.joinDate;
              const parsedDoj = parseSafeDate(rawDoj);
              const dojVal = parsedDoj ? parsedDoj.toLocaleDateString('en-GB') : '-';
              const locationVal = selectedForm.location || selectedForm.employeeDetails?.location || selectedForm.employeeId?.location || matchedEmp?.location || '-';
              const rawLwd =
                selectedForm.lastWorkingDayConfirmed ||
                matchedEmp?.lastWorkingDay ||
                matchedEmp?.exitDate ||
                selectedForm.employeeId?.lastWorkingDay ||
                selectedForm.employeeId?.exitDate ||
                selectedForm.proposedLastWorkingDay;
              const parsedLwd = parseSafeDate(rawLwd);
              const lwdVal = parsedLwd
                ? parsedLwd.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
                : '-';
              const submittedRaw = selectedForm.submittedDate || selectedForm.createdAt || selectedForm.resignationDate;
              const submittedVal = submittedRaw
                ? new Date(submittedRaw).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
                : '-';
              const stageVal = selectedForm.currentStage || selectedForm.status || '-';

              return (
                <>
                  {/* Gradient Header */}
                  <LinearGradient
                    colors={['#1E3A8A', '#4F46E5', '#EA580C']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 }}>
                      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                        {photoUri ? (
                          <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                        ) : (
                          <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 16 }}>
                            {(selectedForm.employeeName || 'E').charAt(0).toUpperCase()}
                          </Text>
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.white }} numberOfLines={1}>
                          {selectedForm.employeeName?.toUpperCase()}
                        </Text>
                        <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.88)', marginTop: 2 }}>
                          Exit Request Details • ID: {empCode}
                        </Text>
                      </View>
                    </View>
                    <TouchableOpacity
                      onPress={() => setSelectedForm(null)}
                      style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.65)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)' }}
                    >
                      <Icon name="close" size={18} color={COLORS.white} />
                    </TouchableOpacity>
                  </LinearGradient>

                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
                    {/* Card 1: EMPLOYEE PROFILE INFORMATION */}
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                        <Icon name="person-outline" size={18} color={COLORS.indigo} />
                        <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#1E293B', letterSpacing: 0.6 }}>
                          EMPLOYEE PROFILE INFORMATION
                        </Text>
                      </View>

                      {/* Employee Photo */}
                      <View style={{ alignItems: 'center', marginBottom: 14 }}>
                        <View style={{ width: 92, height: 108, borderRadius: 10, borderWidth: 1, borderColor: '#CBD5E1', backgroundColor: '#F1F5F9', overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }}>
                          {photoUri ? (
                            <Image source={{ uri: photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                          ) : (
                            <Icon name="person" size={44} color="#94A3B8" />
                          )}
                        </View>
                        <Text style={{ fontSize: 11, color: '#64748B', marginTop: 6 }}>Employee Photo</Text>
                      </View>

                      {/* 8-Tile Grid */}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
                        {[
                          { label: 'EMPLOYEE ID', value: empCode },
                          { label: 'EMPLOYEE NAME', value: selectedForm.employeeName || '-' },
                          { label: 'EMAIL', value: emailVal },
                          { label: 'DIVISION / DEPT', value: divisionVal },
                          { label: 'POSITION / ROLE', value: positionVal },
                          { label: 'DATE OF JOINING', value: dojVal },
                          { label: 'LOCATION', value: locationVal },
                        ].map((item, idx) => (
                          <View key={idx} style={{ width: '50%', padding: 4 }}>
                            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, minHeight: 58, justifyContent: 'center' }}>
                              <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', letterSpacing: 0.4, marginBottom: 3 }}>
                                {item.label}
                              </Text>
                              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }} numberOfLines={1}>
                                {item.value}
                              </Text>
                            </View>
                          </View>
                        ))}

                        {/* STATUS / STAGE Tile */}
                        <View style={{ width: '50%', padding: 4 }}>
                          <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, minHeight: 58, justifyContent: 'center' }}>
                            <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', letterSpacing: 0.4, marginBottom: 4 }}>
                              STATUS / STAGE
                            </Text>
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
                              <View style={{ backgroundColor: getStatusBgColor(selectedForm.status), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 }}>
                                <Text style={{ fontSize: 10, fontWeight: '700', color: getStatusColor(selectedForm.status) }}>
                                  {selectedForm.status?.toUpperCase().replace(/_/g, ' ')}
                                </Text>
                              </View>
                              <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 }}>
                                <Text style={{ fontSize: 10, fontWeight: '600', color: '#4338CA' }}>
                                  {stageVal}
                                </Text>
                              </View>
                            </View>
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Card 2: SEPARATION DETAILS */}
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                        <Icon name="description" size={18} color={COLORS.indigo} />
                        <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#1E293B', letterSpacing: 0.6 }}>
                          SEPARATION DETAILS
                        </Text>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 8 }}>
                        <View style={{ width: '50%', padding: 4 }}>
                          <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
                            <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', marginBottom: 4 }}>PROPOSED LAST WORKING DAY</Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>{lwdVal}</Text>
                          </View>
                        </View>
                        <View style={{ width: '50%', padding: 4 }}>
                          <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
                            <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', marginBottom: 4 }}>SUBMITTED DATE</Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>{submittedVal}</Text>
                          </View>
                        </View>
                        <View style={{ width: '100%', padding: 4 }}>
                          <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}>
                            <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', marginBottom: 4 }}>REASON FOR EXIT</Text>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.indigo }}>
                              {(selectedForm.reasonForLeaving || '-').replace(/_/g, ' ').toUpperCase()}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 12 }}>
                        <Text style={{ fontSize: 10, fontWeight: '600', color: '#64748B', marginBottom: 6 }}>DETAILED COMMENTS / REASON</Text>
                        <Text style={{ fontSize: 13, color: '#334155', lineHeight: 20 }}>
                          {selectedForm.reasonDetails || 'No detailed comments provided.'}
                        </Text>
                      </View>
                    </View>

                    {/* Card 3: COMPANY ASSETS RETURN LIST */}
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                        <Icon name="check-circle-outline" size={18} color={COLORS.indigo} />
                        <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#1E293B', letterSpacing: 0.6 }}>
                          COMPANY ASSETS RETURN LIST
                        </Text>
                      </View>

                      {selectedForm.assetsToReturn && selectedForm.assetsToReturn.length > 0 ? (
                        selectedForm.assetsToReturn.map((asset, idx) => {
                          const parts = (asset.assetDetails || '').split(' || ').map(p => p.trim());
                          const formattedType = asset.assetType
                            ? asset.assetType.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase())
                            : '';
                          const itemName = asset.item || parts[0] || asset.type || formattedType || 'Company Asset';
                          const categoryVal = asset.category || parts[1] || (parts[0] ? formattedType : '') || '';
                          const serialVal = asset.serialNumber || parts[2] || '';
                          const remarksVal = asset.remarks || parts[3] || '';
                          const isReturned = asset.returned === true || asset.status === 'Returned';

                          return (
                            <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                              <View style={{ flex: 1, marginRight: 8 }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                                  {itemName}
                                </Text>
                                <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                                  {[categoryVal, serialVal ? `S/N: ${serialVal}` : ''].filter(Boolean).join(' • ') || 'Standard asset'}
                                </Text>
                                {!!remarksVal && (
                                  <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{remarksVal}</Text>
                                )}
                              </View>
                              <View style={{ backgroundColor: isReturned ? COLORS.greenLight : COLORS.yellowLight, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 }}>
                                <Text style={{ fontSize: 11, fontWeight: '600', color: isReturned ? COLORS.green : COLORS.warning }}>
                                  {asset.status || (isReturned ? 'Returned' : 'Pending')}
                                </Text>
                              </View>
                            </View>
                          );
                        })
                      ) : (
                        <Text style={{ fontSize: 13, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 }}>
                          No custom assets listed. Standard ID Card and assigned hardware required upon departure.
                        </Text>
                      )}

                      {/* IT Clearance Summary Bar */}
                      {(() => {
                        const itDept = (selectedForm.clearanceDepartments || []).find(
                          c => c.department?.toLowerCase() === 'it'
                        );
                        const itInfo = selectedForm.itAssetClearanceInfo;
                        const deptStatusLower = (itDept?.status || '').toLowerCase();
                        const infoStatusLower = (itInfo?.status || '').toLowerCase();

                        const itStatus =
                          infoStatusLower === 'completed' || infoStatusLower === 'approved'
                            ? itInfo!.status!
                            : deptStatusLower === 'approved' || deptStatusLower === 'completed' || deptStatusLower === 'cleared'
                            ? itDept!.status
                            : itInfo?.status || itDept?.status || selectedForm.itClearance?.status || 'Pending';

                        const rawClearedBy = itInfo?.completedBy || itDept?.approvedBy || itDept?.clearedBy || selectedForm.itClearance?.clearedBy;
                        const clearedByRole = resolveApproverRole(rawClearedBy, 'it');

                        const rawClearedDate = itInfo?.completedDate || itDept?.approvedDate || itDept?.approvedAt || itDept?.clearedAt || selectedForm.itClearance?.clearedDate;
                        const parsedClearedDate = parseSafeDate(rawClearedDate);
                        const clearedDate = parsedClearedDate ? parsedClearedDate.toLocaleDateString('en-GB') : '-';

                        return (
                          <View style={{ marginTop: 10, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0', borderRadius: 8, padding: 10, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}>
                            <Text style={{ fontSize: 12, color: '#166534', fontWeight: '600' }}>
                              IT Clearance Status: <Text style={{ fontWeight: '700', textTransform: 'capitalize' }}>{itStatus}</Text>
                            </Text>
                            <Text style={{ fontSize: 12, color: '#334155' }}>
                              <Text style={{ fontWeight: '600' }}>Cleared By:</Text> {clearedByRole}
                            </Text>
                            <Text style={{ fontSize: 12, color: '#334155' }}>
                              <Text style={{ fontWeight: '600' }}>Cleared Date:</Text> {clearedDate}
                            </Text>
                          </View>
                        );
                      })()}
                    </View>

                    {/* Card 4: DEPARTMENT CLEARANCES STATUS */}
                    {(selectedForm.clearanceDepartments || []).length > 0 && (
                      <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                          <Icon name="check-circle-outline" size={18} color={COLORS.indigo} />
                          <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#1E293B', letterSpacing: 0.6 }}>
                            DEPARTMENT CLEARANCES STATUS
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
                          {(selectedForm.clearanceDepartments || []).map((c, i) => {
                            const isCleared = ['approved', 'cleared'].includes((c.status || '').toLowerCase());
                            const rawApprover = c.approvedBy || c.clearedBy;
                            const approverRole = rawApprover ? resolveApproverRole(rawApprover, c.department) : '';
                            const actionDate = c.approvedDate || c.approvedAt || c.clearedAt || c.updatedAt;
                            const parsedActionDate = parseSafeDate(actionDate);
                            const canEditClearance = ['admin', 'hr'].includes(userRole);
                            return (
                              <View key={i} style={{ width: '100%', padding: 4 }}>
                                <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 10, padding: 12 }}>
                                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#0F172A' }}>
                                      {c.department?.toUpperCase()} CLEARANCE
                                    </Text>
                                    <View style={{ backgroundColor: isCleared ? '#DCFCE7' : '#FEF3C7', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                                      <Text style={{ fontSize: 11, fontWeight: '700', color: isCleared ? '#15803D' : '#B45309', textTransform: 'lowercase' }}>
                                        {c.status || 'pending'}
                                      </Text>
                                    </View>
                                  </View>

                                  {!!approverRole && (
                                    <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>
                                      Approved by: <Text style={{ fontWeight: '700', color: '#1E293B' }}>{approverRole}</Text>
                                    </Text>
                                  )}
                                  {!!parsedActionDate && (
                                    <Text style={{ fontSize: 11, color: '#64748B', marginTop: 1 }}>
                                      {parsedActionDate.toLocaleDateString('en-GB')}
                                    </Text>
                                  )}

                                  {canEditClearance && (
                                    <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 }}>
                                      <TouchableOpacity
                                        onPress={() =>
                                          setClearanceModal({
                                            visible: true,
                                            formId: selectedForm._id,
                                            department: c.department,
                                            status: 'approved',
                                            remarks: c.remarks || '',
                                          })
                                        }
                                        style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                                      >
                                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>Approve</Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity
                                        onPress={() =>
                                          setClearanceModal({
                                            visible: true,
                                            formId: selectedForm._id,
                                            department: c.department,
                                            status: 'pending',
                                            remarks: c.remarks || '',
                                          })
                                        }
                                        style={{ backgroundColor: '#FEF3C7', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
                                      >
                                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#B45309' }}>Set Pending</Text>
                                      </TouchableOpacity>
                                    </View>
                                  )}
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    )}

                    {/* Card 5: EXPERIENCE FEEDBACK */}
                    {(!!selectedForm.feedback || !!selectedForm.suggestions) && (
                      <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#4F46E5', letterSpacing: 0.5, marginBottom: 6 }}>
                          EXPERIENCE FEEDBACK
                        </Text>
                        {!!selectedForm.feedback && (
                          <Text style={{ fontSize: 13, color: '#334155', lineHeight: 20 }}>
                            {selectedForm.feedback}
                          </Text>
                        )}
                        {!!selectedForm.suggestions && (
                          <View style={{ marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: '#64748B', marginBottom: 3 }}>SUGGESTIONS</Text>
                            <Text style={{ fontSize: 13, color: '#334155', lineHeight: 20 }}>
                              {selectedForm.suggestions}
                            </Text>
                          </View>
                        )}
                      </View>
                    )}

                    {/* Action Buttons */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 4, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#E2E8F0' }}>
                      {/* Manager Approve */}
                      {(['projectmanager', 'teamlead', 'admin'].includes(userRole) && !selectedForm.approvedByManager && selectedForm.status !== 'completed' && selectedForm.status !== 'rejected') && (
                        <TouchableOpacity
                          onPress={() => handleManagerApprove(selectedForm._id)}
                          disabled={actionLoading}
                          style={{ backgroundColor: COLORS.green, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="check" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>Manager Approve</Text>
                        </TouchableOpacity>
                      )}

                      {/* HR Approve */}
                      {(['hr', 'admin'].includes(userRole) && selectedForm.status !== 'completed' && selectedForm.status !== 'rejected') && (
                        <TouchableOpacity
                          onPress={() => handleHRApprove(selectedForm._id)}
                          disabled={actionLoading}
                          style={{ backgroundColor: COLORS.indigo, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="check-circle" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>HR Approve</Text>
                        </TouchableOpacity>
                      )}

                      {/* Reject */}
                      {(selectedForm.status !== 'completed' && selectedForm.status !== 'rejected' && selectedForm.status !== 'cancelled') && (
                        <TouchableOpacity
                          onPress={() => handleReject(selectedForm._id)}
                          disabled={actionLoading}
                          style={{ backgroundColor: COLORS.red, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="close" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>Reject</Text>
                        </TouchableOpacity>
                      )}

                      {/* Delete Request */}
                      {(['admin', 'hr'].includes(userRole)) && (
                        <TouchableOpacity
                          onPress={() => handleDelete(selectedForm._id)}
                          disabled={actionLoading}
                          style={{ backgroundColor: '#FFF5F5', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#FECACA' }}
                        >
                          <Text style={{ color: '#DC2626', fontWeight: '600' }}>Delete Request</Text>
                        </TouchableOpacity>
                      )}

                      {/* Relieving Letter */}
                      {selectedForm.status === 'completed' && (
                        <TouchableOpacity
                          onPress={() => handleGenerateRelievingLetter(selectedForm)}
                          disabled={actionLoading}
                          style={{ backgroundColor: '#9333EA', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="description" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>Relieving Letter</Text>
                        </TouchableOpacity>
                      )}

                      {/* Experience Letter */}
                      {selectedForm.status === 'completed' && (
                        <TouchableOpacity
                          onPress={() => handleGenerateExperienceLetter(selectedForm)}
                          disabled={actionLoading}
                          style={{ backgroundColor: '#2563EB', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="workspace-premium" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>Experience Letter</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </ScrollView>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Relieving & Experience Letter Modals */}
      {[
        {
          visible: showRelievingLetter,
          title: 'Relieving Letter',
          onClose: () => setShowRelievingLetter(false),
          onDownload: downloadRelievingLetter,
          shotRef: viewShotRef,
          renderBody: (ld: LetterData) => (
            <>
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontWeight: '700', fontSize: 13, color: '#111827' }}>To:</Text>
                <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 6, color: '#111827' }}>{ld.employeeName}</Text>
                <Text style={{ fontSize: 13, color: '#374151' }}>{ld.designation}</Text>
              </View>

              <Text style={{ fontWeight: '700', marginBottom: 12, fontSize: 13, color: '#111827' }}>
                SUBJECT: <Text style={{ fontWeight: '400' }}>Relieving Order</Text>
              </Text>

              <Text style={{ marginBottom: 10, fontSize: 13, color: '#111827' }}>
                Dear <Text style={{ fontWeight: '700' }}>{ld.employeeName}</Text>,
              </Text>

              <Text style={{ lineHeight: 20, marginBottom: 12, fontSize: 13, color: '#111827' }}>
                This is to acknowledge the receipt of your resignation letter dated <Text style={{ fontWeight: '700' }}>{ld.resignationDate}</Text>.
              </Text>

              <Text style={{ lineHeight: 20, marginBottom: 12, fontSize: 13, color: '#111827' }}>
                While accepting the same, we thank you very much for the close association you had with us during the tenure from <Text style={{ fontWeight: '700' }}>{ld.joinDateOrdinal}</Text> to <Text style={{ fontWeight: '700' }}>{ld.lastWorkingDateOrdinal}</Text> as a <Text style={{ fontWeight: '700' }}>{ld.designation}</Text>. You have been relieved from your service with effect from the closing working hours of <Text style={{ fontWeight: '700' }}>{ld.lastWorkingDateOrdinal}</Text> and your work with us is found to be satisfactory.
              </Text>

              <Text style={{ lineHeight: 20, marginBottom: 12, fontSize: 13, color: '#111827' }}>
                We wish you all the best in your future career.
              </Text>

              <Text style={{ lineHeight: 20, fontSize: 13, color: '#111827' }}>Thanking you,</Text>
            </>
          ),
        },
        {
          visible: showExperienceLetter,
          title: 'Experience Letter',
          onClose: () => setShowExperienceLetter(false),
          onDownload: downloadExperienceLetter,
          shotRef: experienceViewShotRef,
          renderBody: (ld: LetterData) => {
            const yearLabel = ld.yearsOfService === 1 ? 'year' : 'years';
            const monthLabel = ld.monthsOfService === 1 ? 'month' : 'months';
            return (
              <>
                <Text style={{ textAlign: 'center', fontSize: 14, fontWeight: '700', textDecorationLine: 'underline', marginTop: 4, marginBottom: 20, color: '#111827' }}>
                  TO WHOMSOEVER IT MAY CONCERN
                </Text>

                <Text style={{ lineHeight: 20, marginBottom: 14, fontSize: 13, color: '#111827' }}>
                  This is to certify that <Text style={{ fontWeight: '700' }}>{ld.salutation} {ld.employeeName}</Text> has worked as a <Text style={{ fontWeight: '700' }}>{ld.designation || 'Employee'}</Text> in our organization from <Text style={{ fontWeight: '700' }}>{ld.joinDateOrdinal}</Text> to <Text style={{ fontWeight: '700' }}>{ld.lastWorkingDateOrdinal}</Text>. During {ld.pronounPossessive} tenure, {ld.pronounPossessive} performance and conduct were found to be satisfactory.
                </Text>

                <Text style={{ lineHeight: 20, marginBottom: 14, fontSize: 13, color: '#111827' }}>
                  The total period of employment with our organization is <Text style={{ fontWeight: '700' }}>{ld.yearsOfService} {yearLabel} {ld.monthsOfService} {monthLabel}</Text>.
                </Text>

                <Text style={{ lineHeight: 20, marginBottom: 14, fontSize: 13, color: '#111827' }}>
                  We wish {ld.pronounObject} all success in {ld.pronounPossessive} future endeavors.
                </Text>

                <Text style={{ lineHeight: 20, fontSize: 13, color: '#111827' }}>Thanking you,</Text>
              </>
            );
          },
        },
      ].map((cfg, idx) => (
        <Modal
          key={idx}
          visible={cfg.visible}
          transparent
          animationType="slide"
          onRequestClose={cfg.onClose}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
            <View style={{ flex: 1, backgroundColor: COLORS.white, marginTop: 50, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.primary, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
                <View>
                  <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.white }}>{cfg.title}</Text>
                  <Text style={{ fontSize: 12, color: COLORS.white, opacity: 0.8 }}>Preview and download</Text>
                </View>
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={cfg.onDownload} style={{ marginRight: 12 }}>
                    <Icon name="file-download" size={24} color={COLORS.white} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={cfg.onClose}>
                    <Icon name="close" size={24} color={COLORS.white} />
                  </TouchableOpacity>
                </View>
              </View>

              <ScrollView style={{ padding: 16 }} contentContainerStyle={{ alignItems: 'center' }}>
                {letterData && (
                  <ViewShot ref={cfg.shotRef} options={{ format: 'jpg', quality: 0.9 }}>
                    <View style={{
                      width: 350,
                      backgroundColor: COLORS.white,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: COLORS.border,
                      overflow: 'hidden',
                    }}>
                      {/* CALDIM Letterhead Header */}
                      <View style={{ backgroundColor: COLORS.white, borderBottomWidth: 2, borderBottomColor: '#f37021' }}>
                        <View style={{ height: 10, backgroundColor: '#f37021' }} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <View style={{ backgroundColor: '#1e2b58', paddingVertical: 12, paddingHorizontal: 12, borderBottomRightRadius: 18, flex: 1.05, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Svg width={30} height={24} viewBox="0 0 80 60" fill="none">
                              <Path d="M8 38 L28 12 L40 12 L40 48 L18 48 Z" stroke="#ffffff" strokeWidth={5.5} strokeLinejoin="round" fill="none" />
                              <Path d="M46 12 L58 12 L74 34 L64 48 L46 48 Z" stroke="#ffffff" strokeWidth={5.5} strokeLinejoin="round" fill="none" />
                            </Svg>
                            <View>
                              <Text style={{ color: COLORS.white, fontSize: 18, fontWeight: '800', letterSpacing: 1.5, lineHeight: 20 }}>CALDIM</Text>
                              <Text style={{ color: '#f37021', fontSize: 6.5, fontWeight: '700', letterSpacing: 0.6 }}>ENGINEERING PRIVATE LIMITED</Text>
                            </View>
                          </View>
                          <View style={{ flex: 1, paddingHorizontal: 10, paddingVertical: 8, alignItems: 'flex-end' }}>
                            <Text style={{ color: '#1f2937', fontSize: 10, fontWeight: '700' }}>044-47860455</Text>
                            <Text style={{ color: '#374151', fontSize: 8.5, textAlign: 'right', marginTop: 2, lineHeight: 12 }}>{companyAddress}</Text>
                          </View>
                        </View>
                      </View>

                      {/* Content */}
                      <View style={{ padding: 20, minHeight: 400, justifyContent: 'space-between', position: 'relative' }}>
                        {/* Faint CD Watermark */}
                        <View style={{ position: 'absolute', top: 120, left: 65, opacity: 0.06 }} pointerEvents="none">
                          <Svg width={220} height={165} viewBox="0 0 80 60" fill="none">
                            <Path d="M8 38 L28 12 L40 12 L40 48 L18 48 Z" stroke="#1e2b58" strokeWidth={6} strokeLinejoin="round" fill="none" />
                            <Path d="M46 12 L58 12 L74 34 L64 48 L46 48 Z" stroke="#f37021" strokeWidth={6} strokeLinejoin="round" fill="none" />
                          </Svg>
                        </View>

                        <View>
                          <Text style={{ textAlign: 'right', marginBottom: 16, fontSize: 12, color: '#111827' }}>
                            Date: <Text style={{ fontWeight: '700' }}>{letterData.date}</Text>
                          </Text>
                          {cfg.renderBody(letterData)}
                        </View>

                        {/* Left-aligned Signature */}
                        <View style={{ alignItems: 'flex-start', marginTop: 28 }}>
                          <Text style={{ fontStyle: 'italic', fontSize: 11, color: '#374151', marginBottom: 4 }}>
                            For Caldim Engineering Private.Ltd
                          </Text>
                          <Image
                            source={directorSignatureUri ? { uri: directorSignatureUri } : BALA_SIGNATURE_IMAGE}
                            style={{ width: 145, height: 44 }}
                            resizeMode="contain"
                          />
                          <View style={{ width: 150, borderTopWidth: 1, borderTopColor: '#374151', marginTop: 2, marginBottom: 4 }} />
                          <Text style={{ fontWeight: '700', fontSize: 12, color: '#111827' }}>Authorized Signatory</Text>
                        </View>
                      </View>

                      {/* CALDIM Letterhead Footer */}
                      <View style={{ flexDirection: 'row', backgroundColor: '#f37021', alignItems: 'flex-end' }}>
                        <View style={{ flex: 0.45, height: 14, backgroundColor: '#f37021' }} />
                        <View style={{ flex: 1, backgroundColor: '#1e2b58', paddingVertical: 8, paddingHorizontal: 12, borderTopLeftRadius: 16, alignItems: 'flex-end' }}>
                          <Text style={{ color: COLORS.white, fontSize: 9.5 }}>Website : www.caldimengg.com</Text>
                          <Text style={{ color: COLORS.white, fontSize: 9.5, marginTop: 1 }}>CIN U74999TN2016PTC110683</Text>
                        </View>
                      </View>
                    </View>
                  </ViewShot>
                )}
              </ScrollView>
            </View>
          </View>
        </Modal>
      ))}

      {/* Employee Departure Records Modal */}
      <Modal
        visible={showDepartureRecords}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDepartureRecords(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)' }}>
          <View style={{ flex: 1, backgroundColor: '#F8FAFC', marginTop: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' }}>
            {/* Gradient Header */}
            <LinearGradient
              colors={['#1E3A8A', '#4F46E5', '#EA580C']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 16 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 12 }}>
                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.2)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)', overflow: 'hidden', justifyContent: 'center', alignItems: 'center', marginRight: 12 }}>
                  {departureEmployee?.photoUri ? (
                    <Image source={{ uri: departureEmployee.photoUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  ) : (
                    <Text style={{ color: COLORS.white, fontWeight: '700', fontSize: 16 }}>
                      {(departureEmployee?.name || 'E').charAt(0).toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.white }} numberOfLines={1}>
                    Employee Departure Records
                  </Text>
                  <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.9)', marginTop: 2 }} numberOfLines={1}>
                    {(departureEmployee?.name || '').toUpperCase()} • {departureEmployee?.employeeId || '-'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setShowDepartureRecords(false)}
                style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.65)', justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.12)' }}
              >
                <Icon name="close" size={18} color={COLORS.white} />
              </TouchableOpacity>
            </LinearGradient>

            {(() => {
              const totalNet = departureHistory.reduce((sum, r) => sum + (Number(r.netSalary) || 0), 0);
              const totalCtc = departureHistory.reduce((sum, r) => sum + (Number(r.ctc) || 0), 0);
              const latestMonth = departureHistory.length > 0
                ? formatSalaryMonth(departureHistory[departureHistory.length - 1]?.salaryMonth)
                : '-';

              return (
                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
                  {/* 8 Summary Cards */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 14 }}>
                    {[
                      { label: 'EMPLOYEE ID', value: departureEmployee?.employeeId || '-', bg: COLORS.white, labelColor: '#4F46E5', valColor: '#0F172A', border: '#E2E8F0' },
                      { label: 'NAME', value: (departureEmployee?.name || '-').toUpperCase(), bg: COLORS.white, labelColor: '#4F46E5', valColor: '#0F172A', border: '#E2E8F0' },
                      { label: 'DIVISION', value: departureEmployee?.division || '-', bg: COLORS.white, labelColor: '#4F46E5', valColor: '#0F172A', border: '#E2E8F0' },
                      { label: 'POSITION', value: departureEmployee?.position || '-', bg: COLORS.white, labelColor: '#4F46E5', valColor: '#0F172A', border: '#E2E8F0' },
                      { label: 'LOCATION', value: departureEmployee?.location || '-', bg: COLORS.white, labelColor: '#4F46E5', valColor: '#0F172A', border: '#E2E8F0' },
                      { label: 'SALARY MONTHS', value: String(departureHistory.length), bg: '#EEF2FF', labelColor: '#4F46E5', valColor: '#1E1B4B', border: '#E0E7FF' },
                      { label: 'TOTAL NET SALARY', value: `₹${formatINR(totalNet)}`, bg: '#ECFDF5', labelColor: '#15803D', valColor: '#15803D', border: '#D1FAE5' },
                      { label: 'TOTAL CTC', value: `₹${formatINR(totalCtc)}`, bg: '#FFF7ED', labelColor: '#EA580C', valColor: '#EA580C', border: '#FFEDD5' },
                    ].map((tile, i) => (
                      <View key={i} style={{ width: '50%', padding: 4 }}>
                        <View style={{ backgroundColor: tile.bg, borderWidth: 1, borderColor: tile.border, borderRadius: 10, padding: 12, minHeight: 64, justifyContent: 'center' }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: tile.labelColor, letterSpacing: 0.4, marginBottom: 4 }}>
                            {tile.label}
                          </Text>
                          <Text style={{ fontSize: 15, fontWeight: '700', color: tile.valColor }} numberOfLines={1}>
                            {tile.value}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>

                  {/* Salary History Header */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: '#1E293B' }}>Salary History</Text>
                    <View style={{ backgroundColor: '#DCFCE7', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: '#15803D' }}>
                        Latest Month: {latestMonth}
                      </Text>
                    </View>
                  </View>

                  {/* Salary History Table */}
                  {departureLoading ? (
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 36, alignItems: 'center' }}>
                      <ActivityIndicator size="large" color={COLORS.indigo} />
                      <Text style={{ marginTop: 10, color: COLORS.textSecondary, fontSize: 13 }}>Loading salary history...</Text>
                    </View>
                  ) : departureHistory.length === 0 ? (
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 32, alignItems: 'center' }}>
                      <Icon name="receipt-long" size={34} color="#94A3B8" />
                      <Text style={{ marginTop: 8, color: '#64748B', fontSize: 13 }}>No monthly payroll history found for this employee.</Text>
                    </View>
                  ) : (
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                        <View>
                          {/* Table Header */}
                          <View style={{ flexDirection: 'row', backgroundColor: COLORS.primary, paddingVertical: 12, paddingHorizontal: 12 }}>
                            <Text style={{ width: 95, color: COLORS.white, fontSize: 11, fontWeight: '700' }}>MONTH</Text>
                            <Text style={{ width: 95, color: COLORS.white, fontSize: 11, fontWeight: '700', textAlign: 'right' }}>BASIC+DA</Text>
                            <Text style={{ width: 115, color: COLORS.white, fontSize: 11, fontWeight: '700', textAlign: 'right' }}>TOTAL EARNINGS</Text>
                            <Text style={{ width: 125, color: COLORS.white, fontSize: 11, fontWeight: '700', textAlign: 'right' }}>TOTAL DEDUCTIONS</Text>
                            <Text style={{ width: 105, color: COLORS.white, fontSize: 11, fontWeight: '700', textAlign: 'right' }}>NET SALARY</Text>
                            <Text style={{ width: 95, color: COLORS.white, fontSize: 11, fontWeight: '700', textAlign: 'right' }}>CTC</Text>
                          </View>

                          {/* Rows */}
                          {departureHistory.map((row, idx) => (
                            <View
                              key={row._id || idx}
                              style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingVertical: 11,
                                paddingHorizontal: 12,
                                borderBottomWidth: 1,
                                borderBottomColor: '#F1F5F9',
                                backgroundColor: idx % 2 === 0 ? COLORS.white : '#F8FAFC',
                              }}
                            >
                              <Text style={{ width: 95, fontSize: 13, fontWeight: '500', color: '#334155' }}>
                                {formatSalaryMonth(row.salaryMonth)}
                              </Text>
                              <Text style={{ width: 95, fontSize: 13, color: '#334155', textAlign: 'right' }}>
                                {formatINR(row.basicDA)}
                              </Text>
                              <Text style={{ width: 115, fontSize: 13, color: '#334155', textAlign: 'right' }}>
                                {formatINR(row.totalEarnings)}
                              </Text>
                              <Text style={{ width: 125, fontSize: 13, color: '#334155', textAlign: 'right' }}>
                                {formatINR(row.totalDeductions)}
                              </Text>
                              <Text style={{ width: 105, fontSize: 13, fontWeight: '700', color: '#15803D', textAlign: 'right' }}>
                                {formatINR(row.netSalary)}
                              </Text>
                              <Text style={{ width: 95, fontSize: 13, fontWeight: '700', color: '#EA580C', textAlign: 'right' }}>
                                {formatINR(row.ctc)}
                              </Text>
                            </View>
                          ))}

                          {/* Total Row */}
                          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 12, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: '#CBD5E1' }}>
                            <Text style={{ width: 95, fontSize: 13, fontWeight: '700', color: '#0F172A' }}>Total</Text>
                            <Text style={{ width: 95 }} />
                            <Text style={{ width: 115 }} />
                            <Text style={{ width: 125 }} />
                            <Text style={{ width: 105, fontSize: 13, fontWeight: '700', color: '#15803D', textAlign: 'right' }}>
                              ₹{formatINR(totalNet)}
                            </Text>
                            <Text style={{ width: 95, fontSize: 13, fontWeight: '700', color: '#EA580C', textAlign: 'right' }}>
                              ₹{formatINR(totalCtc)}
                            </Text>
                          </View>
                        </View>
                      </ScrollView>
                    </View>
                  )}
                </ScrollView>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Rejection Modal */}
      <Modal
        visible={rejectModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModal({ visible: false, formId: null, reason: '' })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '90%', maxWidth: 400, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 12 }}>Reject Exit Request</Text>
            <Text style={{ fontSize: 14, color: COLORS.gray, marginBottom: 8 }}>Please provide a reason for rejection:</Text>
            <TextInput
              value={rejectModal.reason}
              onChangeText={(text) => setRejectModal({ ...rejectModal, reason: text })}
              placeholder="Enter rejection reason..."
              multiline
              numberOfLines={4}
              style={{
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 8,
                padding: 12,
                fontSize: 14,
                backgroundColor: COLORS.white,
                color: COLORS.textPrimary,
                textAlignVertical: 'top',
                minHeight: 100,
                marginBottom: 16,
              }}
              placeholderTextColor={COLORS.gray}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setRejectModal({ visible: false, formId: null, reason: '' })}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: 6,
                  marginRight: 8,
                }}
              >
                <Text style={{ color: COLORS.textPrimary }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitRejection}
                disabled={actionLoading}
                style={{
                  backgroundColor: COLORS.red,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 6,
                }}
              >
                {actionLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={{ color: COLORS.white }}>Reject</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Clearance Modal */}
      <Modal
        visible={clearanceModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setClearanceModal({ visible: false, formId: null, department: '', status: '', remarks: '' })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '90%', maxWidth: 400, padding: 20 }}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 8 }}>
              Update {clearanceModal.department?.toUpperCase()} Clearance
            </Text>
            <Text style={{ fontSize: 14, color: COLORS.gray, marginBottom: 12 }}>
              Status: <Text style={{ fontWeight: '600', textTransform: 'capitalize' }}>{clearanceModal.status}</Text>
            </Text>
            
            <Text style={{ fontSize: 14, color: COLORS.gray, marginBottom: 4 }}>Remarks:</Text>
            <TextInput
              value={clearanceModal.remarks}
              onChangeText={(text) => setClearanceModal({ ...clearanceModal, remarks: text })}
              placeholder="Enter remarks (optional)..."
              multiline
              numberOfLines={3}
              style={{
                borderWidth: 1,
                borderColor: COLORS.border,
                borderRadius: 8,
                padding: 12,
                fontSize: 14,
                backgroundColor: COLORS.white,
                color: COLORS.textPrimary,
                textAlignVertical: 'top',
                minHeight: 80,
                marginBottom: 16,
              }}
              placeholderTextColor={COLORS.gray}
            />

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setClearanceModal({ visible: false, formId: null, department: '', status: '', remarks: '' })}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  borderRadius: 6,
                  marginRight: 8,
                }}
              >
                <Text style={{ color: COLORS.textPrimary }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitClearanceUpdate}
                disabled={actionLoading}
                style={{
                  backgroundColor: COLORS.indigo,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 6,
                }}
              >
                {actionLoading ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <Text style={{ color: COLORS.white }}>Update</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingBottom: 15 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="filter-list" size={24} color={COLORS.textPrimary} />
                <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginLeft: 10 }}>Filter Exit Requests</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Employee Name Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 8 }}>Employee Name</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={filters.employeeName}
                    onValueChange={(value) => setFilters({ ...filters, employeeName: value })}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <PickerItem label="All" value="" />
                    {uniqueEmployeeNames.map(name => (
                      <PickerItem key={name} label={name} value={name} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Employee ID Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 8 }}>Employee ID</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={filters.employeeId}
                    onValueChange={(value) => setFilters({ ...filters, employeeId: value })}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <PickerItem label="All" value="" />
                    {uniqueEmployeeIds.map(id => (
                      <PickerItem key={id} label={id} value={id} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Division Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 8 }}>Division</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={filters.division}
                    onValueChange={(value) => setFilters({ ...filters, division: value })}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <PickerItem label="All Divisions" value="" />
                    {uniqueDivisions.map(div => (
                      <PickerItem key={div} label={div} value={div} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Location Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 8 }}>Location</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={filters.location}
                    onValueChange={(value) => setFilters({ ...filters, location: value })}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <PickerItem label="All Locations" value="" />
                    {uniqueLocations.map(loc => (
                      <PickerItem key={loc} label={loc} value={loc.toLowerCase()} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Status Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.textSecondary, marginBottom: 8 }}>Status</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={filters.status}
                    onValueChange={(value) => setFilters({ ...filters, status: value })}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {statusOptions.map(opt => (
                      <PickerItem key={opt.value} label={opt.label} value={opt.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginRight: 8, alignItems: 'center' }}
                  onPress={() => {
                    setFilters({
                      employeeName: '',
                      employeeId: '',
                      division: '',
                      status: 'all',
                      location: ''
                    });
                  }}
                >
                  <Text style={{ color: COLORS.textPrimary, fontWeight: '600', fontSize: 14 }}>Clear Filters</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: COLORS.primary, marginLeft: 8, alignItems: 'center' }}
                  onPress={() => setShowFilterModal(false)}
                >
                  <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 14 }}>Apply</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Exit Approval • Exit Management • "
      />
    </SafeAreaView>
  );
};

export default ExitApprovalScreen;
