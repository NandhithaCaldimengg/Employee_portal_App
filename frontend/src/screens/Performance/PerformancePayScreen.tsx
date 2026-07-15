import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  Modal,
  Alert,
  TextInput,
  Dimensions,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { performancePayAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import { Picker } from '@react-native-picker/picker';

const { width } = Dimensions.get('window');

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
  red: '#EF4444',
  background: '#F5F7FA',
  cardBg: '#FFFFFF',
  border: '#E8ECF0',
  textPrimary: '#2C3E50',
  textSecondary: '#7F8C8D',
};

const getCurrentFinancialYearShort = () => {
  return "2025-26";
};

const PerformancePayScreen = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  // Filters
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [financialYearFilter, setFinancialYearFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Letter Modal
  const [showLetterModal, setShowLetterModal] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<any>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await performancePayAPI.getAll();
      setRecords(res.data?.data || []);
    } catch (error) {
      console.error("Error fetching performance pay", error);
      Alert.alert("Error", "Failed to load performance pay records.");
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const q = searchTerm.toLowerCase();
      if (q && !(
        (r.employeeName || '').toLowerCase().includes(q) ||
        (r.employeeId || '').toLowerCase().includes(q)
      )) {
        return false;
      }
      
      if (financialYearFilter !== 'All' && r.financialYear !== financialYearFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;

      return true;
    });
  }, [records, searchTerm, financialYearFilter, statusFilter]);

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, financialYearFilter, statusFilter, records]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredRecords.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.ceil(filteredRecords.length / itemsPerPage);

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'approved': return COLORS.success;
      case 'rejected': return COLORS.error;
      case 'processed': return COLORS.info;
      default: return COLORS.warning;
    }
  };

  const openLetter = (record: any) => {
    setSelectedRecord(record);
    setShowLetterModal(true);
  };

  const isFilterApplied = financialYearFilter !== 'All' || statusFilter !== 'All';

  const financialYears = ['All', '2023-24', '2024-25', '2025-26', '2026-27'];
  const statusOptions = ['All', 'Pending', 'Approved', 'Rejected', 'Processed'];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <CommonHeader title="Performance Pay" />
      
      <ScrollView style={styles.content} contentContainerStyle={{ padding: 16 }}>
        {/* Search and Filter Bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 4 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, marginRight: 12 }}>
            <Icon name="search" size={20} color={COLORS.gray} />
            <TextInput
              style={{ flex: 1, height: 40, marginLeft: 8, color: COLORS.textPrimary }}
              placeholder="Search by ID or Name..."
              placeholderTextColor={COLORS.gray}
              value={searchTerm}
              onChangeText={setSearchTerm}
            />
            {searchTerm !== '' && (
              <TouchableOpacity onPress={() => setSearchTerm('')}>
                <Icon name="close" size={20} color={COLORS.gray} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 12, height: 40, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
            onPress={() => setShowFilterModal(true)}
          >
            <Icon name="filter-list" size={20} color={COLORS.primary} />
            <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '500', color: COLORS.textPrimary }}>Filter</Text>
          </TouchableOpacity>
        </View>

        {(searchTerm !== '' || isFilterApplied) && (
          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginBottom: 12, paddingHorizontal: 4 }}>
            <TouchableOpacity 
              onPress={() => {
                setSearchTerm('');
                setFinancialYearFilter('All');
                setStatusFilter('All');
              }}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
              <Icon name="clear-all" size={18} color={COLORS.red} />
              <Text style={{ color: COLORS.red, fontSize: 13, marginLeft: 4 }}>Clear Filters</Text>
            </TouchableOpacity>
          </View>
        )}
        {/* Results Info */}
        <View style={styles.resultsInfoRow}>
          <Text style={styles.resultsText}>
            Showing {filteredRecords.length === 0 ? 0 : indexOfFirstItem + 1} to {Math.min(indexOfLastItem, filteredRecords.length)} of {filteredRecords.length} records
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
          </View>
        ) : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.tableContainer}>
              {/* Table Header */}
              <View style={styles.tableHeader}>
                <Text style={[styles.headerText, { width: 100 }]}>Emp ID</Text>
                <Text style={[styles.headerText, { width: 150 }]}>Name</Text>
                <Text style={[styles.headerText, { width: 100 }]}>FY</Text>
                <Text style={[styles.headerText, { width: 120, textAlign: 'right' }]}>Amount (₹)</Text>
                <Text style={[styles.headerText, { width: 100, textAlign: 'center' }]}>Status</Text>
                <Text style={[styles.headerText, { width: 80, textAlign: 'center' }]}>Action</Text>
              </View>

              {/* Table Body */}
              {currentItems.length === 0 ? (
                <View style={styles.noDataContainer}>
                  <Text style={styles.noDataText}>No performance pay records found.</Text>
                </View>
              ) : (
                currentItems.map((r, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={[styles.rowText, { width: 100 }]} numberOfLines={1}>{r.employeeId}</Text>
                    <Text style={[styles.rowText, { width: 150, fontWeight: '500' }]} numberOfLines={2}>{r.employeeName}</Text>
                    <Text style={[styles.rowText, { width: 100 }]}>{r.financialYear}</Text>
                    <Text style={[styles.rowText, { width: 120, textAlign: 'right' }]}>
                      {r.performancePayAmount ? Number(r.performancePayAmount).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : '0'}
                    </Text>
                    <View style={{ width: 100, alignItems: 'center' }}>
                      <View style={[styles.statusBadge, { backgroundColor: getStatusColor(r.status) + '20' }]}>
                        <Text style={[styles.statusText, { color: getStatusColor(r.status) }]}>{r.status}</Text>
                      </View>
                    </View>
                    <View style={{ width: 80, alignItems: 'center' }}>
                      {(r.status === 'Approved' || r.status === 'Processed') ? (
                        <TouchableOpacity onPress={() => openLetter(r)} style={styles.actionIcon}>
                          <Icon name="visibility" size={20} color={COLORS.info} />
                        </TouchableOpacity>
                      ) : (
                        <Text style={{ color: COLORS.lightGray }}>-</Text>
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        )}

        {/* Pagination Controls */}
        {filteredRecords.length > 0 && (
          <View style={styles.paginationContainer}>
            <TouchableOpacity
              onPress={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              style={[styles.pageButton, currentPage === 1 && styles.pageButtonDisabled]}
            >
              <Icon name="chevron-left" size={20} color={currentPage === 1 ? COLORS.gray : COLORS.textPrimary} />
            </TouchableOpacity>
            
            <Text style={styles.pageText}>Page {currentPage} of {totalPages}</Text>
            
            <TouchableOpacity
              onPress={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              style={[styles.pageButton, currentPage === totalPages && styles.pageButtonDisabled]}
            >
              <Icon name="chevron-right" size={20} color={currentPage === totalPages ? COLORS.gray : COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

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
                <Text style={{ fontSize: 18, fontWeight: '600', color: COLORS.textPrimary, marginLeft: 10 }}>Filter Records</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#7F8C8D', marginBottom: 8 }}>Financial Year</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: '#F8FAFC' }}>
                  <Picker
                    selectedValue={financialYearFilter}
                    onValueChange={(value) => setFinancialYearFilter(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {financialYears.map(fy => (
                      <Picker.Item key={fy} label={fy} value={fy} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#7F8C8D', marginBottom: 8 }}>Status</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: '#F8FAFC' }}>
                  <Picker
                    selectedValue={statusFilter}
                    onValueChange={(value) => setStatusFilter(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {statusOptions.map(opt => (
                      <Picker.Item key={opt} label={opt} value={opt} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginRight: 8, alignItems: 'center' }}
                  onPress={() => {
                    setFinancialYearFilter('All');
                    setStatusFilter('All');
                  }}
                >
                  <Text style={{ color: COLORS.textPrimary, fontWeight: '600', fontSize: 14 }}>Reset Filter</Text>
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

      {/* Letter View Modal */}
      <Modal
        visible={showLetterModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowLetterModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { width: '95%', maxHeight: '90%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Performance Pay Letter</Text>
              <TouchableOpacity onPress={() => setShowLetterModal(false)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ marginTop: 10 }}>
              {selectedRecord && (
                <View style={{ padding: 10 }}>
                  <Text style={{ fontSize: 18, fontWeight: 'bold', textAlign: 'center', marginBottom: 20 }}>
                    PERFORMANCE PAY AWARD LETTER
                  </Text>
                  
                  <View style={{ marginBottom: 15 }}>
                    <Text style={{ fontWeight: 'bold', color: COLORS.textPrimary }}>To,</Text>
                    <Text style={{ fontWeight: 'bold', color: COLORS.textPrimary }}>{selectedRecord.employeeName}</Text>
                    <Text style={{ color: COLORS.textSecondary }}>Employee ID: {selectedRecord.employeeId}</Text>
                    <Text style={{ color: COLORS.textSecondary }}>Designation: {selectedRecord.designation}</Text>
                    <Text style={{ color: COLORS.textSecondary }}>Department: {selectedRecord.department}</Text>
                  </View>

                  <Text style={{ color: COLORS.textPrimary, lineHeight: 22, textAlign: 'justify', marginBottom: 15 }}>
                    Dear {selectedRecord.employeeName},
                  </Text>
                  
                  <Text style={{ color: COLORS.textPrimary, lineHeight: 22, textAlign: 'justify', marginBottom: 15 }}>
                    We are pleased to inform you that you have been awarded a one-time Performance Pay of <Text style={{ fontWeight: 'bold' }}>₹{selectedRecord.performancePayAmount ? Number(selectedRecord.performancePayAmount).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",") : '0'}</Text> based on your contribution and performance during FY <Text style={{ fontWeight: 'bold' }}>{selectedRecord.financialYear}</Text>.
                  </Text>
                  
                  <Text style={{ color: COLORS.textPrimary, lineHeight: 22, textAlign: 'justify', marginBottom: 15 }}>
                    As this information is confidential, we expect you to refrain from sharing the same with your colleagues.
                  </Text>
                  
                  <Text style={{ color: COLORS.textPrimary, lineHeight: 22, textAlign: 'justify' }}>
                    We look forward to your continued dedication and commitment to the organization.
                  </Text>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Performance Pay • Financial Rewards • "
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { flex: 1 },
  searchFilterRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  searchContainer: { flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: COLORS.border, height: 48 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 15, color: COLORS.textPrimary },
  filterButton: { width: 48, height: 48, backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center', marginLeft: 12 },
  filterButtonActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  resultsInfoRow: { marginBottom: 12 },
  resultsText: { fontSize: 14, color: COLORS.textSecondary },
  loadingContainer: { padding: 40, alignItems: 'center' },
  tableContainer: { backgroundColor: COLORS.white, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border, marginBottom: 20 },
  tableHeader: { flexDirection: 'row', backgroundColor: '#F8FAFC', paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerText: { fontSize: 13, fontWeight: '600', color: COLORS.textPrimary },
  tableRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  rowText: { fontSize: 14, color: COLORS.textPrimary },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  statusText: { fontSize: 12, fontWeight: '600' },
  actionIcon: { padding: 4 },
  noDataContainer: { padding: 40, alignItems: 'center' },
  noDataText: { fontSize: 15, color: COLORS.gray },
  paginationContainer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 30 },
  pageButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.white, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, marginHorizontal: 12 },
  pageButtonDisabled: { backgroundColor: COLORS.lightGray },
  pageText: { fontSize: 14, fontWeight: '500', color: COLORS.textPrimary },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { backgroundColor: COLORS.white, borderRadius: 12, width: '90%', maxWidth: 400, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.textPrimary },
  filterLabel: { fontSize: 14, fontWeight: '500', color: COLORS.textPrimary, marginBottom: 8 },
  pickerContainer: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, marginBottom: 16, backgroundColor: '#F8FAFC' },
  picker: { height: 50 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 10 },
  clearFilterBtn: { paddingHorizontal: 16, paddingVertical: 10, marginRight: 12 },
  clearFilterText: { color: COLORS.gray, fontWeight: '600', fontSize: 15 },
  applyFilterBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  applyFilterText: { color: COLORS.white, fontWeight: '600', fontSize: 15 },
});

export default PerformancePayScreen;
