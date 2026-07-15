// screens/AttendanceApprovalScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  StatusBar,
  Platform,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import { attendanceApprovalAPI } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';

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

interface AttendanceRequest {
  _id: string;
  employeeName: string;
  employeeId: string;
  location?: string;
  inTime: string;
  outTime: string;
  workDurationSeconds?: number;
  status: string;
  updatedAt?: string;
  reviewedAt?: string;
  submittedAt?: string;
  createdAt?: string;
}

interface ConfirmAction {
  id: string;
  type: 'approve' | 'reject';
}

const AttendanceApprovalScreen = () => {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [requests, setRequests] = useState<AttendanceRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [locationFilter, setLocationFilter] = useState('');
  const [updatingIds, setUpdatingIds] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | 'info'>('info');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  const statusOptions = [
    { value: '', label: 'All Status' },
    { value: 'Pending', label: 'Pending' },
    { value: 'Approved', label: 'Approved' },
    { value: 'Rejected', label: 'Rejected' },
  ];

  const showMessage = (msg: string, type: 'success' | 'error' | 'info' = 'info') => {
    setMessage(msg);
    setMessageType(type);
    setTimeout(() => setMessage(''), 3000);
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await attendanceApprovalAPI.list(
        statusFilter ? { status: statusFilter } : undefined
      );
      const list = Array.isArray(res.data?.requests) ? res.data.requests : [];
      
      // Group by employee and date to get the latest request
      const grouped = (() => {
        const map = new Map();
        for (const r of list) {
          const dateKey = new Date(r.inTime).toISOString().split('T')[0];
          const key = `${r.employeeId}|${dateKey}`;
          const currentUpdated = new Date(r.updatedAt || r.reviewedAt || r.submittedAt || r.createdAt || 0).getTime();
          const existing = map.get(key);
          const existingUpdated = existing ? new Date(existing.updatedAt || existing.reviewedAt || existing.submittedAt || existing.createdAt || 0).getTime() : -1;
          if (!existing || currentUpdated >= existingUpdated) {
            map.set(key, r);
          }
        }
        return Array.from(map.values());
      })();
      
      setRequests(grouped);
    } catch (error: any) {
      setRequests([]);
      const msg = error.response?.data?.message || 'Failed to load requests';
      showMessage(msg, 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const approve = async (id: string) => {
    setUpdatingIds((prev) => [...prev, id]);
    setRequests((prev) =>
      prev.map((r) => (r._id === id ? { ...r, status: 'Approved' } : r))
    );
    try {
      await attendanceApprovalAPI.approve(id);
      showMessage('Request approved', 'success');
      await load();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Failed to approve request';
      showMessage(msg, 'error');
      await load();
    } finally {
      setUpdatingIds((prev) => prev.filter((x) => x !== id));
    }
  };

  const reject = async (id: string) => {
    setUpdatingIds((prev) => [...prev, id]);
    setRequests((prev) =>
      prev.map((r) => (r._id === id ? { ...r, status: 'Rejected' } : r))
    );
    try {
      await attendanceApprovalAPI.reject(id, '');
      showMessage('Request rejected', 'success');
      await load();
    } catch (error: any) {
      const msg = error.response?.data?.message || 'Failed to reject request';
      showMessage(msg, 'error');
      await load();
    } finally {
      setUpdatingIds((prev) => prev.filter((x) => x !== id));
    }
  };

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleString('en-IN', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true 
      });
    } catch {
      return iso;
    }
  };

  const formatHours = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.round((secs % 3600) / 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };

  const getStatusBadgeStyle = (status: string) => {
    switch (status) {
      case 'Pending':
        return { backgroundColor: COLORS.yellowLight, color: COLORS.warning };
      case 'Approved':
        return { backgroundColor: COLORS.greenLight, color: COLORS.green };
      case 'Rejected':
        return { backgroundColor: COLORS.redLight, color: COLORS.red };
      default:
        return { backgroundColor: COLORS.filterBg, color: COLORS.gray };
    }
  };

  const uniqueLocations = [...new Set(requests.map((r) => r.location).filter(Boolean))] as string[];
  
  useEffect(() => {
    setCurrentPage(1);
  }, [locationFilter, statusFilter, requests]);

  const filteredRequests = requests.filter((r) => {
    if (!locationFilter) return true;
    return r.location === locationFilter;
  });

  const isFilterApplied = statusFilter !== '' || locationFilter !== '';

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredRequests.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage);

  const paginate = (pageNumber: number) => setCurrentPage(pageNumber);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background }}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      <CommonHeader 
        title="Attendance Approval" 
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
        {/* Message Banner */}
        {message !== '' && (
          <View style={{ 
            marginBottom: 16, 
            padding: 12, 
            borderRadius: 8,
            backgroundColor: messageType === 'success' ? COLORS.greenLight : 
                           messageType === 'error' ? COLORS.redLight : COLORS.blueLight,
            borderWidth: 1,
            borderColor: messageType === 'success' ? COLORS.green :
                        messageType === 'error' ? COLORS.red : COLORS.blue,
          }}>
            <Text style={{ 
              color: messageType === 'success' ? COLORS.green :
                     messageType === 'error' ? COLORS.red : COLORS.blue,
              fontWeight: '500'
            }}>
              {message}
            </Text>
          </View>
        )}

        {/* Filter Bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginBottom: 16 }}>
          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', padding: 8, backgroundColor: COLORS.filterBg, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
            onPress={() => setShowFilterModal(true)}
          >
            <Icon name="filter-list" size={20} color={COLORS.secondary} />
            <Text style={{ marginLeft: 6, fontSize: 14, color: COLORS.secondary, fontWeight: '500' }}>Filter</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={load}
            disabled={loading}
            style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.filterBg, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
          >
            <Icon name="refresh" size={18} color={COLORS.primary} />
            <Text style={{ marginLeft: 6, color: COLORS.primary, fontSize: 14 }}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {/* Filter Modal */}
        <Modal
          visible={showFilterModal}
          animationType="slide"
          transparent={true}
          onRequestClose={() => setShowFilterModal(false)}
        >
          <View style={{ flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 20, paddingBottom: 30, paddingTop: 20, maxHeight: '80%' }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#f0f0f0', paddingBottom: 15 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Icon name="filter-list" size={24} color="#1f2937" />
                  <Text style={{ fontSize: 18, fontWeight: '600', color: '#1f2937', marginLeft: 10 }}>Filter Requests</Text>
                </View>
                <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                  <Icon name="close" size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>

              <ScrollView>
                {/* Location Filter */}
                <View style={{ marginBottom: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: '#4b5563', marginBottom: 8 }}>Location</Text>
                  <View style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, backgroundColor: '#f9fafb', overflow: 'hidden' }}>
                    <Picker
                      selectedValue={locationFilter}
                      onValueChange={(value) => setLocationFilter(value)}
                      style={{ height: 50, color: '#1f2937' }}
                      dropdownIconColor={COLORS.secondary}
                    >
                      <Picker.Item label="All Locations" value="" />
                      {uniqueLocations.map((loc) => (
                        <Picker.Item key={loc} label={loc} value={loc} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {/* Status Filter */}
                <View style={{ marginBottom: 20 }}>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: '#4b5563', marginBottom: 8 }}>Status</Text>
                  <View style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, backgroundColor: '#f9fafb', overflow: 'hidden' }}>
                    <Picker
                      selectedValue={statusFilter}
                      onValueChange={(value) => setStatusFilter(value)}
                      style={{ height: 50, color: '#1f2937' }}
                      dropdownIconColor={COLORS.secondary}
                    >
                      {statusOptions.map(opt => (
                        <Picker.Item key={opt.value} label={opt.label} value={opt.value} />
                      ))}
                    </Picker>
                  </View>
                </View>

                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                  <TouchableOpacity
                    style={{ flex: 1, paddingVertical: 14, borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, marginRight: 10, alignItems: 'center', backgroundColor: '#ffffff' }}
                    onPress={() => {
                      setStatusFilter('');
                      setLocationFilter('');
                    }}
                  >
                    <Text style={{ color: '#4b5563', fontSize: 16, fontWeight: '600' }}>Clear Filters</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ flex: 1, paddingVertical: 14, backgroundColor: COLORS.secondary, borderRadius: 8, marginLeft: 10, alignItems: 'center' }}
                    onPress={() => setShowFilterModal(false)}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 16, fontWeight: '600' }}>Apply</Text>
                  </TouchableOpacity>
                </View>
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* Results Count */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 14, color: COLORS.textSecondary }}>
            Showing {filteredRequests.length === 0 ? 0 : indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredRequests.length)} of {filteredRequests.length} results
          </Text>
          {loading && (
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={{ marginLeft: 8, color: COLORS.primary, fontSize: 12 }}>Loading...</Text>
            </View>
          )}
        </View>

        {/* Attendance Requests Table */}
        {loading && !refreshing ? (
          <View style={{ padding: 40, alignItems: 'center' }}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={{ marginTop: 12, color: COLORS.textSecondary }}>Loading attendance requests...</Text>
          </View>
        ) : (
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' }}>
            <ScrollView horizontal>
              <View>
                {/* Table Header */}
                <View style={{ flexDirection: 'row', backgroundColor: COLORS.primary, paddingVertical: 14, paddingHorizontal: 8 }}>
                  <Text style={{ width: 120, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Employee Name</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Employee ID</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Location</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>IN</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>OUT</Text>
                  <Text style={{ width: 80, color: COLORS.white, fontWeight: '600', fontSize: 12 }}>Hours</Text>
                  <Text style={{ width: 100, color: COLORS.white, fontWeight: '600', fontSize: 12, textAlign: 'center' }}>Status</Text>
                  <Text style={{ width: 150, color: COLORS.white, fontWeight: '600', fontSize: 12, textAlign: 'center' }}>Actions</Text>
                </View>

                {/* Table Rows */}
                {currentItems.length === 0 ? (
                  <View style={{ padding: 50, alignItems: 'center' }}>
                    <Icon name="info-outline" size={40} color={COLORS.gray} />
                    <Text style={{ marginTop: 12, color: COLORS.gray, fontSize: 16 }}>No attendance requests found</Text>
                    <Text style={{ marginTop: 4, color: COLORS.lightGray, fontSize: 13 }}>Try adjusting your filters</Text>
                  </View>
                ) : currentItems.map((r, index) => {
                  const isUpdating = updatingIds.includes(r._id);
                  const statusStyle = getStatusBadgeStyle(r.status);

                  return (
                    <View key={r._id} style={{ flexDirection: 'row', paddingVertical: 12, paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: index % 2 === 0 ? COLORS.white : COLORS.filterBg }}>
                      <Text style={{ width: 120, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary }}>{r.employeeName}</Text>
                      <Text style={{ width: 100, fontSize: 13, color: COLORS.textSecondary }}>{r.employeeId}</Text>
                      <Text style={{ width: 100, fontSize: 13, color: COLORS.textSecondary }}>{r.location || '-'}</Text>
                      <Text style={{ width: 100, fontSize: 13, color: COLORS.textSecondary }}>{formatDateTime(r.inTime)}</Text>
                      <Text style={{ width: 100, fontSize: 13, color: COLORS.textSecondary }}>{formatDateTime(r.outTime)}</Text>
                      <Text style={{ width: 80, fontSize: 13, color: COLORS.textSecondary }}>{formatHours(Number(r.workDurationSeconds || 0))}</Text>
                      
                      {/* Status Badge */}
                      <View style={{ width: 100, alignItems: 'center' }}>
                        <View style={{ 
                          backgroundColor: statusStyle.backgroundColor,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          borderRadius: 12,
                        }}>
                          <Text style={{ fontSize: 11, color: statusStyle.color, fontWeight: '500' }}>
                            {r.status}
                          </Text>
                        </View>
                      </View>

                      {/* Actions */}
                      <View style={{ width: 150, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center' }}>
                        {r.status === 'Pending' && !isUpdating ? (
                          <>
                            <TouchableOpacity
                              onPress={() => setConfirmAction({ id: r._id, type: 'approve' })}
                              style={{ padding: 6, backgroundColor: COLORS.greenLight, borderRadius: 20 }}
                            >
                              <Icon name="check" size={18} color={COLORS.green} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setConfirmAction({ id: r._id, type: 'reject' })}
                              style={{ padding: 6, backgroundColor: COLORS.redLight, borderRadius: 20 }}
                            >
                              <Icon name="close" size={18} color={COLORS.red} />
                            </TouchableOpacity>
                          </>
                        ) : (
                          <Text style={{ fontSize: 12, color: COLORS.gray }}>Completed</Text>
                        )}
                        {isUpdating && (
                          <ActivityIndicator size="small" color={COLORS.primary} />
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        {/* Pagination Controls */}
        {filteredRequests.length > 0 && (
          <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16, marginBottom: 24 }}>
            <TouchableOpacity
              onPress={() => paginate(currentPage - 1)}
              disabled={currentPage === 1}
              style={{
                width: 36, height: 36, borderRadius: 18, backgroundColor: currentPage === 1 ? COLORS.lightGray : COLORS.white,
                justifyContent: 'center', alignItems: 'center', marginHorizontal: 4,
                borderWidth: 1, borderColor: COLORS.border
              }}
            >
              <Icon name="chevron-left" size={20} color={currentPage === 1 ? COLORS.gray : COLORS.textPrimary} />
            </TouchableOpacity>
            
            {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              
              return (
                <TouchableOpacity
                  key={pageNum}
                  onPress={() => paginate(pageNum)}
                  style={{
                    width: 36, height: 36, borderRadius: 18,
                    backgroundColor: currentPage === pageNum ? COLORS.primary : COLORS.white,
                    justifyContent: 'center', alignItems: 'center', marginHorizontal: 4,
                    borderWidth: 1, borderColor: currentPage === pageNum ? COLORS.primary : COLORS.border
                  }}
                >
                  <Text style={{ color: currentPage === pageNum ? COLORS.white : COLORS.textPrimary, fontWeight: '600' }}>
                    {pageNum}
                  </Text>
                </TouchableOpacity>
              );
            })}
            
            <TouchableOpacity
              onPress={() => paginate(currentPage + 1)}
              disabled={currentPage === totalPages}
              style={{
                width: 36, height: 36, borderRadius: 18, backgroundColor: currentPage === totalPages ? COLORS.lightGray : COLORS.white,
                justifyContent: 'center', alignItems: 'center', marginHorizontal: 4,
                borderWidth: 1, borderColor: COLORS.border
              }}
            >
              <Icon name="chevron-right" size={20} color={currentPage === totalPages ? COLORS.gray : COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {/* Confirmation Modal */}
      <Modal
        visible={confirmAction !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setConfirmAction(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ backgroundColor: COLORS.white, borderRadius: 12, width: '90%', maxWidth: 400, padding: 20 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary }}>
                {confirmAction?.type === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
              </Text>
              <TouchableOpacity onPress={() => setConfirmAction(null)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 14, color: COLORS.textSecondary, marginBottom: 20 }}>
              {confirmAction?.type === 'approve' 
                ? 'Are you sure you want to approve this request?' 
                : 'Are you sure you want to reject this request?'}
            </Text>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <TouchableOpacity
                onPress={() => setConfirmAction(null)}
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
                onPress={async () => {
                  const id = confirmAction?.id;
                  const type = confirmAction?.type;
                  setConfirmAction(null);
                  if (id && type) {
                    if (type === 'approve') {
                      await approve(id);
                    } else {
                      await reject(id);
                    }
                  }
                }}
                style={{
                  backgroundColor: confirmAction?.type === 'approve' ? COLORS.green : COLORS.red,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                  borderRadius: 6,
                }}
              >
                <Text style={{ color: COLORS.white, fontWeight: '600' }}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Attendance Approval • Work & Productivity • "
      />
    </SafeAreaView>
  );
};

export default AttendanceApprovalScreen;