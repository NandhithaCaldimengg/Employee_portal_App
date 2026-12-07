// screens/LeaveApplications/LeaveApplicationsScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  Modal,
  ActivityIndicator,
  StatusBar,
  Platform,
  RefreshControl,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { leaveAPI, employeeAPI, regionalHolidayAPI } from '../../services/api';
import { useResponsive } from '../../utils/responsive';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import AsyncStorage from '@react-native-async-storage/async-storage';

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
  blue: '#262760',
  green: '#27ae60',
  red: '#e74c3c',
  purple: '#9b59b6',
  orange: '#f39c12',
  background: '#F5F7FA',
  cardBg: '#FFFFFF',
  border: '#E8ECF0',
  textPrimary: '#2C3E50',
  textSecondary: '#7F8C8D',
  filterBg: '#F8FAFC',
  approved: '#10B981',
  pending: '#F59E0B',
  rejected: '#EF4444',
  blueLight: '#EBF5FF',
  greenLight: '#E8F5E9',
  redLight: '#FEE2E2',
  yellowLight: '#FEF3C7',
  indigoLight: '#EEF2FF',

};

// Leave types as per policy
const DEFAULT_LEAVE_TYPES = [
  { value: 'CL', label: 'Casual Leave (CL)', icon: 'home' },
  { value: 'SL', label: 'Sick Leave (SL)', icon: 'medical-services' },
  { value: 'PL', label: 'Privilege Leave (PL)', icon: 'calendar-today' },
  { value: 'REGIONAL_HOLIDAY', label: 'Regional Holiday', icon: 'flag' },
];

const dayTypes = ['Full Day', 'Half Day'];

interface LeaveApplication {
  id: string;
  leaveType: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  dayType: string;
  totalDays: number;
  status: string;
  appliedDate?: string;
  regionalHolidayName?: string;
  clUsed?: number;
  slUsed?: number;
  plUsed?: number;
  negativePL?: number;
  lopDays?: number;
}

interface LeaveBalance {
  CL: number;
  SL: number;
  PL: number;
}

interface UsedLeaves {
  CL: number;
  SL: number;
  PL: number;
}

interface LeaveType {
  value: string;
  label: string;
  icon: string;
}

interface EmployeeProfile {
  dateOfJoining?: string;
  dateofjoin?: string;
  hireDate?: string;
  createdAt?: string;
  designation?: string;
  position?: string;
  role?: string;
  employeeId?: string;
  name?: string;
  email?: string;
  [key: string]: any;
}

const LeaveApplicationsScreen = () => {
  const { numColumns, screenWidth } = useResponsive();
  // Use numColumns for grid: 2 on phones, 3 on tablets/landscape
  const colWidth = `${Math.floor(100 / numColumns) - 2}%` as any;
  const [leaveData, setLeaveData] = useState({
    leaveType: 'PL',
    startDate: '',
    endDate: '',
    dayType: 'Full Day',
    regionalHolidayName: '',
    supportingDocuments: null
  });

  const [allLeaveTypes, setAllLeaveTypes] = useState<LeaveType[]>(DEFAULT_LEAVE_TYPES);
  const [allowedLeaveTypes, setAllowedLeaveTypes] = useState<LeaveType[]>(DEFAULT_LEAVE_TYPES);
  const [totalLeaveDays, setTotalLeaveDays] = useState(0);
  const [leaveBalance, setLeaveBalance] = useState<LeaveBalance>({
    CL: 6,
    SL: 6,
    PL: 15
  });
  const [apiUsedLeaves, setApiUsedLeaves] = useState<UsedLeaves | null>(null);
  const [leaveHistory, setLeaveHistory] = useState<LeaveApplication[]>([]);
  const [editingLeaveId, setEditingLeaveId] = useState<string | null>(null);
  const [viewLeave, setViewLeave] = useState<LeaveApplication | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [leaveSplit, setLeaveSplit] = useState<any>(null);
  const [loadingSplit, setLoadingSplit] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notification, setNotification] = useState({ message: '', type: 'success' as 'success' | 'error' | 'info', visible: false });
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, leaveId: null as string | null });
  const [warningModal, setWarningModal] = useState({ isOpen: false, message: '' });
  const [submitModal, setSubmitModal] = useState({ isOpen: false, leave: null as LeaveApplication | null });
  const [lockedRegionalHoliday, setLockedRegionalHoliday] = useState<string | null>(null);

  // Date picker states
  const [showStartDatePicker, setShowStartDatePicker] = useState(false);
  const [showEndDatePicker, setShowEndDatePicker] = useState(false);
  const [showRegionalHolidayPicker, setShowRegionalHolidayPicker] = useState(false);

  const [regionalHolidays, setRegionalHolidays] = useState<any[]>([]);

  // Calculate date limits
  const today = new Date();
  const firstDayPrevMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const lastDayCurrentMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const formatDateForDisplay = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB');
  };

  const formatDateForInput = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const minDateLimit = formatDateForInput(firstDayPrevMonth);
  const maxDateLimit = formatDateForInput(lastDayCurrentMonth);

  const showNotification = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    if (type === 'error') {
      // Show errors as a popup dialog, not the top banner
      Alert.alert('Notice', message);
      return;
    }
    setNotification({ message, type, visible: true });
    setTimeout(() => setNotification({ message: '', type: 'success', visible: false }), 3000);
  };

  // Calculate working days excluding weekends
  const calculateWorkingDays = (start: string, end: string, dayType: string) => {
    if (!start || !end) return 0;

    const startDate = new Date(start);
    const endDate = new Date(end);

    if (startDate > endDate) return 0;

    let count = 0;
    const current = new Date(startDate);

    while (current <= endDate) {
      count++;
      current.setDate(current.getDate() + 1);
    }

    // Adjust for half day
    if (dayType === 'Half Day' && count === 1) {
      return 0.5;
    }

    return count;
  };

  // Helper to compute dynamic leave type name based on split
  const getDynamicLeaveTypeName = (doc: any) => {
    if (doc.leaveType === 'REGIONAL_HOLIDAY') {
      return `${allLeaveTypes.find(type => type.value === 'REGIONAL_HOLIDAY')?.label || 'Regional Holiday'}${doc.regionalHolidayName ? ` - ${doc.regionalHolidayName}` : ''}`;
    }
    if (['CL', 'SL', 'PL'].includes(doc.leaveType) && (doc.clUsed > 0 || doc.slUsed > 0 || doc.plUsed > 0 || doc.negativePL > 0 || doc.lopDays > 0)) {
      const parts = [];
      if (doc.clUsed > 0) parts.push('Casual Leave (CL)');
      if (doc.slUsed > 0) parts.push('Sick Leave (SL)');
      if (doc.plUsed > 0 || doc.negativePL > 0) parts.push('Privilege Leave (PL)');
      if (doc.lopDays > 0) parts.push('Loss of Pay (LOP)');
      return parts.join(', ');
    }
    return allLeaveTypes.find(type => type.value === doc.leaveType)?.label || doc.leaveType;
  };

  const fetchAndApplyPolicy = async (empId: string) => {
    if (!empId) return { all: DEFAULT_LEAVE_TYPES, allowed: DEFAULT_LEAVE_TYPES };
    try {
      const policyRes = await leaveAPI.getPolicy(empId);
      if (policyRes?.data) {
        // Map over the returned values to add the necessary icons if they exist
        const mapIcons = (types: any[]): LeaveType[] => types.map(t => ({
          ...t,
          icon: DEFAULT_LEAVE_TYPES.find(d => d.value === t.value)?.icon || 'event'
        }));

        const all = Array.isArray(policyRes.data.allLeaveTypes) ? mapIcons(policyRes.data.allLeaveTypes) : DEFAULT_LEAVE_TYPES;
        const allowed = Array.isArray(policyRes.data.allowedLeaveTypes) ? mapIcons(policyRes.data.allowedLeaveTypes) : DEFAULT_LEAVE_TYPES;
        setAllLeaveTypes(all);
        setAllowedLeaveTypes(allowed);
        return { all, allowed };
      }
    } catch (err) {
      console.error('Failed to load leave policy', err);
    }
    return { all: DEFAULT_LEAVE_TYPES, allowed: DEFAULT_LEAVE_TYPES };
  };

  const fetchMyLeaves = async () => {
    try {
      const res = await leaveAPI.myLeaves();
      const items = Array.isArray(res.data) ? res.data : [];
      const mapped: LeaveApplication[] = items.map((l: any, idx: number) => ({
        id: l._id || l.id || `leave-${idx}-${Date.now()}`,
        leaveType: l.leaveType,
        leaveTypeName: getDynamicLeaveTypeName(l),
        startDate: l.startDate,
        endDate: l.endDate,
        dayType: l.dayType,
        totalDays: l.totalDays,
        status: l.status,
        appliedDate: l.appliedDate,
        regionalHolidayName: l.regionalHolidayName || '',
        clUsed: l.clUsed,
        slUsed: l.slUsed,
        plUsed: l.plUsed,
        negativePL: l.negativePL,
        lopDays: l.lopDays
      }));
      setLeaveHistory(mapped);
    } catch (error) {
      console.error('Error fetching leaves:', error);
    }
  };

  const loadRegionalHolidays = async () => {
    try {
      const res = await regionalHolidayAPI.list();
      setRegionalHolidays(res.data || []);
    } catch (err) {
      console.error('Error fetching regional holidays:', err);
    }
  };

  const loadEmployeeProfile = async () => {
    try {
      const res = await employeeAPI.getMyProfile();
      if (res.data && res.data.lockedRegionalHoliday) {
        setLockedRegionalHoliday(res.data.lockedRegionalHoliday);
      }
    } catch (error) {
      console.error('Error fetching employee profile:', error);
    }
  };

  useEffect(() => {
    fetchMyLeaves();
    loadBalanceForMe();
    loadRegionalHolidays();
    loadEmployeeProfile();
  }, []);

  useEffect(() => {
    const fetchSplit = async () => {
      if (totalLeaveDays > 0 && ['CL', 'SL', 'PL'].includes(leaveData.leaveType)) {
        setLoadingSplit(true);
        try {
          const res = await leaveAPI.getPreviewSplit(totalLeaveDays, undefined, leaveData.leaveType, editingLeaveId || undefined);
          setLeaveSplit(res.data);
        } catch {
          setLeaveSplit(null);
        } finally {
          setLoadingSplit(false);
        }
      } else {
        setLeaveSplit(null);
      }
    };
    fetchSplit();
  }, [totalLeaveDays, leaveData.leaveType, editingLeaveId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMyLeaves();
    await loadBalanceForMe();
    await loadRegionalHolidays();
    setRefreshing(false);
  };

  const monthsBetween = (dateString: string) => {
    if (!dateString) return 0;
    const start = new Date(dateString);
    if (isNaN(start.getTime())) return 0;
    const now = new Date();
    const years = now.getFullYear() - start.getFullYear();
    const months = now.getMonth() - start.getMonth();
    const total = years * 12 + months;
    return Math.max(0, total);
  };

  const calculateLeaveBalances = (employee: { designation: string; monthsOfService: number }) => {
    const { designation, monthsOfService } = employee;
    let casual = 0, sick = 0, privilege = 0;
    const isTrainee = String(designation || '').toLowerCase().includes('trainee');
    const traineeMonths = Math.min(monthsOfService, 12);
    if (isTrainee) {
      privilege = traineeMonths * 1;
      casual = 0;
      sick = 0;
    } else {
      if (monthsOfService < 6) {
        privilege = monthsOfService * 1;
        casual = 0;
        sick = 0;
      } else {
        const afterSix = Math.max(monthsOfService - 6, 0);
        privilege = afterSix * 1.25;
        casual = afterSix * 0.5;
        sick = afterSix * 0.5;
      }
    }
    return { CL: casual, SL: sick, PL: privilege };
  };

  const loadBalanceForMe = async () => {
    const userStr = await AsyncStorage.getItem('user');
    const user = userStr ? JSON.parse(userStr) : {};
    const empId = user.employeeId || user.employeeCode || user.empId || '';

    const { allowed: currentAllowed } = await fetchAndApplyPolicy(empId);

    const updateSelectedLeaveType = (allowedList: any[]) => {
      setLeaveData(prev => {
        if (!allowedList.find(t => t.value === prev.leaveType)) {
          return { ...prev, leaveType: allowedList[0]?.value || '' };
        }
        return prev;
      });
    };

    try {
      // Try dedicated endpoint for current user's balance
      const myRes = await leaveAPI.myBalance();
      const data = myRes?.data || {};
      if (data && data.balances) {
        updateSelectedLeaveType(currentAllowed);
        setLeaveBalance({
          CL: data.balances.casual?.allocated || 0,
          SL: data.balances.sick?.allocated || 0,
          PL: data.balances.privilege?.allocated || 0
        });
        setApiUsedLeaves({
          CL: data.balances.casual?.used || 0,
          SL: data.balances.sick?.used || 0,
          PL: data.balances.privilege?.used || 0
        });
        return;
      }

      // Fallback to AsyncStorage
      const userStr = await AsyncStorage.getItem('user');
      const user = userStr ? JSON.parse(userStr) : {};
      const empId = user.employeeId || user.employeeCode || user.empId || '';

      const res = await leaveAPI.getBalance(empId ? { employeeId: empId } : undefined);
      const items = Array.isArray(res.data) ? res.data : [];
      const mine = items.find((e: any) => String(e.employeeId || '').toLowerCase() === String(empId || '').toLowerCase()) ||
        items.find((e: any) => String(e.email || '').toLowerCase() === String(user.email || '').toLowerCase()) ||
        items.find((e: any) => String(e.name || '').toLowerCase() === String(user.name || '').toLowerCase());

      if (mine && mine.balances) {
        updateSelectedLeaveType(currentAllowed);
        setLeaveBalance({
          CL: mine.balances.casual?.allocated || 0,
          SL: mine.balances.sick?.allocated || 0,
          PL: mine.balances.privilege?.allocated || 0
        });
        setApiUsedLeaves({
          CL: mine.balances.casual?.used || 0,
          SL: mine.balances.sick?.used || 0,
          PL: mine.balances.privilege?.used || 0
        });
        return;
      }
      throw new Error('No balance found');
    } catch (error) {
      // Final fallback
      try {
        const [empRes, myLeavesRes] = await Promise.all([
          employeeAPI.getMyProfile().catch(() => ({ data: {} as EmployeeProfile })),
          leaveAPI.myLeaves().catch(() => ({ data: [] }))
        ]);
        const emp = (empRes?.data || {}) as EmployeeProfile;
        const doj = emp.dateOfJoining || emp.dateofjoin || emp.hireDate || emp.createdAt || '';
        const m = monthsBetween(doj);
        const d = emp.designation || emp.position || emp.role || '';

        updateSelectedLeaveType(currentAllowed);

        const alloc = calculateLeaveBalances({ designation: d, monthsOfService: m });
        const myApproved = Array.isArray(myLeavesRes?.data) ? myLeavesRes.data.filter((l: any) => l.status === 'Approved') : [];
        const used = myApproved.reduce((acc: UsedLeaves, l: any) => {
          const t = l.leaveType;
          const days = Number(l.totalDays || 0);
          if (t === 'CL') acc.CL += days;
          else if (t === 'SL') acc.SL += days;
          else if (t === 'PL') acc.PL += days;
          return acc;
        }, { CL: 0, SL: 0, PL: 0 });

        setLeaveBalance({
          CL: Number(alloc.CL || 0),
          SL: Number(alloc.SL || 0),
          PL: Number(alloc.PL || 0)
        });
        setApiUsedLeaves(used);
      } catch (err) {
        console.error('Error in fallback balance calculation:', err);
      }
    }
  };

  const handleInputChange = (name: string, value: string) => {
    let newData = { ...leaveData, [name]: value };

    if (name === 'startDate' && leaveData.dayType === 'Half Day') {
      newData.endDate = value;
    }

    setLeaveData(newData);

    // Recalculate days
    let currentStartDate = name === 'startDate' ? value : leaveData.startDate;
    let currentEndDate = name === 'endDate' ? value : (name === 'startDate' && leaveData.dayType === 'Half Day' ? value : leaveData.endDate);
    let currentDayType = leaveData.dayType;

    if (currentStartDate && currentEndDate) {
      const days = calculateWorkingDays(currentStartDate, currentEndDate, currentDayType);
      setTotalLeaveDays(days);
    }
  };

  const handleDayTypeChange = (type: string) => {
    let newEndDate = leaveData.endDate;
    if (type === 'Half Day' && leaveData.startDate) {
      newEndDate = leaveData.startDate;
    }

    setLeaveData(prev => ({ ...prev, dayType: type, endDate: newEndDate }));

    if (leaveData.startDate && newEndDate) {
      const days = calculateWorkingDays(leaveData.startDate, newEndDate, type);
      setTotalLeaveDays(days);
    }
  };

  const getAvailableBalance = (type: string): number => {
    const base = Number(leaveBalance[type as keyof LeaveBalance] || 0);
    const pending = Number(pendingLeaves[type as keyof UsedLeaves] || 0);
    const used = Number(usedLeaves[type as keyof UsedLeaves] || 0);
    return base - pending - used;
  };

  // Calculate leave summary
  const usedLeaves = (() => {
    if (apiUsedLeaves) {
      return { ...apiUsedLeaves };
    }

    const used = { CL: 0, SL: 0, PL: 0 };
    leaveHistory.forEach(leave => {
      if (leave.status === 'Approved') {
        const hasSplit = (leave.clUsed || 0) > 0 || (leave.slUsed || 0) > 0 || (leave.plUsed || 0) > 0 || (leave.negativePL || 0) > 0 || (leave.lopDays || 0) > 0;
        if (hasSplit) {
          used.CL += Number(leave.clUsed || 0);
          used.SL += Number(leave.slUsed || 0);
          used.PL += Number(leave.plUsed || 0) + Number(leave.negativePL || 0);
        } else if (['CL', 'SL', 'PL'].includes(leave.leaveType)) {
          const key = leave.leaveType as keyof UsedLeaves;
          used[key] = (used[key] || 0) + Number(leave.totalDays || 0);
        }
      }
    });
    return used;
  })();

  const pendingLeaves = (() => {
    const pending = { CL: 0, SL: 0, PL: 0 };
    leaveHistory.forEach(leave => {
      if (leave.status === 'Pending') {
        const hasSplit = (leave.clUsed || 0) > 0 || (leave.slUsed || 0) > 0 || (leave.plUsed || 0) > 0 || (leave.negativePL || 0) > 0 || (leave.lopDays || 0) > 0;
        if (hasSplit) {
          pending.CL += Number(leave.clUsed || 0);
          pending.SL += Number(leave.slUsed || 0);
          pending.PL += Number(leave.plUsed || 0) + Number(leave.negativePL || 0);
        } else if (['CL', 'SL', 'PL'].includes(leave.leaveType)) {
          const key = leave.leaveType as keyof UsedLeaves;
          pending[key] = (pending[key] || 0) + Number(leave.totalDays || 0);
        }
      }
    });
    return pending;
  })();

  const handleSubmit = async () => {
    if (submitting) return;

    // Validation
    if (!leaveData.startDate || !leaveData.endDate || !leaveData.leaveType) {
      showNotification('Please fill in all required fields', 'error');
      return;
    }

    // Client-side leave balance validation removed; backend handles waterfall logic.

    // Check for overlapping leaves
    const newStart = new Date(leaveData.startDate);
    const newEnd = new Date(leaveData.endDate);
    const newIsHalfDay = leaveData.dayType === 'Half Day';

    if (newIsHalfDay) {
      if (isNaN(newStart.getTime()) || isNaN(newEnd.getTime())) {
        return;
      }

      const targetDate = new Date(
        newStart.getFullYear(),
        newStart.getMonth(),
        newStart.getDate()
      );

      let halfDayTotal = 0;
      let hasFullDayConflict = false;

      leaveHistory.forEach(leave => {
        if (leave.status !== 'Approved' && leave.status !== 'Pending') return;
        if (editingLeaveId && leave.id === editingLeaveId) return;

        const existingStart = new Date(leave.startDate);
        const existingEnd = new Date(leave.endDate);

        if (isNaN(existingStart.getTime()) || isNaN(existingEnd.getTime())) {
          return;
        }

        const existingStartDay = new Date(
          existingStart.getFullYear(),
          existingStart.getMonth(),
          existingStart.getDate()
        );
        const existingEndDay = new Date(
          existingEnd.getFullYear(),
          existingEnd.getMonth(),
          existingEnd.getDate()
        );

        const coversTarget = targetDate >= existingStartDay && targetDate <= existingEndDay;

        if (!coversTarget) return;

        if (leave.dayType === 'Half Day' && existingStartDay.getTime() === existingEndDay.getTime()) {
          halfDayTotal += Number(leave.totalDays || 0);
        } else {
          hasFullDayConflict = true;
        }
      });

      if (hasFullDayConflict || halfDayTotal >= 1) {
        setWarningModal({
          isOpen: true,
          message: 'You have already taken leave on this date.'
        });
        return;
      }
    } else {
      const hasOverlappingLeave = leaveHistory.some(leave => {
        if (leave.status !== 'Approved' && leave.status !== 'Pending') return false;
        if (editingLeaveId && leave.id === editingLeaveId) return false;
        const existingStart = new Date(leave.startDate);
        const existingEnd = new Date(leave.endDate);
        if (isNaN(existingStart.getTime()) || isNaN(existingEnd.getTime()) ||
          isNaN(newStart.getTime()) || isNaN(newEnd.getTime())) {
          return false;
        }
        return newStart <= existingEnd && newEnd >= existingStart;
      });

      if (hasOverlappingLeave) {
        setWarningModal({
          isOpen: true,
          message: 'You have already taken leave on this date.'
        });
        return;
      }
    }

    setSubmitting(true);

    let leaveTypeName = allLeaveTypes.find(type => type.value === leaveData.leaveType)?.label || leaveData.leaveType;
    const finalHolidayName = lockedRegionalHoliday || leaveData.regionalHolidayName;
    if (leaveData.leaveType === 'REGIONAL_HOLIDAY' && finalHolidayName) {
      leaveTypeName = `${leaveTypeName} - ${finalHolidayName}`;
    }

    try {
      const formData = new FormData();
      formData.append('leaveType', leaveData.leaveType);
      formData.append('startDate', leaveData.startDate);
      formData.append('endDate', leaveData.endDate);
      formData.append('dayType', leaveData.dayType);
      formData.append('totalDays', String(totalLeaveDays));
      if (lockedRegionalHoliday || leaveData.regionalHolidayName) {
        formData.append('regionalHolidayName', lockedRegionalHoliday || leaveData.regionalHolidayName || '');
      }

      if (editingLeaveId) {
        const res = await leaveAPI.updateMultipart(editingLeaveId, formData);
        const l = res.data;
        setLeaveHistory(prev => prev.map(x => x.id === editingLeaveId ? {
          id: l._id,
          leaveType: l.leaveType,
          leaveTypeName: leaveTypeName,
          startDate: l.startDate,
          endDate: l.endDate,
          dayType: l.dayType,
          totalDays: l.totalDays,
          status: l.status,
          appliedDate: l.appliedDate,
          regionalHolidayName: l.regionalHolidayName || '',
          clUsed: l.clUsed,
          slUsed: l.slUsed,
          plUsed: l.plUsed,
          negativePL: l.negativePL,
          lopDays: l.lopDays
        } : x));
        setEditingLeaveId(null);
        showNotification('Leave application updated successfully.', 'success');
      } else {
        const res = await leaveAPI.applyMultipart(formData);
        const l = res.data;
        const newLeave = {
          id: l._id || l.id || `leave-new-${Date.now()}`,
          leaveType: l.leaveType,
          leaveTypeName: leaveTypeName,
          startDate: l.startDate,
          endDate: l.endDate,
          dayType: l.dayType,
          totalDays: l.totalDays,
          status: l.status,
          appliedDate: l.appliedDate,
          regionalHolidayName: l.regionalHolidayName || '',
          clUsed: l.clUsed,
          slUsed: l.slUsed,
          plUsed: l.plUsed,
          negativePL: l.negativePL,
          lopDays: l.lopDays
        };
        setLeaveHistory(prev => [newLeave, ...prev]);
        setSubmitModal({ isOpen: true, leave: newLeave });
      }
    } catch (error: any) {
      const errMsg = error.response?.data?.error || error.response?.data?.message || 'Failed to submit leave application.';
      console.log('Error submitting leave:', errMsg, error.response?.data);
      showNotification(errMsg, 'error');
    }

    // Reset form
    setLeaveData({
      leaveType: 'PL',
      startDate: '',
      endDate: '',
      dayType: 'Full Day',
      regionalHolidayName: '',
      supportingDocuments: null
    });
    setTotalLeaveDays(0);
    setIsEditModalOpen(false);
    setSubmitting(false);
  };

  const handleEdit = (leave: LeaveApplication) => {
    if (leave.status !== 'Pending') {
      showNotification('Only Pending applications can be edited.', 'error');
      return;
    }
    setEditingLeaveId(leave.id);
    setLeaveData({
      leaveType: leave.leaveType,
      startDate: new Date(leave.startDate).toISOString().slice(0, 10),
      endDate: new Date(leave.endDate).toISOString().slice(0, 10),
      dayType: leave.dayType || 'Full Day',
      regionalHolidayName: leave.regionalHolidayName || '',
      supportingDocuments: null
    });
    setTotalLeaveDays(leave.totalDays || 0);
    setIsEditModalOpen(true);
  };

  const handleDelete = (leave: LeaveApplication) => {
    if (leave.status !== 'Pending') {
      showNotification('Only Pending applications can be deleted.', 'error');
      return;
    }
    setDeleteModal({ isOpen: true, leaveId: leave.id });
  };

  const confirmDelete = async () => {
    if (!deleteModal.leaveId) return;
    try {
      await leaveAPI.remove(deleteModal.leaveId);
      setLeaveHistory(prev => prev.filter(x => x.id !== deleteModal.leaveId));
      showNotification('Leave application deleted.', 'success');
    } catch (error) {
      showNotification('Failed to delete leave application.', 'error');
    }
    setDeleteModal({ isOpen: false, leaveId: null });
  };

  const handleView = (leave: LeaveApplication) => {
    setViewLeave(leave);
    setIsViewModalOpen(true);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Approved':
        return { bg: '#D1FAE5', text: '#065F46' };
      case 'Pending':
        return { bg: '#FEF3C7', text: '#92400E' };
      case 'Rejected':
        return { bg: '#FEE2E2', text: '#991B1B' };
      default:
        return { bg: '#F3F4F6', text: '#1F2937' };
    }
  };

  const getLeaveTypeIcon = (type: string) => {
    switch (type) {
      case 'CL': return 'home';
      case 'SL': return 'medical-services';
      case 'PL': return 'calendar-today';
      default: return 'description';
    }
  };

  const renderLeaveForm = () => (
    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border }}>
      <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 16 }}>Submit Leave Request</Text>

      {/* Leave Type Selection */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.gray, marginBottom: 8 }}>Select Leave Type *</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
          {allowedLeaveTypes.map(type => {
            const isRegionalUsed = type.value === 'REGIONAL_HOLIDAY' && leaveHistory.some(
              l => l.leaveType === 'REGIONAL_HOLIDAY' && (l.status === 'Approved' || l.status === 'Pending')
            );
            const isDisabled = isRegionalUsed;
            const isSelected = leaveData.leaveType === type.value && !isDisabled;

            return (
              <TouchableOpacity
                key={type.value}
                onPress={() => {
                  if (isDisabled) return;
                  setLeaveData(prev => ({ ...prev, leaveType: type.value }));
                }}
                activeOpacity={isDisabled ? 1 : 0.7}
                style={{
                  width: colWidth,
                  marginHorizontal: '1%',
                  marginBottom: 8,
                  paddingHorizontal: 10,
                  paddingVertical: 12,
                  borderRadius: 8,
                  borderWidth: 2,
                  borderColor: isDisabled ? COLORS.border : isSelected ? COLORS.blue : COLORS.border,
                  backgroundColor: isDisabled ? '#F5F5F5' : isSelected ? COLORS.blueLight : COLORS.white,
                  flexDirection: 'row',
                  alignItems: 'center',
                }}
              >
                <Icon
                  name={isDisabled ? 'lock' : type.icon}
                  size={18}
                  color={isDisabled ? COLORS.gray : isSelected ? COLORS.blue : COLORS.gray}
                />
                <Text style={{
                  marginLeft: 6,
                  fontSize: 12,
                  color: isDisabled ? COLORS.gray : isSelected ? COLORS.blue : COLORS.textPrimary,
                  fontWeight: isSelected ? '600' : '400',
                  flex: 1,
                  flexWrap: 'wrap'
                }}>
                  {type.label || type.value}
                  {isDisabled ? ' (Used)' : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Regional Holiday */}
      {leaveData.leaveType === 'REGIONAL_HOLIDAY' && (
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.gray, marginBottom: 8 }}>Select Regional Holiday *</Text>
          <TouchableOpacity
            onPress={() => {
              if (!lockedRegionalHoliday) setShowRegionalHolidayPicker(true);
            }}
            style={{
              borderWidth: 1,
              borderColor: COLORS.border,
              borderRadius: 8,
              padding: 12,
              backgroundColor: lockedRegionalHoliday ? COLORS.lightGray : COLORS.white,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
            activeOpacity={lockedRegionalHoliday ? 1 : 0.7}
          >
            <Text style={{ color: lockedRegionalHoliday || leaveData.regionalHolidayName ? COLORS.textPrimary : COLORS.gray }}>
              {lockedRegionalHoliday ? `${lockedRegionalHoliday} (Locked)` : (leaveData.regionalHolidayName || 'Select a holiday')}
            </Text>
            {!lockedRegionalHoliday && <Icon name="arrow-drop-down" size={24} color={COLORS.gray} />}
          </TouchableOpacity>
        </View>
      )}

      {/* Dates Section */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.gray, marginBottom: 8 }}>Start Date *</Text>
        <TouchableOpacity
          onPress={() => setShowStartDatePicker(true)}
          style={{
            borderWidth: 1,
            borderColor: leaveData.startDate ? COLORS.blue : COLORS.border,
            borderRadius: 8,
            padding: 12,
            backgroundColor: leaveData.startDate ? COLORS.blueLight : COLORS.white,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: leaveData.startDate ? COLORS.blue : COLORS.gray }}>
            {leaveData.startDate ? formatDateForDisplay(leaveData.startDate) : 'Select Date'}
          </Text>
          <Icon name="calendar-today" size={20} color={leaveData.startDate ? COLORS.blue : COLORS.gray} />
        </TouchableOpacity>
      </View>

      {/* Day Type */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.gray, marginBottom: 8 }}>Day Type</Text>
        <View style={{ flexDirection: 'row' }}>
          {dayTypes.map(type => (
            <TouchableOpacity
              key={type}
              onPress={() => handleDayTypeChange(type)}
              style={{
                flex: 1,
                paddingVertical: 12,
                marginRight: type === 'Full Day' ? 8 : 0,
                borderRadius: 8,
                backgroundColor: leaveData.dayType === type ? COLORS.blue : COLORS.filterBg,
                alignItems: 'center',
              }}
            >
              <Text style={{
                color: leaveData.dayType === type ? COLORS.white : COLORS.textPrimary,
                fontWeight: '500'
              }}>
                {type}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* End Date */}
      <View style={{ marginBottom: 16 }}>
        <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.gray, marginBottom: 8 }}>End Date *</Text>
        <TouchableOpacity
          onPress={() => !(leaveData.dayType === 'Half Day') && setShowEndDatePicker(true)}
          style={{
            borderWidth: 1,
            borderColor: leaveData.endDate ? COLORS.blue : COLORS.border,
            borderRadius: 8,
            padding: 12,
            backgroundColor: (leaveData.dayType === 'Half Day' || !leaveData.endDate) ? COLORS.white : COLORS.blueLight,
            opacity: leaveData.dayType === 'Half Day' ? 0.5 : 1,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <Text style={{ color: leaveData.endDate ? COLORS.blue : COLORS.gray }}>
            {leaveData.endDate ? formatDateForDisplay(leaveData.endDate) : 'Select Date'}
          </Text>
          <Icon name="calendar-today" size={20} color={leaveData.endDate ? COLORS.blue : COLORS.gray} />
        </TouchableOpacity>
      </View>

      {/* Total Days Display */}
      {totalLeaveDays > 0 && (
        <View style={{ marginBottom: 16, padding: 12, backgroundColor: COLORS.filterBg, borderRadius: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontSize: 14, color: COLORS.textSecondary }}>Total Leave Days:</Text>
          <Text style={{ fontSize: 16, fontWeight: '600', color: COLORS.blue }}>{totalLeaveDays} day{totalLeaveDays !== 1 ? 's' : ''}</Text>
        </View>
      )}

      {/* Leave Split Preview */}
      {leaveSplit && totalLeaveDays > 0 && (
        <View style={{ marginBottom: 16, padding: 16, backgroundColor: '#E8EAF6', borderRadius: 8, borderWidth: 1, borderColor: '#C5CAE9' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
            <Icon name="description" size={18} color="#3F51B5" />
            <Text style={{ fontSize: 14, fontWeight: '600', color: '#1A237E', marginLeft: 8 }}>
              Leave Deduction Breakdown
            </Text>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {leaveSplit.clUsed > 0 && (
              <View style={{ width: '48%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: '#303F9F' }}>Casual Leave:</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1A237E' }}>{leaveSplit.clUsed} days</Text>
              </View>
            )}
            {leaveSplit.slUsed > 0 && (
              <View style={{ width: '48%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: '#303F9F' }}>Sick Leave:</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1A237E' }}>{leaveSplit.slUsed} days</Text>
              </View>
            )}
            {leaveSplit.plUsed > 0 && (
              <View style={{ width: '48%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: '#303F9F' }}>Privilege Leave:</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#1A237E' }}>{leaveSplit.plUsed} days</Text>
              </View>
            )}
            {leaveSplit.negativePL > 0 && (
              <View style={{ width: '48%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: '#D32F2F' }}>Negative PL:</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#B71C1C' }}>{leaveSplit.negativePL} days</Text>
              </View>
            )}
            {leaveSplit.lopDays > 0 && (
              <View style={{ width: '48%', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontSize: 12, color: '#E64A19' }}>Loss of Pay (LOP):</Text>
                <Text style={{ fontSize: 12, fontWeight: 'bold', color: '#BF360C' }}>{leaveSplit.lopDays} days</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* Submit Button */}
      <TouchableOpacity
        onPress={handleSubmit}
        disabled={submitting}
        style={{
          backgroundColor: submitting ? COLORS.gray : COLORS.blue,
          paddingVertical: 14,
          borderRadius: 8,
          alignItems: 'center',
        }}
      >
        {submitting ? (
          <ActivityIndicator size="small" color={COLORS.white} />
        ) : (
          <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '600' }}>
            {editingLeaveId ? 'Update Leave Application' : 'Submit Leave Application'}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderLeaveBalanceCard = (type: string, label: string, icon: string, color: string, bgColor: string, cardStyle?: any) => (
    <View style={[{ backgroundColor: bgColor, padding: 14, borderRadius: 8, borderWidth: 1, borderColor: color + '30', marginBottom: 10 }, { width: colWidth, marginHorizontal: '1%' }, cardStyle]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, flex: 1, flexWrap: 'wrap' }}>{label}</Text>
        <Icon name={icon} size={18} color={color} />
      </View>
      <Text style={{ fontSize: 24, fontWeight: 'bold', color: color }}>{getAvailableBalance(type)} days</Text>
      <Text style={{ fontSize: 12, color: COLORS.gray, marginTop: 2 }}>Used: {usedLeaves[type as keyof UsedLeaves]} days</Text>
    </View>
  );

  const renderLeaveHistoryItem = ({ item }: { item: LeaveApplication }) => {
    const statusColors = getStatusBadge(item.status);
    const refId = item.id ? `REF-#LV-${String(item.id).slice(-6).toUpperCase()}` : 'REF-#LV-APP';

    return (
      <View style={{
        backgroundColor: COLORS.white,
        padding: 14,
        marginBottom: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderLeftWidth: 4,
        borderLeftColor: statusColors.text,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2
      }}>
        {/* Top Header Row */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', flex: 1, paddingRight: 8 }}>
            <View style={{ padding: 8, backgroundColor: statusColors.bg, borderRadius: 8, marginRight: 10, marginTop: 2 }}>
              <Icon name={getLeaveTypeIcon(item.leaveType)} size={18} color={statusColors.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, flexWrap: 'wrap' }}>{item.leaveTypeName}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 11, color: COLORS.gray, marginRight: 8, fontWeight: '500' }}>{item.dayType}</Text>
                <View style={{ backgroundColor: '#F1F5F9', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, borderWidth: 1, borderColor: '#E2E8F0' }}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: '#475569', letterSpacing: 0.5 }}>{refId}</Text>
                </View>
              </View>
            </View>
          </View>
          <View style={{ backgroundColor: statusColors.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontSize: 11, color: statusColors.text, fontWeight: '700' }}>{item.status}</Text>
          </View>
        </View>

        {/* Structured Date & Duration Box */}
        <View style={{
          backgroundColor: '#F8FAFC',
          borderRadius: 8,
          padding: 10,
          marginVertical: 6,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderWidth: 1,
          borderColor: '#E2E8F0'
        }}>
          <View style={{ flex: 1, alignItems: 'flex-start', paddingLeft: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.5 }}>From</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 }}>{formatDateForDisplay(item.startDate)}</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'center', borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.5 }}>To</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 }}>{formatDateForDisplay(item.endDate)}</Text>
          </View>
          <View style={{ flex: 1, alignItems: 'flex-end', paddingRight: 4 }}>
            <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.gray, textTransform: 'uppercase', letterSpacing: 0.5 }}>Days</Text>
            <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.blue, marginTop: 2 }}>{item.totalDays}</Text>
          </View>
        </View>

        {/* Footer Actions & Verified Status */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 6, marginTop: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Icon name="verified" size={14} color={COLORS.green} />
            <Text style={{ fontSize: 11, color: COLORS.gray, marginLeft: 4, fontWeight: '500' }}>Verified</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TouchableOpacity onPress={() => handleView(item)} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 14, paddingVertical: 4 }}>
              <Icon name="visibility" size={16} color={COLORS.blue} />
              <Text style={{ fontSize: 12, color: COLORS.blue, marginLeft: 4, fontWeight: '600' }}>View</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleEdit(item)}
              disabled={item.status !== 'Pending'}
              style={{ flexDirection: 'row', alignItems: 'center', marginRight: 14, paddingVertical: 4, opacity: item.status === 'Pending' ? 1 : 0.4 }}
            >
              <Icon name="edit" size={16} color={item.status === 'Pending' ? COLORS.green : COLORS.gray} />
              <Text style={{ fontSize: 12, color: item.status === 'Pending' ? COLORS.green : COLORS.gray, marginLeft: 4, fontWeight: '600' }}>Edit</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleDelete(item)}
              disabled={item.status !== 'Pending'}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4, opacity: item.status === 'Pending' ? 1 : 0.4 }}
            >
              <Icon name="delete" size={16} color={item.status === 'Pending' ? COLORS.red : COLORS.gray} />
              <Text style={{ fontSize: 12, color: item.status === 'Pending' ? COLORS.red : COLORS.gray, marginLeft: 4, fontWeight: '600' }}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <CommonHeader title="Leave Applications" showBack={true} />

      {/* Notification Banner */}
      {notification.visible && (
        <View style={{
          position: 'absolute',
          top: Platform.OS === 'ios' ? 60 : 10,
          left: 16,
          right: 16,
          zIndex: 1000,
          backgroundColor: notification.type === 'success' ? COLORS.greenLight :
            notification.type === 'error' ? COLORS.redLight : COLORS.blueLight,
          padding: 12,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: notification.type === 'success' ? COLORS.green :
            notification.type === 'error' ? COLORS.red : COLORS.blue,
        }}>
          <Text style={{
            color: notification.type === 'success' ? COLORS.green :
              notification.type === 'error' ? COLORS.red : COLORS.blue,
            fontWeight: '500'
          }}>
            {notification.message}
          </Text>
        </View>
      )}

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        {/* Leave Request Form */}
        {renderLeaveForm()}

        {/* Leave Summary */}
        <View style={{ backgroundColor: COLORS.white, borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: COLORS.border }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 16 }}>Leave Summary</Text>

          {/* 2-column grid: CL & SL in first row, PL spans half in second row */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
            {renderLeaveBalanceCard('CL', 'Casual Leave (CL)', 'home', COLORS.green, '#E8F5E9')}
            {renderLeaveBalanceCard('SL', 'Sick Leave (SL)', 'medical-services', COLORS.red, '#FFEBEE')}
            {renderLeaveBalanceCard('PL', 'Privilege Leave (PL)', 'calendar-today', COLORS.blue, '#E3F2FD')}
          </View>
        </View>

        {/* Leave History */}
        <View style={{ backgroundColor: COLORS.white, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: COLORS.border }}>
          <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 16 }}>Leave History</Text>

          {leaveHistory.length === 0 ? (
            <View style={{ alignItems: 'center', padding: 40 }}>
              <Icon name="history" size={48} color={COLORS.lightGray} />
              <Text style={{ fontSize: 16, color: COLORS.gray, marginTop: 12 }}>No leave history found</Text>
              <Text style={{ fontSize: 13, color: COLORS.gray, marginTop: 4 }}>Submit your first leave application</Text>
            </View>
          ) : (
            <FlatList
              data={leaveHistory}
              renderItem={renderLeaveHistoryItem}
              keyExtractor={(item, index) => item.id ? `leave-${item.id}` : `leave-idx-${index}`}
              scrollEnabled={false}
            />
          )}
        </View>
      </ScrollView>

      {/* Footer */}
      <CommonFooter
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Leave • Applications • History • "
      />

      {/* Date Pickers */}
      {showStartDatePicker && (
        <DateTimePicker
          value={leaveData.startDate ? new Date(leaveData.startDate) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowStartDatePicker(false);
            if (selectedDate) {
              handleInputChange('startDate', formatDateForInput(selectedDate));
            }
          }}
          minimumDate={firstDayPrevMonth}
          maximumDate={lastDayCurrentMonth}
        />
      )}

      {showEndDatePicker && (
        <DateTimePicker
          value={leaveData.endDate ? new Date(leaveData.endDate) : new Date()}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(event, selectedDate) => {
            setShowEndDatePicker(false);
            if (selectedDate) {
              handleInputChange('endDate', formatDateForInput(selectedDate));
            }
          }}
          minimumDate={leaveData.startDate ? new Date(leaveData.startDate) : firstDayPrevMonth}
          maximumDate={lastDayCurrentMonth}
        />
      )}

      {/* Regional Holiday Picker Modal */}
      <Modal
        visible={showRegionalHolidayPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRegionalHolidayPicker(false)}
      >
        <TouchableOpacity
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}
          activeOpacity={1}
          onPress={() => setShowRegionalHolidayPicker(false)}
        >
          <View style={{
            position: 'absolute',
            bottom: 0,
            left: 0,
            right: 0,
            backgroundColor: COLORS.white,
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            maxHeight: '60%',
          }}>
            <View style={{ padding: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
              <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary }}>Select Regional Holiday</Text>
            </View>
            <ScrollView>
              {(() => {
                // Determine which holidays have already been used
                const usedHolidayNames = new Set(
                  leaveHistory
                    .filter(l => l.leaveType === 'REGIONAL_HOLIDAY' && (l.status === 'Approved' || l.status === 'Pending'))
                    .map(l => l.regionalHolidayName)
                    .filter(Boolean)
                );

                return (
                  <>
                    {regionalHolidays.length === 0 && (
                      <View style={{ padding: 20, alignItems: 'center' }}>
                        <Text style={{ color: COLORS.gray }}>No regional holidays available</Text>
                      </View>
                    )}
                    {regionalHolidays.map(holiday => {
                      const isUsed = usedHolidayNames.has(holiday.name);
                      return (
                        <TouchableOpacity
                          key={holiday._id}
                          onPress={() => {
                            if (isUsed) return; // prevent selecting used holiday
                            const dateObj = holiday.date ? new Date(holiday.date) : null;
                            const formattedDate = (dateObj && !isNaN(dateObj.getTime())) ? formatDateForInput(dateObj) : '';
                            setLeaveData(prev => ({
                              ...prev,
                              regionalHolidayName: holiday.name,
                              ...(formattedDate ? { startDate: formattedDate, endDate: formattedDate, dayType: 'Full Day' } : {})
                            }));
                            if (formattedDate) {
                              setTotalLeaveDays(1);
                            }
                            setShowRegionalHolidayPicker(false);
                          }}
                          style={{
                            padding: 16,
                            borderBottomWidth: 1,
                            borderBottomColor: COLORS.border,
                            backgroundColor: isUsed ? '#F5F5F5' : COLORS.white,
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                          activeOpacity={isUsed ? 1 : 0.7}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 16, color: isUsed ? COLORS.gray : COLORS.textPrimary }}>
                              {holiday.name}
                            </Text>
                            {holiday.date && (
                              <Text style={{ fontSize: 12, color: COLORS.gray, marginTop: 4 }}>
                                {new Date(holiday.date).toLocaleDateString('en-GB')}
                              </Text>
                            )}
                          </View>
                          {isUsed && (
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <Icon name="lock" size={16} color={COLORS.orange} />
                              <Text style={{ fontSize: 11, color: COLORS.orange, marginLeft: 4, fontWeight: '600' }}>Used</Text>
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </>
                );
              })()}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* View Leave Modal */}
      <Modal
        visible={isViewModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsViewModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{
            flex: 1,
            backgroundColor: COLORS.white,
            marginTop: 50,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: COLORS.border,
              backgroundColor: COLORS.primary,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}>
              <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.white }}>Leave Application</Text>
              <TouchableOpacity onPress={() => setIsViewModalOpen(false)}>
                <Icon name="close" size={24} color={COLORS.white} />
              </TouchableOpacity>
            </View>

            {viewLeave && (
              <ScrollView style={{ padding: 16 }}>
                <View style={{ backgroundColor: COLORS.filterBg, borderRadius: 8, padding: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>Leave Type</Text>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: COLORS.textPrimary }}>{viewLeave.leaveTypeName}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>Start Date</Text>
                    <Text style={{ fontSize: 16, color: COLORS.textPrimary }}>{formatDateForDisplay(viewLeave.startDate)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>End Date</Text>
                    <Text style={{ fontSize: 16, color: COLORS.textPrimary }}>{formatDateForDisplay(viewLeave.endDate)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>Day Type</Text>
                    <Text style={{ fontSize: 16, color: COLORS.textPrimary }}>{viewLeave.dayType}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>Total Days</Text>
                    <Text style={{ fontSize: 16, fontWeight: '600', color: COLORS.blue }}>{viewLeave.totalDays}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 }}>
                    <Text style={{ fontSize: 14, color: COLORS.gray }}>Status</Text>
                    <View style={[{ paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 }, { backgroundColor: getStatusBadge(viewLeave.status).bg }]}>
                      <Text style={{ fontSize: 12, color: getStatusBadge(viewLeave.status).text, fontWeight: '600' }}>{viewLeave.status}</Text>
                    </View>
                  </View>
                </View>
              </ScrollView>
            )}

            <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: COLORS.border }}>
              <TouchableOpacity
                onPress={() => setIsViewModalOpen(false)}
                style={{
                  backgroundColor: COLORS.primary,
                  paddingVertical: 12,
                  borderRadius: 8,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: COLORS.white, fontWeight: '600' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Edit Modal */}
      <Modal
        visible={isEditModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsEditModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View style={{
            flex: 1,
            backgroundColor: COLORS.white,
            marginTop: 50,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}>
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 16,
              borderBottomWidth: 1,
              borderBottomColor: COLORS.border,
              backgroundColor: COLORS.primary,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
            }}>
              <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.white }}>Edit Leave Application</Text>
              <TouchableOpacity onPress={() => {
                setIsEditModalOpen(false);
                setEditingLeaveId(null);
                setLeaveData({
                  leaveType: 'PL',
                  startDate: '',
                  endDate: '',
                  dayType: 'Full Day',
                  regionalHolidayName: '',
                  supportingDocuments: null
                });
                setTotalLeaveDays(0);
              }}>
                <Icon name="close" size={24} color={COLORS.white} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ padding: 16 }}>
              {renderLeaveForm()}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Warning Modal */}
      <Modal
        visible={warningModal.isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setWarningModal({ isOpen: false, message: '' })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '80%', maxWidth: 300, padding: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 12, textAlign: 'center' }}>Balance Check</Text>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginBottom: 20, textAlign: 'center' }}>
              {warningModal.message}
            </Text>
            <TouchableOpacity
              onPress={() => setWarningModal({ isOpen: false, message: '' })}
              style={{
                backgroundColor: COLORS.blue,
                paddingVertical: 10,
                borderRadius: 6,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: COLORS.white, fontWeight: '600' }}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        visible={deleteModal.isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModal({ isOpen: false, leaveId: null })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '80%', maxWidth: 300, padding: 20 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: COLORS.textPrimary, marginBottom: 12, textAlign: 'center' }}>Confirm Deletion</Text>
            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginBottom: 20, textAlign: 'center' }}>
              Are you sure you want to delete this leave application? This action cannot be undone.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
              <TouchableOpacity
                onPress={() => setDeleteModal({ isOpen: false, leaveId: null })}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 6,
                  borderWidth: 1,
                  borderColor: COLORS.border,
                  alignItems: 'center',
                  marginRight: 8,
                }}
              >
                <Text style={{ color: COLORS.textPrimary }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={confirmDelete}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: 6,
                  backgroundColor: COLORS.red,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: COLORS.white, fontWeight: '600' }}>Delete</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Submit Success Modal */}
      <Modal
        visible={submitModal.isOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSubmitModal({ isOpen: false, leave: null })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '80%', maxWidth: 300, padding: 20 }}>
            <View style={{ alignItems: 'center', marginBottom: 16 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.greenLight, justifyContent: 'center', alignItems: 'center' }}>
                <Icon name="check" size={24} color={COLORS.green} />
              </View>
              <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginTop: 12 }}>Leave Submitted</Text>
            </View>

            {submitModal.leave && (
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginBottom: 8 }}>
                  Your leave request has been submitted.
                </Text>
                <View style={{ backgroundColor: COLORS.filterBg, padding: 12, borderRadius: 8 }}>
                  <Text style={{ fontSize: 13, color: COLORS.textPrimary }}>
                    <Text style={{ fontWeight: '600' }}>Type:</Text> {submitModal.leave.leaveTypeName}
                  </Text>
                  <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 4 }}>
                    <Text style={{ fontWeight: '600' }}>Period:</Text> {formatDateForDisplay(submitModal.leave.startDate)} to {formatDateForDisplay(submitModal.leave.endDate)}
                  </Text>
                  <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 4 }}>
                    <Text style={{ fontWeight: '600' }}>Days:</Text> {submitModal.leave.totalDays}
                  </Text>
                  <Text style={{ fontSize: 13, color: COLORS.textPrimary, marginTop: 4 }}>
                    <Text style={{ fontWeight: '600' }}>Status:</Text> {submitModal.leave.status}
                  </Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              onPress={() => setSubmitModal({ isOpen: false, leave: null })}
              style={{
                backgroundColor: COLORS.blue,
                paddingVertical: 10,
                borderRadius: 6,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: COLORS.white, fontWeight: '600' }}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

export default LeaveApplicationsScreen;