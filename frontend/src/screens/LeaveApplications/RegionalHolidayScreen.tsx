// screens/LeaveApplications/RegionalHolidayScreen.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import { leaveAPI } from '../../services/api';

const PickerItem = Picker.Item as any;

const COLORS = {
  primary: '#262760',
  white: '#FFFFFF',
  gray: '#666666',
  lightGray: '#E5E7EB',
  error: '#EF4444',
  success: '#10B981',
  info: '#3B82F6',
  background: '#F9FAFB',
  cardBg: '#FFFFFF',
  border: '#E8ECF0',
  textPrimary: '#1F2937',
  textSecondary: '#6B7280',
  filterBg: '#F8FAFC',
};

const RegionalHolidayScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [filter, setFilter] = useState({ employeeName: '', division: '', location: '', holiday: '' });

  const loadRegionalHolidays = async () => {
    setLoading(true);
    try {
      const res = await leaveAPI.list({});
      const items = Array.isArray(res.data) ? res.data : [];

      const mapped = items
        .filter((l: any) => String(l.leaveType || "") === "REGIONAL_HOLIDAY")
        .map((l: any) => {
          const start = l.startDate ? new Date(l.startDate) : null;
          return {
            id: l._id || Math.random().toString(),
            employeeId: l.employeeId || "",
            employeeName: l.employeeName || l.name || "",
            division: l.division || "",
            location: l.location || l.branch || "",
            regionalHolidayName: l.regionalHolidayName || "",
            status: l.status || "Pending",
            dateLabel: start && !isNaN(start.getTime()) ? start.toLocaleDateString("en-GB") : "—"
          };
        })
        .sort((a: any, b: any) => (a.employeeId || "").localeCompare(b.employeeId || ""));

      setRows(mapped);
    } catch (e) {
      console.log('Error fetching regional holidays', e);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRegionalHolidays();
  }, []);

  const employeeNames = Array.from(new Set(rows.map(r => r.employeeName).filter(Boolean))).sort();
  const divisions = Array.from(new Set(rows.map(r => r.division).filter(Boolean))).sort();
  const locations = Array.from(new Set(rows.map(r => r.location).filter(Boolean))).sort();
  const holidays = Array.from(new Set(rows.map(r => r.regionalHolidayName).filter(Boolean))).sort();

  const filteredRows = rows.filter(r => {
    return (!filter.employeeName || r.employeeName === filter.employeeName) &&
           (!filter.division || r.division === filter.division) &&
           (!filter.location || r.location === filter.location) &&
           (!filter.holiday || r.regionalHolidayName === filter.holiday);
  });

  const clearFilters = () => {
    setFilter({ employeeName: '', division: '', location: '', holiday: '' });
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Approved': return { backgroundColor: '#D1FAE5', borderColor: '#34D399' };
      case 'Pending': return { backgroundColor: '#FEF3C7', borderColor: '#FBBF24' };
      case 'Rejected': return { backgroundColor: '#FEE2E2', borderColor: '#F87171' };
      default: return { backgroundColor: '#F3F4F6', borderColor: '#D1D5DB' };
    }
  };

  const getStatusTextStyle = (status: string) => {
    switch (status) {
      case 'Approved': return { color: '#065F46' };
      case 'Pending': return { color: '#92400E' };
      case 'Rejected': return { color: '#991B1B' };
      default: return { color: '#1F2937' };
    }
  };

  const renderFilterModal = () => (
    <Modal
      visible={showFilterModal}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setShowFilterModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { maxHeight: '80%' }]}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleContainer}>
              <Icon name="filter-list" size={24} color={COLORS.textPrimary} />
              <Text style={styles.modalTitle}>Filter Holidays</Text>
            </View>
            <TouchableOpacity onPress={() => setShowFilterModal(false)}>
              <Icon name="close" size={24} color={COLORS.gray} />
            </TouchableOpacity>
          </View>

          <ScrollView>
            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Employee Name</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={filter.employeeName}
                  onValueChange={(value: string) => setFilter({...filter, employeeName: value})}
                  style={styles.picker}
                  dropdownIconColor={COLORS.primary}
                >
                  <PickerItem label="All Employees" value="" />
                  {employeeNames.map(name => (
                    <PickerItem key={name} label={name} value={name} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Division</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={filter.division}
                  onValueChange={(value: string) => setFilter({...filter, division: value})}
                  style={styles.picker}
                  dropdownIconColor={COLORS.primary}
                >
                  <PickerItem label="All Divisions" value="" />
                  {divisions.map(div => (
                    <PickerItem key={div} label={div} value={div} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Location</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={filter.location}
                  onValueChange={(value: string) => setFilter({...filter, location: value})}
                  style={styles.picker}
                  dropdownIconColor={COLORS.primary}
                >
                  <PickerItem label="All Locations" value="" />
                  {locations.map(loc => (
                    <PickerItem key={loc} label={loc} value={loc} />
                  ))}
                </Picker>
              </View>
            </View>

            <View style={styles.filterSection}>
              <Text style={styles.filterLabel}>Regional Holiday</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={filter.holiday}
                  onValueChange={(value: string) => setFilter({...filter, holiday: value})}
                  style={styles.picker}
                  dropdownIconColor={COLORS.primary}
                >
                  <PickerItem label="All Holidays" value="" />
                  {holidays.map(hol => (
                    <PickerItem key={hol} label={hol} value={hol} />
                  ))}
                </Picker>
              </View>
            </View>
            
            <TouchableOpacity style={styles.modalClearButton} onPress={clearFilters}>
              <Text style={styles.modalClearButtonText}>Clear All Filters</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <CommonHeader title="Regional Holidays" showBack={true} />
      
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={styles.filterButton}
          onPress={() => setShowFilterModal(true)}
        >
          <Icon name="filter-list" size={20} color={COLORS.primary} />
          <Text style={styles.filterButtonText}>Filter</Text>
        </TouchableOpacity>
        
        <Text style={styles.resultsText}>
          Showing {filteredRows.length} records
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color="#1E3A8A" style={{ marginTop: 20 }} />
        ) : filteredRows.length === 0 ? (
          <View style={styles.placeholder}>
            <Icon name="event-busy" size={64} color={COLORS.lightGray} />
            <Text style={styles.placeholderText}>No regional holiday records found.</Text>
            <TouchableOpacity style={styles.clearFiltersButton} onPress={clearFilters}>
              <Text style={styles.clearFiltersText}>Clear filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredRows.map((r, idx) => (
            <View key={r.id} style={styles.recordCard}>
              <View style={styles.recordHeader}>
                <View>
                  <Text style={styles.recordName}>{r.employeeName || "—"}</Text>
                  <Text style={styles.recordId}>{r.employeeId || "—"}</Text>
                </View>
                <View style={[styles.statusBadge, getStatusStyle(r.status)]}>
                  <Text style={[styles.statusText, getStatusTextStyle(r.status)]}>{r.status}</Text>
                </View>
              </View>
              <View style={styles.divider} />
              
              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.recordLabel}>Division</Text>
                  <Text style={styles.recordValue}>{r.division || "—"}</Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.recordLabel}>Location</Text>
                  <Text style={styles.recordValue}>{r.location || "—"}</Text>
                </View>
              </View>
              
              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.recordLabel}>Holiday</Text>
                  <Text style={styles.recordValue}>{r.regionalHolidayName || "—"}</Text>
                </View>
                <View style={styles.infoCol}>
                  <Text style={styles.recordLabel}>Date</Text>
                  <Text style={styles.recordValue}>{r.dateLabel}</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {renderFilterModal()}
      
      <CommonFooter companyName="CALDIM ENGINEERING PVT LTD" marqueeText="Leave Management • Regional Holidays • " />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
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
    backgroundColor: COLORS.filterBg,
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
  resultsText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  placeholder: {
    height: 200,
    backgroundColor: COLORS.filterBg,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 20,
  },
  placeholderText: {
    color: COLORS.gray,
    textAlign: 'center',
    paddingHorizontal: 20,
    marginTop: 12,
  },
  clearFiltersButton: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  clearFiltersText: {
    color: COLORS.info,
    fontSize: 14,
    fontWeight: '500',
  },
  recordCard: {
    backgroundColor: COLORS.cardBg,
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  recordHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  recordName: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  recordId: {
    fontSize: 13,
    color: COLORS.info,
    fontWeight: '500',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  statusText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 12,
  },
  infoGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  infoCol: {
    flex: 1,
  },
  recordLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  recordValue: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 20,
    width: '90%',
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
  },
  filterSection: {
    marginBottom: 16,
  },
  filterLabel: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '500',
    marginBottom: 8,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    overflow: 'hidden',
  },
  picker: {
    height: 50,
    width: '100%',
  },
  modalClearButton: {
    marginTop: 20,
    paddingVertical: 12,
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    alignItems: 'center',
  },
  modalClearButtonText: {
    color: '#DC2626',
    fontWeight: 'bold',
    fontSize: 16,
  }
});

export default RegionalHolidayScreen;
