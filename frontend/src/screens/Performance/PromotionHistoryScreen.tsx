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
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { promotionAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import { Picker } from '@react-native-picker/picker';

const COLORS = {
  primary: '#0A0F2C',
  white: '#FFFFFF',
  gray: '#666666',
  lightGray: '#E5E7EB',
  info: '#3B82F6',
  red: '#EF4444',
  background: '#F5F7FA',
  border: '#E8ECF0',
  textPrimary: '#2C3E50',
  textSecondary: '#7F8C8D',
};

const getFinancialYearFromDate = (dateValue: string | Date) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const startYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  const endTwo = String(startYear + 1).slice(2);
  return `${startYear}-${endTwo}`;
};

const formatDate = (dateValue: string | Date) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy}`;
};

const PromotionHistoryScreen = () => {
  const [records, setRecords] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  
  // Filters
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [financialYearFilter, setFinancialYearFilter] = useState('');
  const [divisionFilter, setDivisionFilter] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await promotionAPI.getPromotionHistory();
      setRecords(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (error) {
      console.error("Error fetching promotion history", error);
      Alert.alert("Error", "Failed to load promotion history records.");
    } finally {
      setLoading(false);
    }
  };

  const financialYears = useMemo(() => {
    const years = Array.from(
      new Set(records.map(r => getFinancialYearFromDate(r.effectiveDate)).filter(Boolean))
    );
    years.sort((a, b) => (a > b ? -1 : 1));
    return years;
  }, [records]);

  const divisions = useMemo(() => {
    const list = Array.from(new Set(records.map(r => String(r.division || '').trim()).filter(Boolean)));
    list.sort((a, b) => (a > b ? 1 : -1));
    return list;
  }, [records]);

  useEffect(() => {
    if (!financialYearFilter && financialYears.length > 0) {
      setFinancialYearFilter(financialYears[0]);
    }
  }, [financialYears]);

  const filteredRecords = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return records.filter((r) => {
      const fy = getFinancialYearFromDate(r.effectiveDate);
      if (financialYearFilter && fy !== financialYearFilter) return false;
      if (divisionFilter && String(r.division || '').trim() !== divisionFilter) return false;
      if (q) {
        const name = String(r.employeeName || '').toLowerCase();
        const id = String(r.employeeId || '').toLowerCase();
        if (!name.includes(q) && !id.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => {
      const ad = new Date(a.effectiveDate).getTime();
      const bd = new Date(b.effectiveDate).getTime();
      return bd - ad;
    });
  }, [records, searchTerm, financialYearFilter, divisionFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, financialYearFilter, divisionFilter, records]);

  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentItems = filteredRecords.slice(indexOfFirstItem, indexOfLastItem);
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / itemsPerPage));

  const isFilterApplied = !!financialYearFilter || !!divisionFilter;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      <CommonHeader title="Promotion History" />
      
      <ScrollView style={styles.content} contentContainerStyle={{ padding: 16 }}>
        {/* Search and Filter Bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 4 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, marginRight: 12 }}>
            <Icon name="search" size={20} color={COLORS.gray} />
            <TextInput
              style={{ flex: 1, height: 40, marginLeft: 8, color: COLORS.textPrimary }}
              placeholder="Search ID or Name..."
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
                setFinancialYearFilter('');
                setDivisionFilter('');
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
              <View style={styles.tableHeader}>
                <Text style={[styles.headerText, { width: 100 }]}>Emp ID</Text>
                <Text style={[styles.headerText, { width: 150 }]}>Name</Text>
                <Text style={[styles.headerText, { width: 150 }]}>Old Designation</Text>
                <Text style={[styles.headerText, { width: 150 }]}>New Designation</Text>
                <Text style={[styles.headerText, { width: 120 }]}>Effective Date</Text>
                <Text style={[styles.headerText, { width: 120 }]}>Division</Text>
              </View>

              {currentItems.length === 0 ? (
                <View style={styles.noDataContainer}>
                  <Text style={styles.noDataText}>No promotion history found.</Text>
                </View>
              ) : (
                currentItems.map((r, i) => (
                  <View key={i} style={styles.tableRow}>
                    <Text style={[styles.rowText, { width: 100 }]} numberOfLines={1}>{r.employeeId}</Text>
                    <Text style={[styles.rowText, { width: 150, fontWeight: '500' }]} numberOfLines={2}>{r.employeeName}</Text>
                    <Text style={[styles.rowText, { width: 150, color: COLORS.gray }]} numberOfLines={2}>{r.oldDesignation}</Text>
                    <Text style={[styles.rowText, { width: 150, color: COLORS.primary, fontWeight: '500' }]} numberOfLines={2}>{r.newDesignation}</Text>
                    <Text style={[styles.rowText, { width: 120 }]}>{formatDate(r.effectiveDate)}</Text>
                    <Text style={[styles.rowText, { width: 120 }]} numberOfLines={1}>{r.division || '-'}</Text>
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
                    <Picker.Item label="All FY" value="" />
                    {financialYears.map(fy => (
                      <Picker.Item key={fy} label={fy} value={fy} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#7F8C8D', marginBottom: 8 }}>Division</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: '#F8FAFC' }}>
                  <Picker
                    selectedValue={divisionFilter}
                    onValueChange={(value) => setDivisionFilter(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Divisions" value="" />
                    {divisions.map(div => (
                      <Picker.Item key={div} label={div} value={div} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginRight: 8, alignItems: 'center' }}
                  onPress={() => {
                    setFinancialYearFilter('');
                    setDivisionFilter('');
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

      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Promotion History • Career Growth • "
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

export default PromotionHistoryScreen;
