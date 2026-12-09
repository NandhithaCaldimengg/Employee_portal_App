// src/screens/HolidayWorkingRequestScreen.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Modal, TextInput, Alert, ActivityIndicator, FlatList, Platform, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';
import api from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Picker } from '@react-native-picker/picker';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
  scale, moderateScale, verticalScale, wp, hp,
  SPACING, FONT_SIZE, ICON_SIZE, BORDER_RADIUS, FOOTER_HEIGHT,
} from '../utils/responsive';

const COLORS = {
  primary: '#0A0F2C',
  white: '#FFFFFF',
  gray: '#64748b',
  lightGray: '#f8fafc',
  border: '#e2e8f0',
  success: '#10b981',
  danger: '#ef4444',
  warning: '#f59e0b',
  info: '#3b82f6',
  purple: '#8b5cf6',
  darkBlue: '#1e293b'
};

const HolidayWorkingRequestScreen = () => {
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<Record<string, boolean>>({});
  const [statusFilter, setStatusFilter] = useState('All');
  const [listDivisionFilter, setListDivisionFilter] = useState('All');
  const [listProjectFilter, setListProjectFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [viewingRequest, setViewingRequest] = useState<any>(null);
  const [editingRequestId, setEditingRequestId] = useState<string | null>(null);
  const [remarksModal, setRemarksModal] = useState<{
    visible: boolean;
    id: string | null;
    nextStatus: string;
    title: string;
    remarks: string;
  }>({ visible: false, id: null, nextStatus: '', title: '', remarks: '' });
  const [verifyModal, setVerifyModal] = useState<{
    visible: boolean;
    request: any | null;
    loading: boolean;
    submitting: boolean;
    employees: any[];
    remarks: string;
  }>({ visible: false, request: null, loading: false, submitting: false, employees: [], remarks: '' });

  // Form states
  const [workingDate, setWorkingDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [holidayType, setHolidayType] = useState('Saturday');
  const [division, setDivision] = useState('');
  const [projectName, setProjectName] = useState('');
  const [reason, setReason] = useState('');
  const [shiftTiming, setShiftTiming] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // New form states
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const [allProjects, setAllProjects] = useState<any[]>([]);
  const [selectedEmployees, setSelectedEmployees] = useState<any[]>([]);
  const [loadingFormOptions, setLoadingFormOptions] = useState(false);
  const [showEmployeeDropdown, setShowEmployeeDropdown] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');

  useEffect(() => {
    loadUserAndData();
  }, []);

  const loadUserAndData = async () => {
    try {
      let currentUser = null;
      const userStr = await AsyncStorage.getItem('user');
      if (userStr) {
        currentUser = JSON.parse(userStr);
        setUser(currentUser);
      }
      fetchRequests();
      fetchFormDependencies(currentUser);
    } catch (e) {
      console.error(e);
      setLoading(false);
    }
  };

  const fetchFormDependencies = async (currentUser: any) => {
    try {
      setLoadingFormOptions(true);
      const isPrivileged = ["hr", "admin", "manager", "director"].includes((currentUser?.role || '').toLowerCase());
      const empEndpoint = isPrivileged ? "/employees?status=Active" : "/teams/my-team";

      const safeFetch = async (endpoint: string) => {
        try {
          const res = await api.get(endpoint);
          return res;
        } catch (err) {
          return null;
        }
      };

      const [empRes, projRes, allocRes] = await Promise.all([
        safeFetch(empEndpoint),
        safeFetch("/projects"),
        safeFetch("/allocations")
      ]);

      if (empRes) {
        const emps = empRes.data?.data || empRes.data;
        setAllEmployees(Array.isArray(emps) ? emps : []);
      } else {
        setAllEmployees([]);
      }

      const projectsList = projRes ? projRes.data : [];
      const allocationsList = allocRes ? allocRes.data : [];

      const list: any[] = [];
      const seen = new Set();

      if (Array.isArray(projectsList)) {
        projectsList.forEach((p: any) => {
          if (p && p.name && p.division) {
            const key = `${String(p.name).trim()}|${String(p.division).trim()}`;
            if (!seen.has(key)) {
              seen.add(key);
              list.push({ name: String(p.name).trim(), division: String(p.division).trim() });
            }
          }
        });
      }

      if (Array.isArray(allocationsList)) {
        allocationsList.forEach((a: any) => {
          if (a) {
            const div = a.projectDivision || a.division;
            if (a.projectName && div) {
              const key = `${String(a.projectName).trim()}|${String(div).trim()}`;
              if (!seen.has(key)) {
                seen.add(key);
                list.push({ name: String(a.projectName).trim(), division: String(div).trim() });
              }
            }
          }
        });
      }
      setAllProjects(list);
    } catch (e) {
      console.error('Error fetching form dependencies', e);
    } finally {
      setLoadingFormOptions(false);
    }
  };

  const fetchRequests = async (showRefreshing = false) => {
    try {
      if (showRefreshing) setRefreshing(true);
      else setLoading(true);
      const res = await api.get('/holiday-working-requests');
      if (res.data.success) {
        setRequests(res.data.data || []);
      }
    } catch (e: any) {
      console.error('Error fetching requests', e);
      Alert.alert('Error', e.response?.data?.message || 'Failed to load requests');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleAction = (id: string, nextStatus: string) => {
    setRemarksModal({
      visible: true,
      id,
      nextStatus,
      title: nextStatus === 'Rejected' ? 'Reject Request' : 'Approve Request',
      remarks: '',
    });
  };

  const submitStatusWithRemarks = async () => {
    const { id, nextStatus, remarks } = remarksModal;
    if (!id) return;
    if (nextStatus === 'Rejected' && !remarks.trim()) {
      Alert.alert('Validation', 'Please enter a reason for rejection.');
      return;
    }
    try {
      setActionLoading(prev => ({ ...prev, [id]: true }));
      const res = await api.put(`/holiday-working-requests/${id}/status`, {
        status: nextStatus,
        remarks: remarks.trim() || (nextStatus === 'Rejected' ? 'Rejected from mobile' : 'Approved from mobile'),
      });
      if (res.data.success) {
        setRemarksModal({ visible: false, id: null, nextStatus: '', title: '', remarks: '' });
        if (viewingRequest?._id === id) setViewingRequest(res.data.data || null);
        fetchRequests();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to update status');
    } finally {
      setActionLoading(prev => ({ ...prev, [id]: false }));
    }
  };

  const handleOpenVerifyAttendance = async (item: any) => {
    setVerifyModal({
      visible: true,
      request: item,
      loading: true,
      submitting: false,
      employees: Array.isArray(item.employees) ? item.employees : [],
      remarks: '',
    });
    try {
      const res = await api.get(`/holiday-working-requests/${item._id}/verify-attendance`);
      if (res.data?.success && Array.isArray(res.data.data)) {
        setVerifyModal(prev => ({ ...prev, employees: res.data.data, loading: false }));
      } else {
        setVerifyModal(prev => ({ ...prev, loading: false }));
      }
    } catch (e: any) {
      setVerifyModal(prev => ({ ...prev, loading: false }));
      Alert.alert('Error', e.response?.data?.message || 'Failed to fetch attendance verification data');
    }
  };

  const updateVerifyEmployee = (empId: string, patch: Record<string, any>) => {
    setVerifyModal(prev => ({
      ...prev,
      employees: prev.employees.map(emp =>
        emp.employeeId === empId ? { ...emp, ...patch } : emp
      ),
    }));
  };

  const handleFinalizeAttendance = async () => {
    if (!verifyModal.request?._id) return;
    try {
      setVerifyModal(prev => ({ ...prev, submitting: true }));
      const res = await api.post(`/holiday-working-requests/${verifyModal.request._id}/finalize-attendance`, {
        employees: verifyModal.employees,
        remarks: verifyModal.remarks.trim() || 'Attendance verified and finalized from mobile',
      });
      if (res.data?.success) {
        Alert.alert('Success', 'Attendance verified and holiday allowances processed.');
        setVerifyModal({ visible: false, request: null, loading: false, submitting: false, employees: [], remarks: '' });
        if (viewingRequest?._id === verifyModal.request._id) {
          setViewingRequest(res.data.data || null);
        }
        fetchRequests();
      }
    } catch (e: any) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to finalize attendance');
    } finally {
      setVerifyModal(prev => ({ ...prev, submitting: false }));
    }
  };

  const resetForm = () => {
    setEditingRequestId(null);
    setWorkingDate('');
    setHolidayType('Saturday');
    setDivision('');
    setProjectName('');
    setReason('');
    setShiftTiming('');
    setSelectedEmployees([]);
  };

  const handleOpenCreate = () => {
    resetForm();
    setIsFormOpen(true);
  };

  const handleOpenEdit = (item: any) => {
    setEditingRequestId(item._id);
    const formattedDate = item.workingDate
      ? new Date(item.workingDate).toISOString().split('T')[0]
      : '';
    setWorkingDate(formattedDate);
    setHolidayType(item.holidayType || 'Saturday');
    setDivision(item.division || '');
    setProjectName(item.projectName || '');
    setReason(item.reason || '');
    setShiftTiming(item.shiftTiming || '');
    setSelectedEmployees(Array.isArray(item.employees) ? item.employees : []);
    setViewingRequest(null);
    setIsFormOpen(true);
  };

  const handleDelete = (id: string) => {
    Alert.alert(
      'Delete Request',
      'Are you sure you want to delete this holiday working request?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setActionLoading(prev => ({ ...prev, [id]: true }));
              const res = await api.delete(`/holiday-working-requests/${id}`);
              if (res.data?.success !== false) {
                Alert.alert('Success', 'Request deleted successfully');
                if (viewingRequest?._id === id) setViewingRequest(null);
                fetchRequests();
              }
            } catch (e: any) {
              Alert.alert('Error', e.response?.data?.message || 'Failed to delete request');
            } finally {
              setActionLoading(prev => ({ ...prev, [id]: false }));
            }
          },
        },
      ]
    );
  };

  const handleSubmit = async () => {
    if (!workingDate || !holidayType || !division || !projectName || !shiftTiming || !reason) {
      Alert.alert("Validation", "Please fill all required fields");
      return;
    }

    // Validate date format YYYY-MM-DD
    if (!/^\d{4}-\d{2}-\d{2}$/.test(workingDate)) {
      Alert.alert("Validation", "Date must be in YYYY-MM-DD format");
      return;
    }

    if (selectedEmployees.length === 0) {
      Alert.alert("Validation", "Please select at least one employee.");
      return;
    }

    try {
      setSubmitting(true);
      const payload = {
        workingDate,
        holidayType,
        division,
        projectName,
        reason,
        shiftTiming,
        employees: selectedEmployees
      };

      const res = editingRequestId
        ? await api.put(`/holiday-working-requests/${editingRequestId}`, payload)
        : await api.post('/holiday-working-requests', payload);

      if (res.data.success) {
        Alert.alert("Success", editingRequestId ? "Request updated successfully" : "Request submitted successfully");
        setIsFormOpen(false);
        resetForm();
        fetchRequests();
      }
    } catch (e: any) {
      Alert.alert("Error", e.response?.data?.message || "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  };

  const userRole = (user?.role || '').toLowerCase();
  const isHRAdmin = ['hr', 'admin'].includes(userRole);
  const isGM = ['manager', 'director'].includes(userRole);
  const isPrivileged = ['admin', 'manager', 'projectmanager', 'project_manager', 'hr', 'teamlead'].includes(userRole);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Approved": return COLORS.success;
      case "Rejected": return COLORS.danger;
      case "Pending HR Approval": return COLORS.warning;
      case "Pending General Manager Approval": return COLORS.info;
      case "Attendance Pending": return '#EA580C';
      case "Attendance Verified": return COLORS.purple;
      case "Completed": return COLORS.success;
      default: return COLORS.gray;
    }
  };

  const uniqueDivisions = Array.from(new Set(allEmployees.map(e => e.division).filter(Boolean))).sort();

  const uniqueFilteredProjects = Array.from(
    new Set(
      allProjects
        .filter(p => p.division === division)
        .map(p => p.name)
        .filter(Boolean)
    )
  ).sort();

  const displayedEmployees = division
    ? allEmployees.filter(emp => emp.division === division)
    : [];

  const STATUS_FILTERS = [
    'All',
    'Pending HR Approval',
    'Pending General Manager Approval',
    'Approved',
    'Attendance Pending',
    'Attendance Verified',
    'Completed',
    'Rejected',
  ];

  const MONTHS_LIST = [
    { label: 'All Months', value: 'All' },
    { label: 'January', value: '1' },
    { label: 'February', value: '2' },
    { label: 'March', value: '3' },
    { label: 'April', value: '4' },
    { label: 'May', value: '5' },
    { label: 'June', value: '6' },
    { label: 'July', value: '7' },
    { label: 'August', value: '8' },
    { label: 'September', value: '9' },
    { label: 'October', value: '10' },
    { label: 'November', value: '11' },
    { label: 'December', value: '12' },
  ];

  const uniqueListDivisions = Array.from(new Set(requests.map(r => r.division).filter(Boolean))).sort();
  const uniqueListProjects = Array.from(
    new Set(
      requests
        .filter(r => listDivisionFilter === 'All' || r.division === listDivisionFilter)
        .map(r => r.projectName)
        .filter(Boolean)
    )
  ).sort();
  const uniqueListLocations = Array.from(
    new Set(
      requests.flatMap(r => [
        r.location,
        ...(Array.isArray(r.employees) ? r.employees.map((e: any) => e.location) : []),
      ]).filter(Boolean)
    )
  ).sort();
  const uniqueListYears = Array.from(
    new Set(
      requests
        .map(r => (r.workingDate ? String(new Date(r.workingDate).getFullYear()) : ''))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  const filteredRequests = requests.filter((r: any) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (listDivisionFilter !== 'All' && r.division !== listDivisionFilter) return false;
    if (listProjectFilter !== 'All' && r.projectName !== listProjectFilter) return false;
    if (locationFilter !== 'All') {
      const hasLoc =
        r.location === locationFilter ||
        (Array.isArray(r.employees) && r.employees.some((e: any) => e.location === locationFilter));
      if (!hasLoc) return false;
    }
    if (monthFilter !== 'All' && r.workingDate) {
      if (String(new Date(r.workingDate).getMonth() + 1) !== monthFilter) return false;
    }
    if (yearFilter !== 'All' && r.workingDate) {
      if (String(new Date(r.workingDate).getFullYear()) !== yearFilter) return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const empMatch = Array.isArray(r.employees)
        ? r.employees.some(
            (e: any) =>
              (e.employeeName || '').toLowerCase().includes(q) ||
              (e.employeeId || '').toLowerCase().includes(q)
          )
        : false;
      const matches =
        (r.requestId || '').toLowerCase().includes(q) ||
        (r.projectName || '').toLowerCase().includes(q) ||
        (r.createdByName || '').toLowerCase().includes(q) ||
        (r.division || '').toLowerCase().includes(q) ||
        empMatch;
      if (!matches) return false;
    }
    return true;
  });

  const getStatusBgColor = (status: string) => {
    switch (status) {
      case "Approved":
      case "Completed": return '#DCFCE7';
      case "Rejected": return '#FEE2E2';
      case "Pending HR Approval": return '#FEF3C7';
      case "Pending General Manager Approval": return '#DBEAFE';
      case "Attendance Pending": return '#FFEDD5';
      case "Attendance Verified": return '#F3E8FF';
      default: return '#F1F5F9';
    }
  };

  const renderItem = ({ item }: { item: any }) => {
    const canHRApprove = isHRAdmin && item.status === 'Pending HR Approval';
    const canGMApprove = isGM && item.status === 'Pending General Manager Approval';
    const canApprove = canHRApprove || canGMApprove;
    const canReject =
      (isHRAdmin && item.status === 'Pending HR Approval') ||
      (isGM && item.status === 'Pending General Manager Approval');
    const canVerifyAttendance =
      isHRAdmin && ['Approved', 'Attendance Pending', 'Attendance Verified'].includes(item.status);
    const canEditOrDelete =
      isPrivileged || (item.createdBy === user?.employeeId && item.status === 'Pending HR Approval');
    const empCount = Array.isArray(item.employees) ? item.employees.length : 0;

    return (
      <View
        style={{
          backgroundColor: COLORS.white,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: COLORS.border,
          padding: 14,
          marginBottom: 12,
        }}
      >
        {/* Top Row: Request ID + Applied By + Status Pill */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
          <View style={{ flex: 1, marginRight: 10 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: COLORS.primary }} numberOfLines={1}>
              {item.requestId}
            </Text>
            <Text style={{ fontSize: 12, color: COLORS.gray, marginTop: 2 }} numberOfLines={1}>
              Applied by: {item.createdByName || 'N/A'}
            </Text>
          </View>

          <View
            style={{
              backgroundColor: getStatusBgColor(item.status),
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 12,
            }}
          >
            <Text style={{ fontSize: 11, color: getStatusColor(item.status), fontWeight: '700' }} numberOfLines={1}>
              {item.status}
            </Text>
          </View>
        </View>

        {/* Middle 2-Column Info Grid */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10, marginBottom: 10, rowGap: 8 }}>
          <View style={{ width: '50%', paddingRight: 8 }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Working Date</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.darkBlue, marginTop: 2 }}>
              {item.workingDate ? new Date(item.workingDate).toLocaleDateString('en-GB') : '-'}
            </Text>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Holiday Type</Text>
            <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.darkBlue, marginTop: 2 }} numberOfLines={1}>
              {item.holidayType || '-'}
            </Text>
          </View>
          <View style={{ width: '50%', paddingRight: 8 }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Division</Text>
            <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.darkBlue, marginTop: 2 }} numberOfLines={1}>
              {item.division || '-'}
            </Text>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Project Name</Text>
            <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.darkBlue, marginTop: 2 }} numberOfLines={1}>
              {item.projectName || '-'}
            </Text>
          </View>
          <View style={{ width: '50%', paddingRight: 8 }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Employees</Text>
            <View style={{ backgroundColor: '#EEF2FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, alignSelf: 'flex-start', marginTop: 3 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5' }}>
                {empCount} {empCount === 1 ? 'employee' : 'employees'}
              </Text>
            </View>
          </View>
          <View style={{ width: '50%' }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Shift Timing</Text>
            <Text style={{ fontSize: 13, fontWeight: '500', color: COLORS.darkBlue, marginTop: 2 }} numberOfLines={1}>
              {item.shiftTiming || '-'}
            </Text>
          </View>
          <View style={{ width: '100%' }}>
            <Text style={{ fontSize: 11, color: COLORS.gray }}>Reason</Text>
            <Text style={{ fontSize: 13, color: COLORS.darkBlue, marginTop: 2 }} numberOfLines={2}>
              {item.reason || '-'}
            </Text>
          </View>
        </View>

        {/* Bottom Row: Left-aligned Circular Action Icons (matching Exit Approval) */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 }}>
          <TouchableOpacity
            onPress={() => setViewingRequest(item)}
            style={{ padding: 8, backgroundColor: '#EEF2FF', borderRadius: 20 }}
          >
            <Icon name="eye" size={18} color="#4F46E5" />
          </TouchableOpacity>

          {canApprove && (
            <TouchableOpacity
              disabled={!!actionLoading[item._id]}
              onPress={() => handleAction(item._id, canHRApprove ? 'Pending General Manager Approval' : 'Approved')}
              style={{ padding: 8, backgroundColor: '#DCFCE7', borderRadius: 20 }}
            >
              {actionLoading[item._id] ? (
                <ActivityIndicator size="small" color={COLORS.success} />
              ) : (
                <Icon name="check" size={18} color={COLORS.success} />
              )}
            </TouchableOpacity>
          )}

          {canReject && (
            <TouchableOpacity
              disabled={!!actionLoading[item._id]}
              onPress={() => handleAction(item._id, 'Rejected')}
              style={{ padding: 8, backgroundColor: '#FEE2E2', borderRadius: 20 }}
            >
              <Icon name="close" size={18} color={COLORS.danger} />
            </TouchableOpacity>
          )}

          {canVerifyAttendance && (
            <TouchableOpacity
              onPress={() => handleOpenVerifyAttendance(item)}
              style={{ padding: 8, backgroundColor: '#F3E8FF', borderRadius: 20 }}
            >
              <Icon name="calendar-check" size={18} color={COLORS.purple} />
            </TouchableOpacity>
          )}

          {canEditOrDelete && (
            <>
              <TouchableOpacity
                onPress={() => handleOpenEdit(item)}
                style={{ padding: 8, backgroundColor: '#FEF3C7', borderRadius: 20 }}
              >
                <Icon name="pencil" size={18} color="#D97706" />
              </TouchableOpacity>
              <TouchableOpacity
                disabled={!!actionLoading[item._id]}
                onPress={() => handleDelete(item._id)}
                style={{ padding: 8, backgroundColor: '#FEE2E2', borderRadius: 20 }}
              >
                <Icon name="delete" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <CommonHeader title="Holiday Working Request" showBack={true} />

      {/* Top Action & Filter Bar */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilterModal(true)}
        >
          <Icon name="filter-variant" size={20} color={COLORS.primary} />
          <Text style={styles.filterButtonText}>Filter</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            style={styles.refreshButtonSmall}
            onPress={() => fetchRequests(true)}
          >
            <Icon name="refresh" size={18} color={COLORS.white} />
            <Text style={styles.refreshButtonSmallText}>Refresh</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.refreshButtonSmall, { backgroundColor: '#4F46E5' }]}
            onPress={handleOpenCreate}
          >
            <Icon name="plus" size={18} color={COLORS.white} />
            <Text style={styles.refreshButtonSmallText}>New Request</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Search Bar */}
      <View style={{ backgroundColor: COLORS.white, paddingHorizontal: 16, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.lightGray, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10 }}>
          <Icon name="magnify" size={20} color={COLORS.gray} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search ID, project, creator, employee..."
            placeholderTextColor={COLORS.gray}
            style={{ flex: 1, height: 38, marginLeft: 8, fontSize: 13, color: COLORS.darkBlue }}
          />
          {searchQuery !== '' && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Icon name="close" size={18} color={COLORS.gray} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Results count */}
      <View style={styles.resultsCount}>
        <Text style={styles.resultsText}>
          Showing {filteredRequests.length} of {requests.length} requests
        </Text>
      </View>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { height: hp(78) }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="filter-variant" size={24} color={COLORS.primary} />
                <Text style={styles.modalTitle}>Filter Requests</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView>
              {/* Status Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Status</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={statusFilter}
                    onValueChange={(value) => setStatusFilter(value)}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {STATUS_FILTERS.map(opt => (
                      <Picker.Item key={opt} label={opt} value={opt} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Division Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Division</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={listDivisionFilter}
                    onValueChange={(value) => {
                      setListDivisionFilter(value);
                      setListProjectFilter('All');
                    }}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Divisions" value="All" />
                    {uniqueListDivisions.map((div: unknown) => (
                      <Picker.Item key={div as string} label={div as string} value={div as string} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Project Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Project</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={listProjectFilter}
                    onValueChange={(value) => setListProjectFilter(value)}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Projects" value="All" />
                    {uniqueListProjects.map((proj: unknown) => (
                      <Picker.Item key={proj as string} label={proj as string} value={proj as string} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Location Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Location</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={locationFilter}
                    onValueChange={(value) => setLocationFilter(value)}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Locations" value="All" />
                    {uniqueListLocations.map((loc: unknown) => (
                      <Picker.Item key={loc as string} label={loc as string} value={loc as string} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Month Filter */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Month</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={monthFilter}
                    onValueChange={(value) => setMonthFilter(value)}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {MONTHS_LIST.map(m => (
                      <Picker.Item key={m.value} label={m.label} value={m.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Year Filter */}
              <View style={{ marginBottom: 20 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: COLORS.darkBlue, marginBottom: 8 }}>Year</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.lightGray, overflow: 'hidden' }}>
                  <Picker
                    selectedValue={yearFilter}
                    onValueChange={(value) => setYearFilter(value)}
                    style={{ height: 50, color: COLORS.darkBlue }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Years" value="All" />
                    {uniqueListYears.map((yr: unknown) => (
                      <Picker.Item key={yr as string} label={yr as string} value={yr as string} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 14, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, marginRight: 10, alignItems: 'center', backgroundColor: COLORS.white }}
                  onPress={() => {
                    setStatusFilter('All');
                    setListDivisionFilter('All');
                    setListProjectFilter('All');
                    setLocationFilter('All');
                    setMonthFilter('All');
                    setYearFilter('All');
                    setSearchQuery('');
                  }}
                >
                  <Text style={{ color: COLORS.darkBlue, fontSize: 16, fontWeight: '600' }}>Clear Filters</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 14, backgroundColor: COLORS.primary, borderRadius: 8, marginLeft: 10, alignItems: 'center' }}
                  onPress={() => setShowFilterModal(false)}
                >
                  <Text style={{ color: COLORS.white, fontSize: 16, fontWeight: '600' }}>Apply</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>



      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: SPACING.xl }} />
        ) : (
          <FlatList
            data={filteredRequests}
            keyExtractor={item => item._id}
            renderItem={renderItem}
            contentContainerStyle={[styles.list, filteredRequests.length === 0 && styles.listEmpty]}
            refreshing={refreshing}
            onRefresh={() => fetchRequests(true)}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon name="calendar-remove" size={ICON_SIZE.xxl} color={COLORS.border} />
                <Text style={styles.emptyText}>No requests found</Text>
                <Text style={styles.emptySubText}>
                  {statusFilter !== 'All' ? `No "${statusFilter}" requests` : 'Tap + to submit a new request'}
                </Text>
              </View>
            }
          />
        )}
      </View>

      <TouchableOpacity
        style={styles.fab}
        onPress={handleOpenCreate}
      >
        <Icon name="plus" size={24} color={COLORS.white} />
      </TouchableOpacity>

      {/* View Request Details Modal */}
      <Modal
        visible={viewingRequest !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setViewingRequest(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)' }}>
          <View style={{ flex: 1, backgroundColor: '#F8FAFC', marginTop: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' }}>
            {viewingRequest && (() => {
              const workDateObj = viewingRequest.workingDate ? new Date(viewingRequest.workingDate) : null;
              const workDateDisplay = workDateObj && !isNaN(workDateObj.getTime())
                ? `${workDateObj.toLocaleDateString('en-GB')} (${workDateObj.toLocaleDateString('en-US', { weekday: 'long' })})`
                : '-';
              const canViewVerify =
                isHRAdmin && ['Approved', 'Attendance Pending', 'Attendance Verified'].includes(viewingRequest.status);

              return (
                <>
                  <View style={{ backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1, marginRight: 12 }}>
                      <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.white }} numberOfLines={1}>
                        {viewingRequest.requestId}
                      </Text>
                      <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>
                        Applied by: {viewingRequest.createdByName || 'N/A'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setViewingRequest(null)}
                      style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' }}
                    >
                      <Icon name="close" size={18} color={COLORS.white} />
                    </TouchableOpacity>
                  </View>

                  <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
                    {/* Request Info Card */}
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 14 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5', letterSpacing: 0.5, marginBottom: 10 }}>
                        REQUEST DETAILS
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
                        {[
                          { label: 'WORKING DATE', value: workDateDisplay },
                          { label: 'HOLIDAY TYPE', value: viewingRequest.holidayType || '-' },
                          { label: 'DIVISION', value: viewingRequest.division || '-' },
                          { label: 'PROJECT NAME', value: viewingRequest.projectName || '-' },
                          { label: 'SHIFT TIMING', value: viewingRequest.shiftTiming || '-' },
                          { label: 'STATUS', value: viewingRequest.status || '-' },
                          ...(viewingRequest.hrApprovedBy ? [{
                            label: 'HR APPROVED BY',
                            value: `${viewingRequest.hrApprovedBy}${viewingRequest.hrApprovedAt ? ` (${new Date(viewingRequest.hrApprovedAt).toLocaleDateString('en-GB')})` : ''}`
                          }] : []),
                          ...(viewingRequest.gmApprovedBy ? [{
                            label: 'GM APPROVED BY',
                            value: `${viewingRequest.gmApprovedBy}${viewingRequest.gmApprovedAt ? ` (${new Date(viewingRequest.gmApprovedAt).toLocaleDateString('en-GB')})` : ''}`
                          }] : []),
                        ].map((t, idx) => (
                          <View key={idx} style={{ width: '50%', padding: 4 }}>
                            <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10 }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.gray, marginBottom: 3 }}>{t.label}</Text>
                              <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.darkBlue }}>{t.value}</Text>
                            </View>
                          </View>
                        ))}
                      </View>
                      <View style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, marginTop: 8 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: COLORS.gray, marginBottom: 3 }}>REASON</Text>
                        <Text style={{ fontSize: 13, color: COLORS.darkBlue, lineHeight: 19 }}>{viewingRequest.reason || '-'}</Text>
                      </View>
                    </View>

                    {/* Assigned Employees Card */}
                    <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 14 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5', letterSpacing: 0.5, marginBottom: 10 }}>
                        ASSIGNED EMPLOYEES ({Array.isArray(viewingRequest.employees) ? viewingRequest.employees.length : 0})
                      </Text>
                      {Array.isArray(viewingRequest.employees) && viewingRequest.employees.length > 0 ? (
                        viewingRequest.employees.map((emp: any, idx: number) => (
                          <View key={idx} style={{ backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, marginBottom: 8 }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              <View style={{ flex: 1 }}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.darkBlue }}>{emp.employeeName || '-'}</Text>
                                <Text style={{ fontSize: 11, color: COLORS.gray, marginTop: 2 }}>
                                  {emp.employeeId || '-'} • {emp.division || '-'}
                                </Text>
                              </View>
                              <View style={{ flexDirection: 'row', gap: 6 }}>
                                {!!emp.attendanceStatus && (
                                  <View style={{ backgroundColor: emp.attendanceStatus === 'Present' ? '#DCFCE7' : emp.attendanceStatus === 'Absent' ? '#FEE2E2' : '#EEF2FF', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                                    <Text style={{ fontSize: 11, fontWeight: '600', color: emp.attendanceStatus === 'Present' ? '#15803D' : emp.attendanceStatus === 'Absent' ? '#B91C1C' : '#4F46E5' }}>
                                      {emp.attendanceStatus}
                                    </Text>
                                  </View>
                                )}
                                {!!emp.allowanceEligibility && (
                                  <View style={{ backgroundColor: emp.allowanceEligibility === 'Eligible' ? '#DCFCE7' : '#F1F5F9', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }}>
                                    <Text style={{ fontSize: 11, fontWeight: '600', color: emp.allowanceEligibility === 'Eligible' ? '#15803D' : COLORS.gray }}>
                                      {emp.allowanceEligibility}
                                    </Text>
                                  </View>
                                )}
                              </View>
                            </View>
                          </View>
                        ))
                      ) : (
                        <Text style={{ fontSize: 13, color: COLORS.gray, fontStyle: 'italic' }}>No employees listed.</Text>
                      )}
                    </View>

                    {/* Approval Timeline Card */}
                    {Array.isArray(viewingRequest.timeline) && viewingRequest.timeline.length > 0 && (
                      <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 14, marginBottom: 14 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#4F46E5', letterSpacing: 0.5, marginBottom: 10 }}>
                          APPROVAL TIMELINE
                        </Text>
                        {viewingRequest.timeline.map((step: any, idx: number) => (
                          <View key={idx} style={{ borderLeftWidth: 2, borderLeftColor: '#4F46E5', paddingLeft: 10, marginBottom: 10 }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: COLORS.darkBlue }}>{step.status}</Text>
                            <Text style={{ fontSize: 11, color: COLORS.gray, marginTop: 2 }}>
                              By: {step.updatedBy || 'System'}{step.timestamp ? ` • ${new Date(step.timestamp).toLocaleDateString('en-GB')}` : ''}
                            </Text>
                            {!!step.remarks && (
                              <Text style={{ fontSize: 12, color: '#334155', marginTop: 2 }}>{step.remarks}</Text>
                            )}
                          </View>
                        ))}
                      </View>
                    )}

                    {/* Verify Attendance Button inside View Modal */}
                    {canViewVerify && (
                      <TouchableOpacity
                        onPress={() => handleOpenVerifyAttendance(viewingRequest)}
                        style={{ backgroundColor: COLORS.purple, paddingVertical: 12, borderRadius: 8, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' }}
                      >
                        <Icon name="calendar-check" size={18} color={COLORS.white} />
                        <Text style={{ color: COLORS.white, fontWeight: '700', marginLeft: 8 }}>Verify & Finalize Attendance</Text>
                      </TouchableOpacity>
                    )}
                  </ScrollView>
                </>
              );
            })()}
          </View>
        </View>
      </Modal>

      {/* Approval / Rejection Remarks Modal */}
      <Modal
        visible={remarksModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setRemarksModal({ visible: false, id: null, nextStatus: '', title: '', remarks: '' })}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { padding: 20 }]}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.primary, marginBottom: 8 }}>
              {remarksModal.title}
            </Text>
            <Text style={{ fontSize: 13, color: COLORS.gray, marginBottom: 10 }}>
              {remarksModal.nextStatus === 'Rejected'
                ? 'Please provide a reason for rejecting this request:'
                : 'Add optional approval remarks:'}
            </Text>
            <TextInput
              value={remarksModal.remarks}
              onChangeText={(text) => setRemarksModal(prev => ({ ...prev, remarks: text }))}
              placeholder="Enter remarks..."
              placeholderTextColor={COLORS.gray}
              multiline
              numberOfLines={3}
              style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, minHeight: 80, textAlignVertical: 'top', color: COLORS.darkBlue, backgroundColor: COLORS.lightGray, marginBottom: 16 }}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setRemarksModal({ visible: false, id: null, nextStatus: '', title: '', remarks: '' })}
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
              >
                <Text style={{ color: COLORS.darkBlue, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={submitStatusWithRemarks}
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: remarksModal.nextStatus === 'Rejected' ? COLORS.danger : COLORS.success }}
              >
                <Text style={{ color: COLORS.white, fontWeight: '700' }}>
                  {remarksModal.nextStatus === 'Rejected' ? 'Reject' : 'Approve'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Verify & Finalize Attendance Modal (HR/Admin) */}
      <Modal
        visible={verifyModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVerifyModal({ visible: false, request: null, loading: false, submitting: false, employees: [], remarks: '' })}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.6)' }}>
          <View style={{ flex: 1, backgroundColor: '#F8FAFC', marginTop: 40, borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden' }}>
            <View style={{ backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.white }}>Verify Attendance</Text>
                <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>
                  {verifyModal.request?.requestId} • {verifyModal.request?.shiftTiming}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setVerifyModal({ visible: false, request: null, loading: false, submitting: false, employees: [], remarks: '' })}
                style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' }}
              >
                <Icon name="close" size={18} color={COLORS.white} />
              </TouchableOpacity>
            </View>

            {verifyModal.loading ? (
              <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator size="large" color={COLORS.primary} />
                <Text style={{ marginTop: 10, color: COLORS.gray }}>Checking attendance punches...</Text>
              </View>
            ) : (
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, paddingBottom: 28 }}>
                {verifyModal.employees.map((emp: any, idx: number) => {
                  const isPresent = emp.attendanceStatus === 'Present';
                  const isEligible = emp.allowanceEligibility === 'Eligible';
                  return (
                    <View key={emp.employeeId || idx} style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, padding: 12, marginBottom: 10 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: COLORS.darkBlue }}>{emp.employeeName}</Text>
                          <Text style={{ fontSize: 11, color: COLORS.gray }}>
                            {emp.employeeId} • Worked: {Number(emp.workedHours || 0).toFixed(2)} hrs
                          </Text>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                        <TouchableOpacity
                          onPress={() => updateVerifyEmployee(emp.employeeId, {
                            attendanceStatus: isPresent ? 'Absent' : 'Present',
                          })}
                          style={{ backgroundColor: isPresent ? '#DCFCE7' : '#FEE2E2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isPresent ? '#15803D' : '#B91C1C' }}>
                            Attendance: {emp.attendanceStatus || 'Pending'}
                          </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          onPress={() => updateVerifyEmployee(emp.employeeId, {
                            allowanceEligibility: isEligible ? 'Not Eligible' : 'Eligible',
                            holidayDaysValue: isEligible ? 0 : (emp.holidayDaysValue || 1),
                          })}
                          style={{ backgroundColor: isEligible ? '#EEF2FF' : '#F1F5F9', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: isEligible ? '#4F46E5' : COLORS.gray }}>
                            {emp.allowanceEligibility || 'Not Eligible'}
                          </Text>
                        </TouchableOpacity>

                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.lightGray, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 8 }}>
                          <Text style={{ fontSize: 11, color: COLORS.gray, marginRight: 4 }}>Days:</Text>
                          <TextInput
                            value={String(emp.holidayDaysValue ?? 0)}
                            keyboardType="numeric"
                            onChangeText={(txt) => updateVerifyEmployee(emp.employeeId, { holidayDaysValue: Number(txt) || 0 })}
                            style={{ width: 42, height: 32, fontSize: 13, fontWeight: '700', color: COLORS.darkBlue, textAlign: 'center', padding: 0 }}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}

                <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.darkBlue, marginTop: 6, marginBottom: 6 }}>
                  Verification Remarks
                </Text>
                <TextInput
                  value={verifyModal.remarks}
                  onChangeText={(txt) => setVerifyModal(prev => ({ ...prev, remarks: txt }))}
                  placeholder="Optional verification remarks..."
                  placeholderTextColor={COLORS.gray}
                  multiline
                  style={{ backgroundColor: COLORS.white, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, padding: 10, minHeight: 70, textAlignVertical: 'top', color: COLORS.darkBlue, marginBottom: 16 }}
                />

                <TouchableOpacity
                  onPress={handleFinalizeAttendance}
                  disabled={verifyModal.submitting}
                  style={{ backgroundColor: COLORS.success, paddingVertical: 14, borderRadius: 10, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}
                >
                  {verifyModal.submitting ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <>
                      <Icon name="check-circle" size={18} color={COLORS.white} />
                      <Text style={{ color: COLORS.white, fontSize: 15, fontWeight: '700', marginLeft: 8 }}>
                        Finalize & Process Allowance
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={isFormOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{editingRequestId ? 'Edit Request' : 'New Request'}</Text>
              <TouchableOpacity onPress={() => { setIsFormOpen(false); resetForm(); }}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <Text style={styles.label}>Working Date*</Text>
              <TouchableOpacity
                style={[styles.input, { justifyContent: 'center' }]}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={{ color: workingDate ? COLORS.darkBlue : COLORS.gray }}>
                  {workingDate || "Select Date"}
                </Text>
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  value={workingDate ? new Date(workingDate) : new Date()}
                  mode="date"
                  display="default"
                  onChange={(event: any, selectedDate?: Date) => {
                    setShowDatePicker(Platform.OS === 'ios');
                    if (selectedDate) {
                      // Adjust for local timezone to avoid off-by-one day errors
                      const offset = selectedDate.getTimezoneOffset() * 60000;
                      const localDate = new Date(selectedDate.getTime() - offset);
                      const formatted = localDate.toISOString().split('T')[0];
                      setWorkingDate(formatted);
                    }
                  }}
                />
              )}

              <Text style={styles.label}>Holiday Type*</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={holidayType}
                  onValueChange={setHolidayType}
                >
                  <Picker.Item label="Saturday" value="Saturday" />
                  <Picker.Item label="Sunday" value="Sunday" />
                  <Picker.Item label="Public Holiday" value="Public Holiday" />
                </Picker>
              </View>

              <Text style={styles.label}>Division*</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={division}
                  onValueChange={(val) => {
                    setDivision(val);
                    setProjectName('');
                    setSelectedEmployees([]);
                  }}
                >
                  <Picker.Item label="Select Division" value="" />
                  {uniqueDivisions.map((div: any) => (
                    <Picker.Item key={div} label={div} value={div} />
                  ))}
                </Picker>
              </View>

              <Text style={styles.label}>Project Name*</Text>
              <View style={[styles.pickerContainer, !division && { opacity: 0.5 }]}>
                <Picker
                  selectedValue={projectName}
                  onValueChange={setProjectName}
                  enabled={!!division}
                >
                  <Picker.Item label={division ? "Select Project" : "Select Division First"} value="" />
                  {uniqueFilteredProjects.map((proj: any) => (
                    <Picker.Item key={proj} label={proj} value={proj} />
                  ))}
                </Picker>
              </View>

              <Text style={styles.label}>Shift Timing*</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={shiftTiming}
                  onValueChange={setShiftTiming}
                >
                  <Picker.Item label="Select Shift Timing" value="" />
                  <Picker.Item label="First Shift: 7:00 AM - 3:30 PM" value="First Shift: 7:00 AM - 3:30 PM" />
                  <Picker.Item label="Second Shift: 3:00 PM - 11:30 PM" value="Second Shift: 3:00 PM - 11:30 PM" />
                  <Picker.Item label="General Shift: 9:30 AM - 7:00 PM" value="General Shift: 9:30 AM - 7:00 PM" />
                  <Picker.Item label="Half Day" value="Half Day" />
                </Picker>
              </View>
              {!!shiftTiming && (
                <Text style={styles.shiftHintText}>
                  * Minimum required time: {
                    shiftTiming.includes("Half Day") ? "4h 00m" :
                      shiftTiming.includes("General") ? "8h 00m" : "7h 15m"
                  }
                </Text>
              )}

              <Text style={styles.label}>Reason for Working*</Text>
              <TextInput
                style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Explain why holiday working is required..."
                value={reason}
                onChangeText={setReason}
                multiline
              />

              <Text style={styles.label}>Select Employees*</Text>
              {/* Dropdown trigger */}
              <TouchableOpacity
                style={[
                  styles.dropdownTrigger,
                  !division && { opacity: 0.5 }
                ]}
                onPress={() => {
                  if (!division) {
                    Alert.alert('Required', 'Please select a Division first.');
                    return;
                  }
                  setEmployeeSearch('');
                  setShowEmployeeDropdown(true);
                }}
                activeOpacity={0.8}
              >
                <View style={styles.dropdownTriggerContent}>
                  <Icon name="account-group" size={18} color={selectedEmployees.length > 0 ? COLORS.primary : COLORS.gray} />
                  <Text
                    style={[
                      styles.dropdownTriggerText,
                      selectedEmployees.length > 0 && { color: COLORS.primary }
                    ]}
                    numberOfLines={1}
                  >
                    {selectedEmployees.length === 0
                      ? division ? `Select employees from ${division}` : 'Select Division first'
                      : selectedEmployees.map((e: any) => e.employeeName || e.name).join(', ')}
                  </Text>
                </View>
                <Icon name="chevron-down" size={20} color={COLORS.gray} />
              </TouchableOpacity>
              {selectedEmployees.length > 0 && (
                <Text style={styles.selectedCountText}>
                  ✓ {selectedEmployees.length} employee(s) selected
                </Text>
              )}

              {/* Multi-select employee modal */}
              <Modal visible={showEmployeeDropdown} animationType="slide" transparent={true}>
                <View style={styles.empModalOverlay}>
                  <View style={styles.empModalContent}>
                    {/* Header */}
                    <View style={styles.empModalHeader}>
                      <Text style={styles.empModalTitle}>Select Employees</Text>
                      <TouchableOpacity onPress={() => setShowEmployeeDropdown(false)}>
                        <Icon name="close" size={22} color={COLORS.gray} />
                      </TouchableOpacity>
                    </View>

                    {/* Search */}
                    <View style={styles.empSearchBox}>
                      <Icon name="magnify" size={18} color={COLORS.gray} />
                      <TextInput
                        style={styles.empSearchInput}
                        placeholder="Search employee..."
                        value={employeeSearch}
                        onChangeText={setEmployeeSearch}
                        autoCapitalize="none"
                      />
                      {employeeSearch.length > 0 && (
                        <TouchableOpacity onPress={() => setEmployeeSearch('')}>
                          <Icon name="close-circle" size={16} color={COLORS.gray} />
                        </TouchableOpacity>
                      )}
                    </View>

                    {/* Select All / Deselect All */}
                    <View style={styles.empSelectAllRow}>
                      <TouchableOpacity
                        onPress={() => {
                          const all = displayedEmployees.map((emp: any) => ({
                            employeeId: emp.employeeId,
                            employeeName: emp.name,
                            department: emp.department,
                            location: emp.location,
                            division: emp.division
                          }));
                          setSelectedEmployees(all);
                        }}
                      >
                        <Text style={styles.empSelectAllText}>Select All</Text>
                      </TouchableOpacity>
                      <Text style={styles.empSelectAllDivider}>|</Text>
                      <TouchableOpacity onPress={() => setSelectedEmployees([])}>
                        <Text style={styles.empSelectAllText}>Clear All</Text>
                      </TouchableOpacity>
                      <Text style={styles.empCountBadge}>
                        {selectedEmployees.length} selected
                      </Text>
                    </View>

                    {/* Employee list */}
                    <FlatList
                      data={displayedEmployees.filter((emp: any) =>
                        !employeeSearch ||
                        emp.name?.toLowerCase().includes(employeeSearch.toLowerCase()) ||
                        emp.employeeId?.toLowerCase().includes(employeeSearch.toLowerCase())
                      )}
                      keyExtractor={(item: any) => item.employeeId}
                      renderItem={({ item: emp }) => {
                        const isSelected = selectedEmployees.some((e: any) => e.employeeId === emp.employeeId);
                        return (
                          <TouchableOpacity
                            style={[
                              styles.empRow,
                              isSelected && styles.empRowSelected
                            ]}
                            onPress={() => {
                              if (isSelected) {
                                setSelectedEmployees(selectedEmployees.filter((e: any) => e.employeeId !== emp.employeeId));
                              } else {
                                setSelectedEmployees([...selectedEmployees, {
                                  employeeId: emp.employeeId,
                                  employeeName: emp.name,
                                  department: emp.department,
                                  location: emp.location,
                                  division: emp.division
                                }]);
                              }
                            }}
                            activeOpacity={0.7}
                          >
                            <View style={styles.checkboxWrapper}>
                              <Icon
                                name={isSelected ? 'checkbox-marked' : 'checkbox-blank-outline'}
                                size={22}
                                color={isSelected ? COLORS.primary : COLORS.gray}
                              />
                            </View>
                            <View style={styles.employeeInfo}>
                              <Text style={[styles.employeeNameText, isSelected && { color: COLORS.primary }]} numberOfLines={1}>
                                {emp.name}
                              </Text>
                              <Text style={styles.employeeIdText}>
                                {emp.employeeId}{emp.department ? ` · ${emp.department}` : ''}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        );
                      }}
                      ListEmptyComponent={
                        <Text style={styles.emptyEmployeeText}>
                          {loadingFormOptions ? 'Loading...' : 'No employees found'}
                        </Text>
                      }
                      contentContainerStyle={{ paddingBottom: 8 }}
                    />

                    {/* Done button */}
                    <TouchableOpacity
                      style={styles.empDoneBtn}
                      onPress={() => setShowEmployeeDropdown(false)}
                    >
                      <Text style={styles.empDoneBtnText}>
                        Done  ({selectedEmployees.length} selected)
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Modal>

              {/* Approval Workflow */}
              <View style={styles.workflowContainer}>
                <View style={styles.workflowTitleRow}>
                  <Icon name="send" size={14} color={COLORS.primary} />
                  <Text style={styles.workflowTitle}> APPROVAL WORKFLOW</Text>
                </View>
                <View style={styles.workflowSteps}>
                  {[
                    { step: 1, label: 'Submit', active: true },
                    { step: 2, label: 'HR Approval', active: false },
                    { step: 3, label: 'GM Approval', active: false },
                    { step: 4, label: 'Attendance', active: false },
                    { step: 5, label: 'Processed', active: false },
                  ].map((item, index, arr) => (
                    <View key={item.step} style={styles.workflowStepWrapper}>
                      <View style={[
                        styles.workflowCircle,
                        item.active && styles.workflowCircleActive
                      ]}>
                        <Text style={[
                          styles.workflowCircleText,
                          item.active && styles.workflowCircleTextActive
                        ]}>{item.step}</Text>
                      </View>
                      <Text style={[
                        styles.workflowStepLabel,
                        item.active && styles.workflowStepLabelActive
                      ]}>{item.label}</Text>
                      {index < arr.length - 1 && <View style={styles.workflowLine} />}
                    </View>
                  ))}
                </View>
                <Text style={styles.workflowNote}>
                  Once submitted, this request will follow the above sequence before days are credited to the allowance.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.submitBtnText}>{editingRequestId ? 'Update Request' : 'Submit Request'}</Text>
                )}
              </TouchableOpacity>
              <View style={{ height: 20 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Requests • Records • Tracking • "
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.lightGray,
  },
  content: {
    flex: 1,
  },
  filterBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  filterButtonText: {
    marginLeft: 6,
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
  },
  refreshButtonSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.primary,
    borderRadius: 8,
  },
  refreshButtonSmallText: {
    marginLeft: 6,
    fontSize: 14,
    color: COLORS.white,
    fontWeight: '500',
  },
  resultsCount: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#f1f5f9',
  },
  resultsText: {
    fontSize: 13,
    color: '#64748b',
  },
  filterBarContent: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    gap: SPACING.sm,
  },
  filterChip: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
    marginRight: SPACING.sm,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  filterChipText: {
    fontSize: FONT_SIZE.xs,
    color: COLORS.gray,
    fontWeight: '500',
  },
  filterChipTextActive: {
    color: COLORS.white,
    fontWeight: '700',
  },

  listEmpty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: SPACING.xxxl,
  },
  emptySubText: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.gray,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  list: { padding: SPACING.lg },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  requestId: {
    fontWeight: 'bold',
    fontSize: FONT_SIZE.lg,
    color: COLORS.primary,
    flex: 1,
    marginRight: SPACING.sm,
  },
  badge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: FONT_SIZE.xs,
    fontWeight: '600',
  },
  cardBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '50%',
    marginBottom: SPACING.sm,
  },
  infoText: {
    marginLeft: SPACING.xs,
    fontSize: FONT_SIZE.sm,
    color: COLORS.darkBlue,
    flex: 1,
  },
  reasonText: {
    fontSize: FONT_SIZE.sm,
    color: COLORS.gray,
    fontStyle: 'italic',
    marginTop: SPACING.xs,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: SPACING.md,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.md,
  },
  actionBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.sm,
    minWidth: scale(80),
    alignItems: 'center',
  },
  actionBtnText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: FONT_SIZE.sm,
  },
  emptyText: {
    textAlign: 'center',
    color: COLORS.gray,
    marginTop: SPACING.xl,
    fontSize: FONT_SIZE.md,
  },
  fab: {
    position: 'absolute',
    bottom: FOOTER_HEIGHT + SPACING.lg,
    right: SPACING.xl,
    backgroundColor: COLORS.primary,
    width: scale(56),
    height: scale(56),
    borderRadius: scale(28),
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 2 },
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    height: hp(88),
    padding: SPACING.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  modalTitle: {
    fontSize: FONT_SIZE.xl,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  modalBody: { flex: 1 },
  label: {
    fontSize: FONT_SIZE.sm,
    fontWeight: '600',
    color: COLORS.darkBlue,
    marginBottom: SPACING.xs,
    marginTop: SPACING.md,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: verticalScale(10),
    fontSize: FONT_SIZE.md,
    backgroundColor: COLORS.white,
    minHeight: verticalScale(44),
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.white,
  },
  submitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: verticalScale(14),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.xxl,
  },
  submitBtnText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: FONT_SIZE.lg,
  },
  employeeListContainer: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    padding: SPACING.md,
    maxHeight: verticalScale(200),
    backgroundColor: COLORS.lightGray,
    marginBottom: SPACING.sm,
  },
  employeeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(10),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  checkboxWrapper: {
    width: scale(28),
    alignItems: 'center',
    justifyContent: 'center',
  },
  employeeInfo: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
  employeeNameText: {
    color: COLORS.darkBlue,
    fontSize: FONT_SIZE.md,
    fontWeight: '500',
  },
  employeeIdText: {
    color: COLORS.gray,
    fontSize: FONT_SIZE.xs,
    marginTop: 2,
  },
  emptyEmployeeText: {
    textAlign: 'center',
    color: COLORS.gray,
    fontSize: FONT_SIZE.sm,
    paddingVertical: SPACING.sm,
  },
  selectedCountText: {
    color: COLORS.success,
    fontSize: FONT_SIZE.sm,
    fontWeight: 'bold',
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: verticalScale(10),
    backgroundColor: COLORS.white,
    minHeight: verticalScale(48),
  },
  dropdownTriggerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: SPACING.sm,
  },
  dropdownTriggerText: {
    marginLeft: SPACING.sm,
    color: COLORS.gray,
    fontSize: FONT_SIZE.md,
    flex: 1,
  },
  empModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  empModalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.xl,
    borderTopRightRadius: BORDER_RADIUS.xl,
    height: hp(82),
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: 0,
  },
  empModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  empModalTitle: {
    fontSize: FONT_SIZE.xl,
    fontWeight: 'bold',
    color: COLORS.primary,
  },
  empSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: verticalScale(6),
    marginBottom: SPACING.md,
    backgroundColor: COLORS.lightGray,
  },
  empSearchInput: {
    flex: 1,
    marginLeft: SPACING.sm,
    fontSize: FONT_SIZE.md,
    color: COLORS.darkBlue,
    paddingVertical: 2,
  },
  empSelectAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(8),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: SPACING.xs,
  },
  empSelectAllText: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.sm,
    fontWeight: '600',
  },
  empSelectAllDivider: {
    marginHorizontal: SPACING.md,
    color: COLORS.gray,
  },
  empCountBadge: {
    marginLeft: 'auto' as any,
    backgroundColor: COLORS.primary,
    color: COLORS.white,
    fontSize: FONT_SIZE.xs,
    fontWeight: 'bold',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.full,
    overflow: 'hidden',
  },
  empRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(11),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    borderRadius: BORDER_RADIUS.sm,
    paddingHorizontal: SPACING.xs,
  },
  empRowSelected: { backgroundColor: '#eef2ff' },
  empDoneBtn: {
    backgroundColor: COLORS.primary,
    margin: SPACING.lg,
    paddingVertical: verticalScale(14),
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  empDoneBtnText: {
    color: COLORS.white,
    fontWeight: 'bold',
    fontSize: FONT_SIZE.md,
  },
  shiftHintText: {
    color: COLORS.primary,
    fontSize: FONT_SIZE.xs,
    marginTop: -SPACING.sm,
    marginBottom: SPACING.md,
  },
  workflowContainer: {
    backgroundColor: '#f0f4ff',
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.md,
    marginTop: SPACING.lg,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: '#d0dbff',
  },
  workflowTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  workflowTitle: {
    fontSize: FONT_SIZE.xs,
    fontWeight: 'bold',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  workflowSteps: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    position: 'relative',
  },
  workflowStepWrapper: {
    alignItems: 'center',
    flex: 1,
    position: 'relative',
  },
  workflowCircle: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(15),
    borderWidth: 2,
    borderColor: COLORS.gray,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  workflowCircleActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  workflowCircleText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: 'bold',
    color: COLORS.gray,
  },
  workflowCircleTextActive: { color: COLORS.white },
  workflowStepLabel: {
    fontSize: moderateScale(9),
    color: COLORS.gray,
    textAlign: 'center',
  },
  workflowStepLabelActive: {
    color: COLORS.primary,
    fontWeight: 'bold',
  },
  workflowLine: {
    position: 'absolute',
    top: scale(14),
    left: '50%',
    right: '-50%',
    height: 2,
    backgroundColor: COLORS.border,
    zIndex: -1,
  },
  workflowNote: {
    fontSize: moderateScale(10),
    color: COLORS.gray,
    textAlign: 'center',
    fontStyle: 'italic',
    marginTop: SPACING.md,
  },
});

export default HolidayWorkingRequestScreen;
