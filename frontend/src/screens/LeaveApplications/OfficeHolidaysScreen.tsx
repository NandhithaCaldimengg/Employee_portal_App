// screens/LeaveApplications/OfficeHolidaysScreen.tsx
import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import { officeHolidayAPI } from '../../services/api';

const COLORS = {
  primary: '#0A0F2C',
  white: '#FFFFFF',
  gray: '#666666',
  lightGray: '#E5E7EB',
  error: '#EF4444',
  textPrimary: '#2C3E50',
  border: '#E8ECF0',
  indigo: '#4F46E5',
};

const OfficeHolidaysScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const [holidays, setHolidays] = useState<any[]>([]);
  
  // Year filters
  const [financialYearFilter, setFinancialYearFilter] = useState('All');
  const [calendarYearFilter, setCalendarYearFilter] = useState(() => {
    const y = String(new Date().getFullYear());
    return ['2025', '2026', '2027', '2028'].includes(y) ? y : 'All';
  });

  // Add Modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [manualHolidayName, setManualHolidayName] = useState('');
  const [manualHolidayDate, setManualHolidayDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const getFinancialYearLabelForDate = (dateValue: string) => {
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '';
    const startYear = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
    const endYearSuffix = String(startYear + 1).slice(2);
    return `${startYear}-${endYearSuffix}`;
  };

  const getCalendarYearForDate = (dateValue: string) => {
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '';
    return String(d.getFullYear());
  };

  const loadOfficeHolidays = async () => {
    setLoading(true);
    try {
      const res = await officeHolidayAPI.list();
      const items = Array.isArray(res.data) ? res.data : [];
      const mapped = items
        .map((h: any) => ({
          id: String(h?.id || h?._id || ''),
          name: String(h?.name || '').trim(),
          date: String(h?.dateISO || h?.date || '').trim()
        }))
        .filter((h: any) => h.id && h.name && h.date)
        .sort((a: any, b: any) => {
          const d = String(a.date).localeCompare(String(b.date));
          if (d !== 0) return d;
          return String(a.name).localeCompare(String(b.name));
        });
      setHolidays(mapped);
    } catch (e) {
      console.error(e);
      setHolidays([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOfficeHolidays();
  }, []);

  const availableYears = useMemo(() => {
    const years = holidays
      .map((h) => getFinancialYearLabelForDate(h.date))
      .filter((fy) => /^\d{4}-\d{2}$/.test(fy));
    const currentYear = getFinancialYearLabelForDate(new Date().toISOString());
    const unique = Array.from(new Set([...years, currentYear])).filter((fy) =>
      /^\d{4}-\d{2}$/.test(String(fy || '').trim())
    );
    unique.sort((a: any, b: any) => {
      const aStart = parseInt(String(a).split('-')[0], 10) || 0;
      const bStart = parseInt(String(b).split('-')[0], 10) || 0;
      return bStart - aStart;
    });
    if (unique.length === 0) return [String(new Date().getFullYear())];
    return unique;
  }, [holidays]);

  useEffect(() => {
    if (financialYearFilter === 'All') return;
    if (availableYears.includes(financialYearFilter)) return;
    if (availableYears.length > 0) setFinancialYearFilter(availableYears[0]);
  }, [availableYears]);

  const filteredHolidays = useMemo(() => {
    let items = holidays;
    if (financialYearFilter && financialYearFilter !== 'All') {
      items = items.filter((h) => getFinancialYearLabelForDate(h.date) === financialYearFilter);
    }
    if (calendarYearFilter && calendarYearFilter !== 'All') {
      items = items.filter((h) => getCalendarYearForDate(h.date) === calendarYearFilter);
    }
    return items;
  }, [holidays, financialYearFilter, calendarYearFilter]);

  const handleAddHoliday = async () => {
    if (!manualHolidayName.trim()) return;
    setSaving(true);
    try {
      const d = manualHolidayDate;
      const dateString = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      
      const payload = {
        name: manualHolidayName.trim(),
        date: dateString,
        dateISO: `${dateString}T00:00:00.000Z`,
        type: 'office'
      };
      await officeHolidayAPI.create(payload);
      Alert.alert('Success', 'Office Holiday added successfully');
      setIsAddModalOpen(false);
      setManualHolidayName('');
      setManualHolidayDate(new Date());
      loadOfficeHolidays();
    } catch (error: any) {
      Alert.alert('Error', error?.response?.data?.message || 'Failed to add office holiday');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert(
      'Delete Holiday',
      `Are you sure you want to delete ${name}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await officeHolidayAPI.remove(id);
              Alert.alert('Success', 'Holiday deleted successfully');
              loadOfficeHolidays();
            } catch (error) {
              Alert.alert('Error', 'Failed to delete holiday');
            }
          }
        }
      ]
    );
  };

  const formatDateString = (dateStr: string) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  };

  return (
    <SafeAreaView style={styles.container}>
      <CommonHeader title="Office Holidays" showBack={true} />
      
      <View style={styles.filterContainer}>
        <View style={styles.pickerWrapper}>
          <Text style={styles.pickerLabel}>Financial Year</Text>
          <View style={styles.pickerBox}>
            <Picker
              selectedValue={financialYearFilter}
              onValueChange={(val) => setFinancialYearFilter(val)}
              style={styles.picker}
            >
              <Picker.Item label="All" value="All" />
              {availableYears.map(y => <Picker.Item key={y} label={y} value={y} />)}
            </Picker>
          </View>
        </View>

        <View style={styles.pickerWrapper}>
          <Text style={styles.pickerLabel}>Year</Text>
          <View style={styles.pickerBox}>
            <Picker
              selectedValue={calendarYearFilter}
              onValueChange={(val) => setCalendarYearFilter(val)}
              style={styles.picker}
            >
              <Picker.Item label="All" value="All" />
              <Picker.Item label="2025" value="2025" />
              <Picker.Item label="2026" value="2026" />
              <Picker.Item label="2027" value="2027" />
              <Picker.Item label="2028" value="2028" />
            </Picker>
          </View>
        </View>

        <TouchableOpacity style={styles.addButton} onPress={() => setIsAddModalOpen(true)}>
          <Text style={styles.addButtonText}>Add Holiday</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <View style={styles.tableHeader}>
            <Text style={[styles.headerText, { flex: 0.5 }]}>S.NO</Text>
            <Text style={[styles.headerText, { flex: 2 }]}>OFFICE HOLIDAY</Text>
            <Text style={[styles.headerText, { flex: 1.5 }]}>DATE</Text>
            <Text style={[styles.headerText, { flex: 1, textAlign: 'center' }]}>ACTION</Text>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={COLORS.indigo} style={{ padding: 20 }} />
          ) : filteredHolidays.length === 0 ? (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText}>No holidays found for selected years.</Text>
            </View>
          ) : (
            filteredHolidays.map((item, index) => (
              <View key={item.id} style={styles.tableRow}>
                <Text style={[styles.rowText, { flex: 0.5 }]}>{index + 1}</Text>
                <Text style={[styles.rowText, { flex: 2 }]}>{item.name}</Text>
                <Text style={[styles.rowText, { flex: 1.5 }]}>{formatDateString(item.date)}</Text>
                <TouchableOpacity 
                  style={{ flex: 1, alignItems: 'center' }}
                  onPress={() => handleDelete(item.id, item.name)}
                >
                  <View style={styles.deleteBtn}>
                    <Text style={styles.deleteBtnText}>Delete</Text>
                  </View>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Add Modal */}
      <Modal visible={isAddModalOpen} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Office Holiday</Text>
              <TouchableOpacity onPress={() => setIsAddModalOpen(false)}>
                <Icon name="close" size={24} color={COLORS.textPrimary} />
              </TouchableOpacity>
            </View>
            
            <View style={{ marginBottom: 15 }}>
              <Text style={styles.inputLabel}>Holiday Name *</Text>
              <TextInput
                style={styles.input}
                value={manualHolidayName}
                onChangeText={setManualHolidayName}
                placeholder="Enter holiday name"
              />
            </View>

            <View style={{ marginBottom: 20 }}>
              <Text style={styles.inputLabel}>Date *</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={styles.input}
              >
                <Text style={{ color: COLORS.textPrimary }}>
                  {formatDateString(manualHolidayDate.toISOString())}
                </Text>
              </TouchableOpacity>
              {showDatePicker && (
                <DateTimePicker
                  value={manualHolidayDate}
                  mode="date"
                  display="default"
                  onChange={(event: any, selectedDate?: Date) => {
                    setShowDatePicker(false);
                    if (selectedDate) {
                      setManualHolidayDate(selectedDate);
                    }
                  }}
                />
              )}
            </View>

            <TouchableOpacity 
              style={[styles.saveButton, (!manualHolidayName.trim() || saving) && { opacity: 0.5 }]} 
              onPress={handleAddHoliday}
              disabled={!manualHolidayName.trim() || saving}
            >
              {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Save</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CommonFooter companyName="CALDIM ENGINEERING PVT LTD" marqueeText="Leave Management • Office Holidays • " />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  filterContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 10
  },
  pickerWrapper: { flex: 1, minWidth: 100 },
  pickerLabel: { fontSize: 12, color: COLORS.gray, marginBottom: 4 },
  pickerBox: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    height: 50,
    justifyContent: 'center',
    backgroundColor: '#F8FAFC'
  },
  picker: { height: 50, backgroundColor: 'transparent' },
  addButton: {
    backgroundColor: COLORS.primary,
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 13 },
  content: { padding: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    overflow: 'hidden'
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    padding: 12,
  },
  headerText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
  },
  tableRow: {
    flexDirection: 'row',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    alignItems: 'center',
  },
  rowText: {
    color: COLORS.textPrimary,
    fontSize: 12,
  },
  deleteBtn: {
    borderWidth: 1,
    borderColor: COLORS.error,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  deleteBtnText: {
    color: COLORS.error,
    fontSize: 11,
  },
  placeholder: {
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: { color: '#9CA3AF' },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary
  },
  inputLabel: {
    fontSize: 13,
    color: COLORS.gray,
    marginBottom: 6
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10
  },
  saveButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15
  }
});

export default OfficeHolidaysScreen;
