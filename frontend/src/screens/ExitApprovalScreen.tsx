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

import { exitFormalityAPI, employeeAPI, BASE_URL } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';
import FileViewer from 'react-native-file-viewer';
import ViewShot from 'react-native-view-shot';
import { generatePDF } from 'react-native-html-to-pdf';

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
}

interface ExitForm {
  _id: string;
  employeeId?: {
    _id?: string;
    employeeId: string;
    email?: string;
    dateOfJoining?: string;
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
  proposedLastWorkingDay?: string;
  reasonForLeaving?: string;
  reasonDetails?: string;
  status: string;
  currentStage?: string;
  approvedByManager?: boolean;
  clearanceDepartments?: Array<{
    department: string;
    status: string;
    remarks?: string;
  }>;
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
  profilePicture?: string;
  photo?: string;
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
  profilePicture?: string;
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
  }, []);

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
      const res = await employeeAPI.getAllEmployees();
      const apiEmployees: ApiEmployee[] = res.data || [];
      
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
          dateOfJoining: emp.dateOfJoining || emp.dateofjoin || '',
          profilePicture: emp.profilePicture || emp.photo || '',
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


  const getMatchedEmployee = (form: ExitForm): Employee | undefined => {
    const empCode = form.employeeId?.employeeId || form.employeeDetails?.employeeId;
    if (!empCode) return undefined;
    return employees.find(e => e.employeeId === empCode);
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

  const buildLetterData = (form: ExitForm): LetterData => {
    const matched = getMatchedEmployee(form);
    const rawJoinDate =
      form.employeeDetails?.dateOfJoining ||
      form.employeeId?.dateOfJoining ||
      form.joinDate ||
      matched?.dateOfJoining ||
      new Date().toISOString();
    const joinDate = new Date(rawJoinDate);
    const lwd = new Date(form.proposedLastWorkingDay || new Date());
    const diffTime = Math.abs(lwd.getTime() - joinDate.getTime());
    const years = Math.floor(diffTime / (365 * 24 * 60 * 60 * 1000));
    const months = Math.floor((diffTime % (365 * 24 * 60 * 60 * 1000)) / (30 * 24 * 60 * 60 * 1000));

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
      joinDate: joinDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
      lastWorkingDate: lwd.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }),
      yearsOfService: years,
      monthsOfService: months,
      companyName: companyName,
      companyAddress: companyAddress,
      hrManager: hrManager,
      resignationDate: new Date(form.createdAt || form.resignationDate || Date.now()).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }),
      finalSettlement: 'Full and final settlement has been processed.',
      assetsReturned: 'All company assets have been returned.',
      formalityCompleted: 'All exit formalities have been completed.'
    };
  };

  const handleGenerateRelievingLetter = (form: ExitForm) => {
    if (form.status !== 'completed') {
      Alert.alert('Warning', 'Relieving letter can only be generated for completed exit requests.');
      return;
    }
    setLetterData(buildLetterData(form));
    setShowRelievingLetter(true);
  };

  const handleGenerateExperienceLetter = (form: ExitForm) => {
    if (form.status !== 'completed') {
      Alert.alert('Warning', 'Experience letter can only be generated for completed exit requests.');
      return;
    }
    setLetterData(buildLetterData(form));
    setShowExperienceLetter(true);
  };

  const buildLetterHtml = (bodyHtml: string) => `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; margin: 0; }
          .header { background-color: #1e2b58; color: white; padding: 20px; position: relative; overflow: hidden; }
          .header-content { display: flex; justify-content: space-between; align-items: center; gap: 20px; }
          .header-title { font-size: 36px; font-weight: bold; }
          .header-subtitle { color: #f37021; font-size: 12px; letter-spacing: 2px; }
          .contact-info { display: flex; flex-direction: column; align-items: flex-end; font-size: 12px; }
          .contact-item { display: flex; align-items: center; gap: 10px; margin-bottom: 5px; }
          .watermark { position: absolute; opacity: 0.05; font-size: 180px; transform: rotate(-45deg); pointer-events: none; }
          .content { padding: 30px; }
          .to-section { margin-bottom: 30px; }
          .subject { font-weight: bold; margin-bottom: 20px; }
          .title-center { text-align: center; font-size: 18px; font-weight: bold; text-decoration: underline; margin: 20px 0 30px 0; letter-spacing: 0.5px; }
          .body-text { line-height: 1.8; text-align: justify; margin-bottom: 40px; }
          .signature { text-align: right; margin-top: 50px; }
          .signature-line { width: 200px; border-top: 1px solid black; margin-left: auto; margin-bottom: 5px; margin-top: 35px; }
          .footer { background: linear-gradient(90deg, #f37021 0%, #f37021 30%, #1e2b58 30%, #1e2b58 100%); color: white; padding: 15px 30px; display: flex; justify-content: space-between; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-content">
            <div>
              <div class="header-title">CALDIM</div>
              <div class="header-subtitle">ENGINEERING PRIVATE LIMITED</div>
            </div>
            <div class="contact-info">
              <div class="contact-item">
                <span>044-47860455</span>
                <span>📞</span>
              </div>
              <div class="contact-item">
                <span>${companyAddress}</span>
                <span>📍</span>
              </div>
            </div>
          </div>
        </div>
        <div class="watermark">CALDIM</div>
        ${bodyHtml}
        <div class="footer">
          <span>Website : www.caldimengg.com</span>
          <span>CIN U74999TN2016PTC110683</span>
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

  const downloadRelievingLetter = async () => {
    if (!letterData) return;
    const bodyHtml = `
      <div class="content">
        <div style="text-align: right; margin-bottom: 20px;">Date: <strong>${letterData.date}</strong></div>
        <div class="to-section">
          <div><strong>To:</strong></div>
          <div style="font-size: 18px; font-weight: bold; margin-top: 10px;">${letterData.employeeName}</div>
          <div>${letterData.designation}</div>
        </div>
        <div class="subject">SUBJECT: <span style="font-weight: normal;">Relieving Order</span></div>
        <div class="body-text">
          <p>Dear <strong>${letterData.employeeName}</strong>,</p>
          <p>This is to acknowledge the receipt of your resignation letter dated <strong>${letterData.resignationDate}</strong>.</p>
          <p>While accepting the same, we thank you very much for the close association you had with us during the tenure from <strong>${letterData.joinDate}</strong> to <strong>${letterData.lastWorkingDate}</strong> as a <strong>${letterData.designation}</strong>. You have been relieved from your service with effect from the closing working hours of <strong>${letterData.lastWorkingDate}</strong> and your work with us is found to be satisfactory.</p>
          <p>We wish you all the best in your future career.</p>
        </div>
        <div class="signature">
          <div>For ${companyName}</div>
          <div class="signature-line"></div>
          <div><strong>${letterData.hrManager}</strong></div>
          <div>Authorized Signatory</div>
          <div>${companyName}</div>
        </div>
      </div>
    `;
    await downloadPdfLetter(
      buildLetterHtml(bodyHtml),
      `Relieving_Letter_${letterData.employeeId}_${Date.now()}`
    );
  };

  const downloadExperienceLetter = async () => {
    if (!letterData) return;
    const bodyHtml = `
      <div class="content">
        <div style="text-align: right; margin-bottom: 20px;">Date: <strong>${letterData.date}</strong></div>
        <div class="title-center">TO WHOMSOEVER IT MAY CONCERN</div>
        <div class="body-text">
          <p>This is to certify that <strong>${letterData.employeeName}</strong> (Employee ID: <strong>${letterData.employeeId || '-'}</strong>) was employed with <strong>${companyName}</strong> from <strong>${letterData.joinDate}</strong> to <strong>${letterData.lastWorkingDate}</strong>.</p>
          <p>At the time of relieving, ${letterData.employeeName} held the position of <strong>${letterData.designation || 'Employee'}</strong>${letterData.department ? ` in the <strong>${letterData.department}</strong> department` : ''}.</p>
          <p>During their tenure with us, we found their performance, conduct, and character to be sincere, hardworking, and satisfactory. They have been relieved from their duties on <strong>${letterData.lastWorkingDate}</strong> after completing all exit formalities.</p>
          <p>We wish them every success in all their future endeavors.</p>
        </div>
        <div class="signature">
          <div>For ${companyName}</div>
          <div class="signature-line"></div>
          <div><strong>${letterData.hrManager}</strong></div>
          <div>Authorized Signatory</div>
          <div>${companyName}</div>
        </div>
      </div>
    `;
    await downloadPdfLetter(
      buildLetterHtml(bodyHtml),
      `Experience_Letter_${letterData.employeeId}_${Date.now()}`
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
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' }}>
            <ScrollView horizontal>
              <View>
                {/* Table Header */}
                <View style={{ flexDirection: 'row', backgroundColor: COLORS.primary, paddingVertical: 14, paddingHorizontal: 8 }}>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Employee ID</Text>
                  <Text style={{ width: 150, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Employee Name</Text>
                  <Text style={{ width: 120, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Division</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>LWD</Text>
                  <Text style={{ width: 120, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Reason</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12, textAlign: 'center' }}>Status</Text>
                  <Text style={{ width: 240, color: COLORS.white, fontWeight: '600', fontSize: 12, textAlign: 'center' }}>Actions</Text>
                </View>

                {/* Table Rows */}
                {filteredForms.length === 0 ? (
                  <View style={{ padding: 50, alignItems: 'center' }}>
                    <Icon name="info-outline" size={40} color={COLORS.gray} />
                    <Text style={{ marginTop: 12, color: COLORS.gray, fontSize: 16 }}>No exit requests found</Text>
                    <Text style={{ marginTop: 4, color: COLORS.lightGray, fontSize: 13 }}>Try adjusting your filters</Text>
                  </View>
                ) : filteredForms.map((form, index) => (
                  <View key={form._id} style={{ flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: index % 2 === 0 ? COLORS.white : COLORS.filterBg }}>
                    <Text style={{ width: 100, fontSize: 13, fontWeight: '500', color: COLORS.textPrimary }}>{form.employeeId?.employeeId || '-'}</Text>
                    <Text style={{ width: 150, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary }}>{form.employeeName}</Text>
                    <Text style={{ width: 120, fontSize: 13, color: COLORS.textSecondary }}>{form.department || form.division || '-'}</Text>
                    <Text style={{ width: 100, fontSize: 13, color: COLORS.textSecondary }}>
                      {form.proposedLastWorkingDay ? new Date(form.proposedLastWorkingDay).toLocaleDateString() : '-'}
                    </Text>
                    <Text style={{ width: 120, fontSize: 13, color: COLORS.textSecondary }} numberOfLines={1}>
                      {form.reasonForLeaving?.replace(/_/g, ' ') || '-'}
                    </Text>
                    
                    {/* Status Badge */}
                    <View style={{ width: 100, alignItems: 'center' }}>
                      <View style={{ 
                        backgroundColor: getStatusBgColor(form.status),
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 12,
                      }}>
                        <Text style={{ fontSize: 11, color: getStatusColor(form.status), fontWeight: '500' }}>
                          {form.status?.toUpperCase().replace(/_/g, ' ')}
                        </Text>
                      </View>
                    </View>

                    {/* Actions */}
                    <View style={{ width: 240, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
                      <TouchableOpacity onPress={() => setSelectedForm(form)} style={{ padding: 6, backgroundColor: COLORS.indigoLight, borderRadius: 20 }}>
                        <Icon name="visibility" size={18} color={COLORS.indigo} />
                      </TouchableOpacity>

                      {/* Manager Approve */}
                      {(['projectmanager', 'teamlead', 'admin'].includes(userRole) && !form.approvedByManager && form.status !== 'completed' && form.status !== 'rejected') && (
                        <TouchableOpacity onPress={() => handleManagerApprove(form._id)} style={{ padding: 6, backgroundColor: COLORS.greenLight, borderRadius: 20 }}>
                          <Icon name="check" size={18} color={COLORS.green} />
                        </TouchableOpacity>
                      )}

                      {/* HR Approve */}
                      {(['hr', 'admin'].includes(userRole) && form.status !== 'completed' && form.status !== 'rejected') && (
                        <TouchableOpacity onPress={() => handleHRApprove(form._id)} style={{ padding: 6, backgroundColor: COLORS.greenLight, borderRadius: 20 }}>
                          <Icon name="check-circle" size={18} color={COLORS.green} />
                        </TouchableOpacity>
                      )}

                      {/* Reject */}
                      {(form.status !== 'completed' && form.status !== 'rejected' && form.status !== 'cancelled') && (
                        <TouchableOpacity onPress={() => handleReject(form._id)} style={{ padding: 6, backgroundColor: COLORS.redLight, borderRadius: 20 }}>
                          <Icon name="close" size={18} color={COLORS.red} />
                        </TouchableOpacity>
                      )}

                      {/* Delete */}
                      {(['admin', 'hr'].includes(userRole)) && (
                        <TouchableOpacity onPress={() => handleDelete(form._id)} style={{ padding: 6, backgroundColor: COLORS.redLight, borderRadius: 20 }}>
                          <Icon name="delete" size={18} color={COLORS.red} />
                        </TouchableOpacity>
                      )}

                      {/* Relieving Letter */}
                      {form.status === 'completed' && (
                        <TouchableOpacity onPress={() => handleGenerateRelievingLetter(form)} style={{ padding: 6, backgroundColor: '#9b59b620', borderRadius: 20 }}>
                          <Icon name="description" size={18} color={COLORS.purple} />
                        </TouchableOpacity>
                      )}

                      {/* Experience Letter */}
                      {form.status === 'completed' && (
                        <TouchableOpacity onPress={() => handleGenerateExperienceLetter(form)} style={{ padding: 6, backgroundColor: '#E0F2FE', borderRadius: 20 }}>
                          <Icon name="workspace-premium" size={18} color="#0284C7" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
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
              const rawDoj = selectedForm.employeeDetails?.dateOfJoining || selectedForm.employeeId?.dateOfJoining || selectedForm.joinDate || matchedEmp?.dateOfJoining;
              const dojVal = rawDoj ? new Date(rawDoj).toLocaleDateString('en-US') : '-';
              const locationVal = selectedForm.location || selectedForm.employeeDetails?.location || selectedForm.employeeId?.location || matchedEmp?.location || '-';
              const lwdVal = selectedForm.proposedLastWorkingDay
                ? new Date(selectedForm.proposedLastWorkingDay).toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })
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
                        selectedForm.assetsToReturn.map((asset, idx) => (
                          <View key={idx} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10, marginBottom: 8 }}>
                            <View style={{ flex: 1, marginRight: 8 }}>
                              <Text style={{ fontSize: 13, fontWeight: '700', color: '#0F172A' }}>
                                {asset.item || asset.type || 'Company Asset'}
                              </Text>
                              <Text style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>
                                {[asset.category, asset.serialNumber ? `S/N: ${asset.serialNumber}` : ''].filter(Boolean).join(' • ') || 'Standard asset'}
                              </Text>
                              {!!asset.remarks && (
                                <Text style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{asset.remarks}</Text>
                              )}
                            </View>
                            <View style={{ backgroundColor: asset.returned || asset.status === 'Returned' ? COLORS.greenLight : COLORS.yellowLight, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 }}>
                              <Text style={{ fontSize: 11, fontWeight: '600', color: asset.returned || asset.status === 'Returned' ? COLORS.green : COLORS.warning }}>
                                {asset.status || (asset.returned ? 'Returned' : 'Pending')}
                              </Text>
                            </View>
                          </View>
                        ))
                      ) : (
                        <Text style={{ fontSize: 13, color: '#64748B', fontStyle: 'italic', textAlign: 'center', paddingVertical: 10 }}>
                          No custom assets listed. Standard ID Card and assigned hardware required upon departure.
                        </Text>
                      )}
                    </View>

                    {/* Card 4: CLEARANCE STATUS */}
                    {(selectedForm.clearanceDepartments || []).length > 0 && (
                      <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', padding: 14, marginBottom: 14 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
                          <Icon name="verified-user" size={18} color={COLORS.indigo} />
                          <Text style={{ marginLeft: 6, fontSize: 12, fontWeight: '700', color: '#1E293B', letterSpacing: 0.6 }}>
                            CLEARANCE DEPARTMENTS
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
                          {(selectedForm.clearanceDepartments || []).map((c, i) => (
                            <View key={i} style={{ width: '50%', padding: 4 }}>
                              <TouchableOpacity
                                activeOpacity={0.75}
                                disabled={!['admin', 'hr'].includes(userRole) || selectedForm.status === 'completed' || selectedForm.status === 'rejected'}
                                onPress={() =>
                                  setClearanceModal({
                                    visible: true,
                                    formId: selectedForm._id,
                                    department: c.department,
                                    status: c.status === 'cleared' ? 'pending' : 'cleared',
                                    remarks: c.remarks || '',
                                  })
                                }
                                style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 10 }}
                              >
                                <Text style={{ fontSize: 12, fontWeight: '600', color: '#0F172A', textTransform: 'capitalize' }}>{c.department}</Text>
                                <Text style={{ fontSize: 11, fontWeight: '600', color: c.status === 'cleared' ? COLORS.green : COLORS.warning, textTransform: 'capitalize' }}>{c.status}</Text>
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {/* Action Buttons */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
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

                      {/* Relieving Letter */}
                      {selectedForm.status === 'completed' && (
                        <TouchableOpacity
                          onPress={() => handleGenerateRelievingLetter(selectedForm)}
                          disabled={actionLoading}
                          style={{ backgroundColor: COLORS.purple, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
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
                          style={{ backgroundColor: '#0284C7', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center' }}
                        >
                          <Icon name="workspace-premium" size={16} color={COLORS.white} />
                          <Text style={{ color: COLORS.white, fontWeight: '600', marginLeft: 6 }}>Experience Letter</Text>
                        </TouchableOpacity>
                      )}

                      {/* Delete Request */}
                      {(['admin', 'hr'].includes(userRole)) && (
                        <TouchableOpacity
                          onPress={() => handleDelete(selectedForm._id)}
                          disabled={actionLoading}
                          style={{ backgroundColor: COLORS.redLight, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 8, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#FCA5A5' }}
                        >
                          <Icon name="delete" size={16} color={COLORS.red} />
                          <Text style={{ color: COLORS.red, fontWeight: '600', marginLeft: 6 }}>Delete Request</Text>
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

      {/* Relieving Letter Modal */}
      <Modal
        visible={showRelievingLetter}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRelievingLetter(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ flex: 1, backgroundColor: COLORS.white, marginTop: 50, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.primary, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.white }}>Relieving Letter</Text>
                <Text style={{ fontSize: 12, color: COLORS.white, opacity: 0.8 }}>Preview and download</Text>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity
                  onPress={downloadRelievingLetter}
                  style={{ marginRight: 12 }}
                >
                  <Icon name="file-download" size={24} color={COLORS.white} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowRelievingLetter(false)}>
                  <Icon name="close" size={24} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ alignItems: 'center' }}>
              {letterData && (
                <ViewShot ref={viewShotRef} options={{ format: 'jpg', quality: 0.9 }}>
                  <View style={{ 
                    width: 350, 
                    backgroundColor: COLORS.white, 
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    overflow: 'hidden',
                  }}>
                    {/* Header */}
                    <View style={{ backgroundColor: '#1e2b58', padding: 20 }}>
                      <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold' }}>CALDIM</Text>
                      <Text style={{ color: '#f37021', fontSize: 10, letterSpacing: 1 }}>ENGINEERING PRIVATE LIMITED</Text>
                      <View style={{ position: 'absolute', top: 10, right: 20 }}>
                        <Text style={{ color: COLORS.white }}>044-47860455</Text>
                        <Text style={{ color: COLORS.white, fontSize: 10, width: 200, textAlign: 'right' }}>{companyAddress}</Text>
                      </View>
                    </View>

                    {/* Content */}
                    <View style={{ padding: 20 }}>
                      <Text style={{ textAlign: 'right', marginBottom: 20 }}>Date: <Text style={{ fontWeight: 'bold' }}>{letterData.date}</Text></Text>

                      <View style={{ marginBottom: 20 }}>
                        <Text style={{ fontWeight: 'bold' }}>To:</Text>
                        <Text style={{ fontSize: 16, fontWeight: 'bold', marginTop: 5 }}>{letterData.employeeName}</Text>
                        <Text>{letterData.designation}</Text>
                      </View>

                      <Text style={{ fontWeight: 'bold', marginBottom: 10 }}>SUBJECT: <Text style={{ fontWeight: 'normal' }}>Relieving Order</Text></Text>

                      <Text style={{ marginBottom: 5 }}>Dear <Text style={{ fontWeight: 'bold' }}>{letterData.employeeName}</Text>,</Text>

                      <Text style={{ lineHeight: 20, textAlign: 'justify', marginVertical: 10 }}>
                        This is to acknowledge the receipt of your resignation letter dated <Text style={{ fontWeight: 'bold' }}>{letterData.resignationDate}</Text>.
                      </Text>

                      <Text style={{ lineHeight: 20, textAlign: 'justify', marginVertical: 10 }}>
                        While accepting the same, we thank you very much for the close association you had with us during the tenure from <Text style={{ fontWeight: 'bold' }}>{letterData.joinDate}</Text> to <Text style={{ fontWeight: 'bold' }}>{letterData.lastWorkingDate}</Text> as a <Text style={{ fontWeight: 'bold' }}>{letterData.designation}</Text>. You have been relieved from your service with effect from the closing working hours of <Text style={{ fontWeight: 'bold' }}>{letterData.lastWorkingDate}</Text> and your work with us is found to be satisfactory.
                      </Text>

                      <Text style={{ lineHeight: 20, textAlign: 'justify', marginVertical: 10 }}>
                        We wish you all the best in your future career.
                      </Text>

                      <View style={{ alignItems: 'flex-end', marginTop: 30 }}>
                        <Text>For {companyName}</Text>
                        <View style={{ width: 150, borderTopWidth: 1, borderTopColor: COLORS.black, marginVertical: 5 }} />
                        <Text style={{ fontWeight: 'bold' }}>{letterData.hrManager}</Text>
                        <Text>Authorized Signatory</Text>
                        <Text>{companyName}</Text>
                      </View>
                    </View>

                    {/* Footer */}
                    <View style={{ flexDirection: 'row', backgroundColor: '#1e2b58', padding: 10 }}>
                      <Text style={{ color: COLORS.white, flex: 1 }}>Website : www.caldimengg.com</Text>
                      <Text style={{ color: COLORS.white }}>CIN U74999TN2016PTC110683</Text>
                    </View>
                  </View>
                </ViewShot>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Experience Letter Modal */}
      <Modal
        visible={showExperienceLetter}
        transparent
        animationType="slide"
        onRequestClose={() => setShowExperienceLetter(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{ flex: 1, backgroundColor: COLORS.white, marginTop: 50, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.primary, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.white }}>Experience Letter</Text>
                <Text style={{ fontSize: 12, color: COLORS.white, opacity: 0.8 }}>Preview and download</Text>
              </View>
              <View style={{ flexDirection: 'row' }}>
                <TouchableOpacity
                  onPress={downloadExperienceLetter}
                  style={{ marginRight: 12 }}
                >
                  <Icon name="file-download" size={24} color={COLORS.white} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowExperienceLetter(false)}>
                  <Icon name="close" size={24} color={COLORS.white} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={{ padding: 16 }} contentContainerStyle={{ alignItems: 'center' }}>
              {letterData && (
                <ViewShot ref={experienceViewShotRef} options={{ format: 'jpg', quality: 0.9 }}>
                  <View style={{
                    width: 350,
                    backgroundColor: COLORS.white,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: COLORS.border,
                    overflow: 'hidden',
                  }}>
                    {/* Header */}
                    <View style={{ backgroundColor: '#1e2b58', padding: 20 }}>
                      <Text style={{ color: COLORS.white, fontSize: 24, fontWeight: 'bold' }}>CALDIM</Text>
                      <Text style={{ color: '#f37021', fontSize: 10, letterSpacing: 1 }}>ENGINEERING PRIVATE LIMITED</Text>
                      <View style={{ position: 'absolute', top: 10, right: 20 }}>
                        <Text style={{ color: COLORS.white }}>044-47860455</Text>
                        <Text style={{ color: COLORS.white, fontSize: 10, width: 200, textAlign: 'right' }}>{companyAddress}</Text>
                      </View>
                    </View>

                    {/* Content */}
                    <View style={{ padding: 20 }}>
                      <Text style={{ textAlign: 'right', marginBottom: 16 }}>
                        Date: <Text style={{ fontWeight: 'bold' }}>{letterData.date}</Text>
                      </Text>

                      <Text style={{ textAlign: 'center', fontSize: 15, fontWeight: 'bold', textDecorationLine: 'underline', marginVertical: 14, color: COLORS.textPrimary }}>
                        TO WHOMSOEVER IT MAY CONCERN
                      </Text>

                      <Text style={{ lineHeight: 21, textAlign: 'justify', marginVertical: 8, color: COLORS.textPrimary }}>
                        This is to certify that <Text style={{ fontWeight: 'bold' }}>{letterData.employeeName}</Text> (Employee ID: <Text style={{ fontWeight: 'bold' }}>{letterData.employeeId || '-'}</Text>) was employed with <Text style={{ fontWeight: 'bold' }}>{companyName}</Text> from <Text style={{ fontWeight: 'bold' }}>{letterData.joinDate}</Text> to <Text style={{ fontWeight: 'bold' }}>{letterData.lastWorkingDate}</Text>.
                      </Text>

                      <Text style={{ lineHeight: 21, textAlign: 'justify', marginVertical: 8, color: COLORS.textPrimary }}>
                        At the time of relieving, {letterData.employeeName} held the position of <Text style={{ fontWeight: 'bold' }}>{letterData.designation || 'Employee'}</Text>{letterData.department ? <Text> in the <Text style={{ fontWeight: 'bold' }}>{letterData.department}</Text> department</Text> : null}.
                      </Text>

                      <Text style={{ lineHeight: 21, textAlign: 'justify', marginVertical: 8, color: COLORS.textPrimary }}>
                        During their tenure with us, we found their performance, conduct, and character to be sincere, hardworking, and satisfactory. They have been relieved from their duties on <Text style={{ fontWeight: 'bold' }}>{letterData.lastWorkingDate}</Text> after completing all exit formalities.
                      </Text>

                      <Text style={{ lineHeight: 21, textAlign: 'justify', marginVertical: 8, color: COLORS.textPrimary }}>
                        We wish them every success in all their future endeavors.
                      </Text>

                      <View style={{ alignItems: 'flex-end', marginTop: 30 }}>
                        <Text>For {companyName}</Text>
                        <View style={{ width: 150, borderTopWidth: 1, borderTopColor: COLORS.black, marginVertical: 5, marginTop: 24 }} />
                        <Text style={{ fontWeight: 'bold' }}>{letterData.hrManager}</Text>
                        <Text>Authorized Signatory</Text>
                        <Text>{companyName}</Text>
                      </View>
                    </View>

                    {/* Footer */}
                    <View style={{ flexDirection: 'row', backgroundColor: '#1e2b58', padding: 10 }}>
                      <Text style={{ color: COLORS.white, flex: 1, fontSize: 11 }}>Website : www.caldimengg.com</Text>
                      <Text style={{ color: COLORS.white, fontSize: 11 }}>CIN U74999TN2016PTC110683</Text>
                    </View>
                  </View>
                </ViewShot>
              )}
            </ScrollView>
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
