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
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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

  const handleAction = async (id: string, nextStatus: string) => {
    Alert.alert(
      "Confirm",
      `Are you sure you want to ${nextStatus === 'Rejected' ? 'reject' : 'approve'} this request?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Confirm",
          onPress: async () => {
            try {
              setActionLoading(prev => ({ ...prev, [id]: true }));
              const res = await api.put(`/holiday-working-requests/${id}/status`, {
                status: nextStatus,
                remarks: "Updated from mobile"
              });
              if (res.data.success) {
                fetchRequests();
              }
            } catch (e: any) {
              Alert.alert("Error", e.response?.data?.message || "Failed to update status");
            } finally {
              setActionLoading(prev => ({ ...prev, [id]: false }));
            }
          }
        }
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

      const res = await api.post('/holiday-working-requests', payload);
      if (res.data.success) {
        Alert.alert("Success", "Request submitted successfully");
        setIsFormOpen(false);
        // Reset form
        setWorkingDate('');
        setProjectName('');
        setReason('');
        setShiftTiming('');
        setDivision('');
        setSelectedEmployees([]);
        fetchRequests();
      }
    } catch (e: any) {
      Alert.alert("Error", e.response?.data?.message || "Failed to submit request");
    } finally {
      setSubmitting(false);
    }
  };

  const userRole = (user?.role || '').toLowerCase();
  const isManager = ['admin', 'hr', 'manager', 'projectmanager', 'project_manager'].includes(userRole);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Approved": return COLORS.success;
      case "Rejected": return COLORS.danger;
      case "Pending HR Approval": return COLORS.warning;
      case "Pending General Manager Approval": return COLORS.info;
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

  const STATUS_FILTERS = ['All', 'Pending HR Approval', 'Pending General Manager Approval', 'Approved', 'Rejected', 'Completed'];

  const uniqueListDivisions = Array.from(new Set(requests.map(r => r.division).filter(Boolean))).sort();
  const uniqueListProjects = Array.from(
    new Set(
      requests
        .filter(r => listDivisionFilter === 'All' || r.division === listDivisionFilter)
        .map(r => r.projectName)
        .filter(Boolean)
    )
  ).sort();

  const filteredRequests = requests.filter((r: any) => {
    if (statusFilter !== 'All' && r.status !== statusFilter) return false;
    if (listDivisionFilter !== 'All' && r.division !== listDivisionFilter) return false;
    if (listProjectFilter !== 'All' && r.projectName !== listProjectFilter) return false;
    return true;
  });

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.requestId} numberOfLines={1}>{item.requestId}</Text>
        <View style={[styles.badge, { backgroundColor: getStatusColor(item.status) }]}>
          <Text style={styles.badgeText} numberOfLines={1}>{item.status}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <View style={styles.row}>
          <Icon name="calendar" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText}>{new Date(item.workingDate).toLocaleDateString()}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="briefcase" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText} numberOfLines={1}>{item.projectName || 'N/A'}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="tag" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText}>{item.holidayType}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="clock-outline" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText} numberOfLines={1}>{item.shiftTiming || 'N/A'}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="domain" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText} numberOfLines={1}>{item.division || 'N/A'}</Text>
        </View>
        <View style={styles.row}>
          <Icon name="account-multiple" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText}>
            {Array.isArray(item.employees) ? `${item.employees.length} employee(s)` : '0 employee(s)'}
          </Text>
        </View>
        <View style={[styles.row, { width: '100%' }]}>
          <Icon name="account" size={ICON_SIZE.sm} color={COLORS.gray} />
          <Text style={styles.infoText} numberOfLines={1}>By: {item.createdByName || 'N/A'}</Text>
        </View>
      </View>

      <Text style={styles.reasonText} numberOfLines={2}>Reason: {item.reason}</Text>

      {isManager && item.status && item.status.includes('Pending') && (
        <View style={styles.actionRow}>
          {actionLoading[item._id] ? (
            <ActivityIndicator color={COLORS.primary} />
          ) : (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: COLORS.success }]}
                onPress={() => handleAction(item._id, item.status === "Pending HR Approval" ? "Pending General Manager Approval" : "Approved")}
              >
                <Text style={styles.actionBtnText}>Approve</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: COLORS.danger, marginLeft: SPACING.sm }]}
                onPress={() => handleAction(item._id, 'Rejected')}
              >
                <Text style={styles.actionBtnText}>Reject</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <CommonHeader title="Holiday Working Request" showBack={true} />

      {/* Filter Bar */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilterModal(true)}
        >
          <Icon name="filter-list" size={20} color={COLORS.primary} />
          <Text style={styles.filterButtonText}>Filter</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.refreshButtonSmall}
          onPress={() => fetchRequests(true)}
        >
          <Icon name="refresh" size={20} color={COLORS.white} />
          <Text style={styles.refreshButtonSmallText}>Refresh</Text>
        </TouchableOpacity>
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
          <View style={[styles.modalContent, { height: hp(70) }]}>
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
              <View style={{ marginBottom: 20 }}>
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
              <View style={{ marginBottom: 20 }}>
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
              <View style={{ marginBottom: 20 }}>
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

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 14, borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, marginRight: 10, alignItems: 'center', backgroundColor: COLORS.white }}
                  onPress={() => {
                    setStatusFilter('All');
                    setListDivisionFilter('All');
                    setListProjectFilter('All');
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
        onPress={() => setIsFormOpen(true)}
      >
        <Icon name="plus" size={24} color={COLORS.white} />
      </TouchableOpacity>

      <Modal visible={isFormOpen} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>New Request</Text>
              <TouchableOpacity onPress={() => setIsFormOpen(false)}>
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
                  <Text style={styles.submitBtnText}>Submit Request</Text>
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
