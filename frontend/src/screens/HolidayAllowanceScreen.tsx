// screens/HolidaysAllowanceScreen.tsx
import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
  TextInput,
  RefreshControl,
  Dimensions,
  StyleSheet,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Picker } from '@react-native-picker/picker';
import { useNavigation } from '@react-navigation/native';
import { employeeAPI, holidayAllowanceAPI, payrollAPI } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';

const { width, height } = Dimensions.get('window');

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
  darkBlue: '#1e2050',
  lightBlue: '#EBF5FF',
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

interface Employee {
  _id: string;
  employeeId: string;
  name: string;
  employeename?: string;
  location: string;
  bankAccount?: string;
  bankDetails?: {
    accountNumber?: string;
  };
  totalEarnings?: number;
  ctc?: number;
  grossSalary?: number;
  netSalary?: number;
}

interface Payroll {
  employeeId: string;
  totalEarnings?: number;
  netSalary?: number;
  ctc?: number;
  location?: string;
  accountNumber?: string;
  division?: string;
  bankName?: string;
  ifscCode?: string;
  ifsc?: string;
}

interface AllowanceRow {
  id: string;
  sNo: number;
  employeeId: string;
  employeeName: string;
  division: string;
  location: string;
  bankName: string;
  ifscCode: string;
  accountNumber: string;
  grossSalary: number;
  holidayDays: number;
  perDayAmount: number;
  holidayTotal: number;
  shiftAllottedAmount: number;
  shiftDays: number;
  shiftTotal: number;
  foodAllottedAmount: number;
  foodDays: number;
  foodTotal: number;
  totalAmount: number;
  status?: string;
}

interface SavedAllowance {
  employeeId: string;
  division?: string;
  bankName?: string;
  ifsc?: string;
  ifscCode?: string;
  accountNumber?: string;
  holidayDays?: number;
  perDayAmount?: number;
  shiftAllottedAmount?: number;
  shiftDays?: number;
  foodAllottedAmount?: number;
  foodDays?: number;
  grossSalary?: number;
}

const TableRow = React.memo(({ 
  row, 
  index, 
  onInputChange 
}: { 
  row: AllowanceRow; 
  index: number; 
  onInputChange: (index: number, field: keyof AllowanceRow, value: string) => void 
}) => {
  return (
    <View style={[styles.tableRow, index % 2 === 0 && styles.rowEven]}>
      <Text style={[styles.cell, { width: 50, textAlign: 'center', borderRightWidth: 1, borderRightColor: COLORS.border }]}>{row.sNo}</Text>
      <Text style={[styles.cell, { width: 100, fontWeight: '500', borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.employeeId}</Text>
      <Text style={[styles.cell, { width: 150, borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.employeeName}</Text>
      <Text style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.division}</Text>
      <Text style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.location}</Text>
      <Text style={[styles.cell, { width: 120, borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.bankName}</Text>
      <Text style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>{row.ifscCode}</Text>
      <Text style={[styles.cell, { width: 120, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', borderRightWidth: 1, borderRightColor: COLORS.border }]} numberOfLines={1}>
        {row.accountNumber}
      </Text>
      <Text style={[styles.cell, { width: 100, textAlign: 'right', borderRightWidth: 1, borderRightColor: COLORS.border }]}>₹{row.grossSalary ? row.grossSalary.toLocaleString('en-IN') : '0'}</Text>
      
      {/* Holiday Working Inputs */}
      <View style={[styles.cell, { width: 80, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.holidayDays.toString()}
          onChangeText={(value) => onInputChange(index, 'holidayDays', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <View style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.perDayAmount.toString()}
          onChangeText={(value) => onInputChange(index, 'perDayAmount', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <Text style={[styles.cell, { width: 100, textAlign: 'center', paddingVertical: 8, backgroundColor: COLORS.filterBg, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        ₹{row.holidayTotal ? row.holidayTotal.toLocaleString('en-IN') : '0'}
      </Text>
      
      {/* Shift Allowance Inputs */}
      <View style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.shiftAllottedAmount.toString()}
          onChangeText={(value) => onInputChange(index, 'shiftAllottedAmount', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <View style={[styles.cell, { width: 80, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.shiftDays.toString()}
          onChangeText={(value) => onInputChange(index, 'shiftDays', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <Text style={[styles.cell, { width: 100, textAlign: 'center', paddingVertical: 8, backgroundColor: COLORS.filterBg, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        ₹{row.shiftTotal ? row.shiftTotal.toLocaleString('en-IN') : '0'}
      </Text>

      {/* Food Allowance Inputs */}
      <View style={[styles.cell, { width: 80, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.foodDays.toString()}
          onChangeText={(value) => onInputChange(index, 'foodDays', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <View style={[styles.cell, { width: 100, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        <TextInput
          value={row.foodAllottedAmount.toString()}
          onChangeText={(value) => onInputChange(index, 'foodAllottedAmount', value)}
          keyboardType="numeric"
          style={styles.tableInput}
        />
      </View>
      <Text style={[styles.cell, { width: 100, textAlign: 'center', paddingVertical: 8, backgroundColor: COLORS.filterBg, borderRightWidth: 1, borderRightColor: COLORS.border }]}>
        ₹{row.foodTotal ? row.foodTotal.toLocaleString('en-IN') : '0'}
      </Text>
      
      <Text style={[styles.cell, { width: 100, textAlign: 'right', paddingVertical: 8, fontWeight: 'bold', color: COLORS.primary }]}>
        ₹{row.totalAmount ? row.totalAmount.toLocaleString('en-IN') : '0'}
      </Text>
    </View>
  );
}, (prevProps, nextProps) => {
  return prevProps.row === nextProps.row && prevProps.index === nextProps.index;
});

const HolidaysAllowanceScreen = () => {
  const navigation = useNavigation();
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [tableData, setTableData] = useState<AllowanceRow[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [divisions, setDivisions] = useState<string[]>([]);
  
  // Filter states
  const [selectedLocation, setSelectedLocation] = useState('');
  const [selectedDivision, setSelectedDivision] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterModal, setShowFilterModal] = useState(false);
  
  // Popup state
  const [popupVisible, setPopupVisible] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const [popupIsError, setPopupIsError] = useState(false);

  // Constants
  const months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
  ];

  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 5 }, (_, i) => (currentYear - i).toString());

  // Calculate per day amount (capped at 1500)
  const calculatePerDayAmount = (grossSalary: number, year: number, month: number): number => {
    if (!grossSalary) return 0;
    const daysInMonth = new Date(year, month, 0).getDate();
    if (!daysInMonth) return 0;
    const amount = Math.round(grossSalary / daysInMonth);
    return amount > 1500 ? 1500 : amount;
  };

  // Load initial data
  useEffect(() => {
    fetchInitialData();
  }, []);

  // Reload when filters change
  useEffect(() => {
    if (selectedLocation && selectedMonth && selectedYear) {
      loadData();
    }
  }, [selectedLocation, selectedMonth, selectedYear]);

  const fetchInitialData = async () => {
    try {
      const response = await employeeAPI.getAllEmployees();
      const emps = response.data || [];
      const locs = ([...new Set(emps.map((e: any) => e.location).filter(Boolean))] as string[]).sort((a, b) => a.localeCompare(b));
      setLocations(locs);
      const divs = ([...new Set(emps.map((e: any) => e.division).filter(Boolean))] as string[]).sort((a, b) => a.localeCompare(b));
      setDivisions(divs);
    } catch (error) {
      console.error('Error fetching employees:', error);
    }
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [empResponse, payrollResponse] = await Promise.all([
        employeeAPI.getAllEmployees(),
        payrollAPI.list()
      ]);

      let filteredEmps = empResponse.data || [];
      const payrolls = Array.isArray(payrollResponse.data) ? payrollResponse.data : [];

      // Create payroll map
      const payrollMap = new Map<string, Payroll>();
      payrolls.forEach((p: any) => {
        const empId = p.employeeId;
        if (empId && !payrollMap.has(empId)) {
          payrollMap.set(empId, p);
        }
      });

      // Filter by location
      if (selectedLocation) {
        filteredEmps = filteredEmps.filter((e: any) => e.location === selectedLocation);
      }

      // Sort employees ascending by employeeId
      filteredEmps = [...filteredEmps].sort((a: any, b: any) =>
        String(a.employeeId || '').localeCompare(String(b.employeeId || ''), undefined, {
          numeric: true,
          sensitivity: 'base',
        })
      );

      // Fetch saved holiday allowances
      let savedRecords: SavedAllowance[] = [];
      try {
        const params: any = {
          month: selectedMonth,
          year: selectedYear,
        };
        if (selectedLocation) {
          params.location = selectedLocation;
        }
        const savedRes = await holidayAllowanceAPI.list(params);
        if (savedRes && savedRes.data && savedRes.data.success) {
          savedRecords = savedRes.data.data || [];
        } else if (savedRes && savedRes.data && Array.isArray(savedRes.data)) {
          savedRecords = savedRes.data;
        }
      } catch (err) {
        console.error('Error fetching saved holiday allowances:', err);
        // Continue without saved data - use defaults
      }

      // Create saved map
      const savedMap = new Map<string, SavedAllowance>();
      savedRecords.forEach((item: any) => {
        if (item && item.employeeId) {
          savedMap.set(item.employeeId, item);
        }
      });

      // Merge data
      const merged: AllowanceRow[] = filteredEmps.map((emp: any, index: number) => {
        const payroll = payrollMap.get(emp.employeeId);
        const grossFromPayroll = payroll?.totalEarnings || payroll?.netSalary || payroll?.ctc || 0;
        const gross = grossFromPayroll || emp.totalEarnings || emp.netSalary || emp.ctc || 0;
        const saved = savedMap.get(emp.employeeId);
        
        let defaultPerDay = calculatePerDayAmount(gross, selectedYear, selectedMonth);
        let perDayAmount = saved?.perDayAmount ?? defaultPerDay;
        if (perDayAmount > 1500) perDayAmount = 1500;

        const holidayDays = saved?.holidayDays ?? 0;
        const holidayTotal = Math.round(holidayDays * perDayAmount);

        const shiftAllottedAmount = saved?.shiftAllottedAmount ?? 50;
        const shiftDays = saved?.shiftDays ?? 0;
        const shiftTotal = Math.round(shiftAllottedAmount * shiftDays);

        const foodAllottedAmount = saved?.foodAllottedAmount ?? 75;
        const foodDays = saved?.foodDays ?? 0;
        const foodTotal = Math.round(foodDays * foodAllottedAmount);

        const totalAmount = holidayTotal + shiftTotal + foodTotal;

        return {
          id: emp._id,
          sNo: index + 1,
          employeeId: emp.employeeId,
          employeeName: emp.name || emp.employeename || '',
          division: saved?.division || emp.division || payroll?.division || '-',
          location: payroll?.location || emp.location || '-',
          bankName: saved?.bankName || emp.bankName || payroll?.bankName || emp.bankDetails?.bankName || '-',
          ifscCode: saved?.ifsc || saved?.ifscCode || emp.ifsc || emp.ifscCode || emp.bankDetails?.ifsc || emp.bankDetails?.ifscCode || payroll?.ifscCode || payroll?.ifsc || '-',
          accountNumber: saved?.accountNumber || emp.bankAccount || payroll?.accountNumber || emp.bankDetails?.accountNumber || '-',
          grossSalary: saved?.grossSalary ?? gross,
          holidayDays,
          perDayAmount,
          holidayTotal,
          shiftAllottedAmount,
          shiftDays,
          shiftTotal,
          foodAllottedAmount,
          foodDays,
          foodTotal,
          totalAmount,
          status: saved ? 'Saved' : 'Draft'
        };
      });

      setTableData(merged);
      
      // Show success message if data loaded
      if (merged.length > 0) {
        setPopupMessage(`Loaded ${merged.length} employees successfully`);
        setPopupIsError(false);
        setPopupVisible(true);
        setTimeout(() => setPopupVisible(false), 2000);
      }
    } catch (error: any) {
      console.error('Error loading data:', error);
      const msg = error.response?.data?.message || error.message || 'Failed to load data';
      setPopupMessage(msg);
      setPopupIsError(true);
      setPopupVisible(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleInputChange = React.useCallback((index: number, field: keyof AllowanceRow, value: string) => {
    // Remove any non-numeric characters except decimal point
    const numValue = value === '' ? 0 : parseFloat(value.replace(/[^0-9.]/g, '')) || 0;

    setTableData(prevData => {
      const newData = [...prevData];
      const row = { ...newData[index] };

    const recalcTotals = () => {
      row.holidayTotal = Math.round((row.holidayDays || 0) * (row.perDayAmount || 0));
      row.shiftTotal = Math.round((row.shiftAllottedAmount || 0) * (row.shiftDays || 0));
      row.foodTotal = Math.round((row.foodAllottedAmount || 0) * (row.foodDays || 0));
      row.totalAmount = row.holidayTotal + row.shiftTotal + row.foodTotal;
    };

    switch (field) {
      case 'holidayDays':
        row.holidayDays = numValue;
        recalcTotals();
        break;
      case 'perDayAmount':
        let amount = numValue;
        if (amount > 1500) amount = 1500;
        row.perDayAmount = amount;
        recalcTotals();
        break;
      case 'shiftAllottedAmount':
        row.shiftAllottedAmount = numValue;
        recalcTotals();
        break;
      case 'shiftDays':
        row.shiftDays = numValue;
        recalcTotals();
        break;
      case 'foodAllottedAmount':
        row.foodAllottedAmount = numValue;
        recalcTotals();
        break;
      case 'foodDays':
        row.foodDays = numValue;
        recalcTotals();
        break;
    }

      newData[index] = row;
      return newData;
    });
  }, []);

  const saveData = async () => {
    if (tableData.length === 0) {
      setPopupMessage('No data to save');
      setPopupIsError(true);
      setPopupVisible(true);
      return;
    }

    try {
      setLoading(true);
      const payload = {
        month: selectedMonth,
        year: selectedYear,
        allowances: tableData.map(row => ({
          employeeId: row.employeeId,
          employeeName: row.employeeName,
          division: row.division,
          location: row.location,
          accountNumber: row.accountNumber,
          grossSalary: row.grossSalary,
          holidayDays: row.holidayDays,
          perDayAmount: row.perDayAmount,
          holidayTotal: row.holidayTotal,
          shiftAllottedAmount: row.shiftAllottedAmount,
          shiftDays: row.shiftDays,
          shiftTotal: row.shiftTotal,
          foodAllottedAmount: row.foodAllottedAmount,
          foodDays: row.foodDays,
          foodTotal: row.foodTotal,
          totalAmount: row.totalAmount
        }))
      };

      const res = await holidayAllowanceAPI.saveBulk(payload);
      const message = res?.data?.message || 'Holiday allowances saved successfully';
      setPopupMessage(message);
      setPopupIsError(false);
      setPopupVisible(true);
      
      // Reload data to update status
      setTimeout(() => {
        loadData();
      }, 1000);
    } catch (error: any) {
      console.error('Error saving data:', error);
      setPopupMessage(error.response?.data?.message || 'Failed to save data');
      setPopupIsError(true);
      setPopupVisible(true);
    } finally {
      setLoading(false);
    }
  };

  const handleViewSummary = () => {
    navigation.navigate('HolidaysAllowanceSummary' as any, {
      location: selectedLocation,
      month: selectedMonth,
      year: selectedYear
    });
  };

  const formatNumber = (num: number): string => {
    return num?.toLocaleString() || '0';
  };

  // Render Popup Modal
  const renderPopup = () => (
    <Modal
      visible={popupVisible}
      transparent
      animationType="fade"
      onRequestClose={() => setPopupVisible(false)}
    >
      <TouchableOpacity 
        style={styles.popupOverlay} 
        activeOpacity={1} 
        onPress={() => setPopupVisible(false)}
      >
        <View style={styles.popupContent}>
          <View style={[
            styles.popupIcon,
            popupIsError ? styles.popupIconError : styles.popupIconSuccess
          ]}>
            <Icon 
              name={popupIsError ? "close" : "check"} 
              size={32} 
              color={popupIsError ? COLORS.error : COLORS.success} 
            />
          </View>
          <Text style={styles.popupTitle}>
            {popupIsError ? 'Error' : 'Success'}
          </Text>
          <Text style={styles.popupMessage}>{popupMessage}</Text>
          <TouchableOpacity
            onPress={() => setPopupVisible(false)}
            style={[styles.popupButton, popupIsError ? styles.popupButtonError : styles.popupButtonSuccess]}
          >
            <Text style={styles.popupButtonText}>Okay</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  // Calculate summary totals
  const totalEmployees = tableData.length;
  const totalHolidayAmount = tableData.reduce((sum, row) => sum + (row.holidayTotal || 0), 0);
  const totalShiftAmount = tableData.reduce((sum, row) => sum + (row.shiftTotal || 0), 0);
  const totalFoodAmount = tableData.reduce((sum, row) => sum + (row.foodTotal || 0), 0);
  const totalAmount = tableData.reduce((sum, row) => sum + (row.totalAmount || 0), 0);

  const selectedMonthLabel = months.find(m => m.value === selectedMonth)?.label || '';
  const filteredTableData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tableData
      .map((row, origIdx) => ({ ...row, _origIndex: origIdx }))
      .filter(row => {
        if (selectedDivision && row.division !== selectedDivision) return false;
        if (!q) return true;
        return (
          (row.employeeId || '').toLowerCase().includes(q) ||
          (row.employeeName || '').toLowerCase().includes(q)
        );
      });
  }, [tableData, searchQuery, selectedDivision]);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      <CommonHeader 
        title="Holiday Allowance" 
        showBack={true}
      />

      <View style={[styles.scrollView, styles.contentContainer, { paddingTop: 12, paddingBottom: 0, paddingHorizontal: 14 }]}>

        {/* Compact Search & Filter Row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 10 }}>
            <Icon name="search" size={20} color={COLORS.gray} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search by ID or name"
              placeholderTextColor={COLORS.gray}
              style={{ flex: 1, height: 42, marginLeft: 8, fontSize: 13, color: COLORS.textPrimary }}
            />
            {searchQuery !== '' && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Icon name="close" size={18} color={COLORS.gray} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => setShowFilterModal(true)}
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, paddingHorizontal: 12, height: 42, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border }}
          >
            <Icon name="filter-list" size={20} color={COLORS.primary} />
            <Text style={{ marginLeft: 6, fontSize: 13, fontWeight: '600', color: COLORS.textPrimary }}>Filter</Text>
          </TouchableOpacity>
        </View>

        {/* Compact Active Filter Pill */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, gap: 8 }}>
          <TouchableOpacity
            onPress={() => setShowFilterModal(true)}
            style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#EEF2FF', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: '#C7D2FE' }}
          >
            <Icon name="location-on" size={14} color="#4F46E5" />
            <Text style={{ flexShrink: 1, fontSize: 11, fontWeight: '700', color: '#312E81', marginLeft: 4 }} numberOfLines={1}>
              {selectedLocation || 'All Locations'}{selectedDivision ? ` • ${selectedDivision}` : ''} • {selectedMonthLabel} {selectedYear}
            </Text>
          </TouchableOpacity>
          {(selectedLocation !== '' || selectedDivision !== '' || searchQuery !== '') && (
            <TouchableOpacity
              onPress={() => {
                setSelectedLocation('');
                setSelectedDivision('');
                setSearchQuery('');
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '600', color: COLORS.red }}>Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Action Buttons Row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 }}>
          <TouchableOpacity
            onPress={loadData}
            disabled={loading}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
          >
            {loading ? (
              <ActivityIndicator size="small" color={COLORS.white} />
            ) : (
              <>
                <Icon name="refresh" size={15} color={COLORS.white} />
                <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>Load</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={saveData}
            disabled={loading || tableData.length === 0}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.green, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, opacity: (loading || tableData.length === 0) ? 0.5 : 1 }}
          >
            <Icon name="save" size={15} color={COLORS.white} />
            <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>Save</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleViewSummary}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.blue, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 }}
          >
            <Icon name="assessment" size={15} color={COLORS.white} />
            <Text style={{ color: COLORS.white, fontSize: 12, fontWeight: '600', marginLeft: 4 }}>Summary</Text>
          </TouchableOpacity>
        </View>



        {/* Table Section */}
        <View style={[styles.tableContainer, { flex: 1, marginBottom: 12 }]}>
          {loading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color={COLORS.primary} />
              <Text style={styles.loaderText}>Loading employees...</Text>
            </View>
          ) : tableData.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="people-outline" size={48} color={COLORS.lightGray} />
              <Text style={styles.emptyTitle}>No Data</Text>
              <Text style={styles.emptyText}>
                Select location and click "Load Employees" to load data
              </Text>
            </View>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={true}>
              <View>
                {/* 2-Tier Grouped Table Header */}
                <View style={styles.tableHeader}>
                  {[
                    { label: 'S.NO', width: 50, align: 'center' as const },
                    { label: 'EMPLOYEE ID', width: 100, align: 'left' as const },
                    { label: 'EMPLOYEE NAME', width: 150, align: 'left' as const },
                    { label: 'DIVISION', width: 100, align: 'left' as const },
                    { label: 'LOCATION', width: 100, align: 'left' as const },
                    { label: 'BANK NAME', width: 120, align: 'left' as const },
                    { label: 'IFSC', width: 100, align: 'left' as const },
                    { label: 'ACCOUNT NUMBER', width: 120, align: 'left' as const },
                    { label: 'GROSS SALARY', width: 100, align: 'right' as const },
                  ].map((col, idx) => (
                    <View
                      key={idx}
                      style={{
                        width: col.width,
                        justifyContent: 'center',
                        paddingHorizontal: 6,
                        paddingVertical: 10,
                        borderRightWidth: 1,
                        borderRightColor: '#2E3461',
                      }}
                    >
                      <Text style={[styles.headerCell, { paddingHorizontal: 0, textAlign: col.align }]}>
                        {col.label}
                      </Text>
                    </View>
                  ))}

                  {[
                    {
                      group: 'HOLIDAY WORKING',
                      subs: [
                        { label: 'NO. OF DAYS', width: 80 },
                        { label: 'PER DAY AMOUNT', width: 100 },
                        { label: 'TOTAL', width: 100 },
                      ],
                    },
                    {
                      group: 'SHIFT ALLOWANCE',
                      subs: [
                        { label: 'ALLOTTED AMOUNT', width: 100 },
                        { label: 'NO. OF DAYS', width: 80 },
                        { label: 'TOTAL', width: 100 },
                      ],
                    },
                    {
                      group: 'FOOD ALLOWANCE',
                      subs: [
                        { label: 'NO. OF DAYS', width: 80 },
                        { label: 'ALLOTTED AMOUNT', width: 100 },
                        { label: 'TOTAL', width: 100 },
                      ],
                    },
                  ].map((grp, gIdx) => (
                    <View key={gIdx} style={{ width: 280, backgroundColor: '#1E2050', borderRightWidth: 1, borderRightColor: '#2E3461' }}>
                      <View style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#2E3461', alignItems: 'center' }}>
                        <Text style={[styles.headerCell, { paddingHorizontal: 0, textAlign: 'center', fontWeight: '700' }]}>
                          {grp.group}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'stretch', minHeight: 44 }}>
                        {grp.subs.map((sub, sIdx) => (
                          <View
                            key={sIdx}
                            style={{
                              width: sub.width,
                              paddingVertical: 6,
                              paddingHorizontal: 4,
                              justifyContent: 'center',
                              alignItems: 'center',
                              borderRightWidth: sIdx < grp.subs.length - 1 ? 1 : 0,
                              borderRightColor: '#2E3461',
                            }}
                          >
                            <Text style={[styles.headerCell, { paddingHorizontal: 0, textAlign: 'center', fontSize: 10 }]}>
                              {sub.label}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  ))}

                  <View
                    style={{
                      width: 100,
                      justifyContent: 'center',
                      paddingHorizontal: 6,
                      paddingVertical: 10,
                    }}
                  >
                    <Text style={[styles.headerCell, { paddingHorizontal: 0, textAlign: 'right' }]}>
                      TOTAL AMOUNT
                    </Text>
                  </View>
                </View>

                {/* Table Body */}
                <FlatList
                  data={filteredTableData}
                  keyExtractor={(item) => item.id}
                  renderItem={({ item }) => (
                    <TableRow 
                      row={item}
                      index={item._origIndex}
                      onInputChange={handleInputChange}
                    />
                  )}
                  windowSize={5}
                  initialNumToRender={10}
                  maxToRenderPerBatch={10}
                  removeClippedSubviews={true}
                  refreshControl={
                    <RefreshControl
                      refreshing={refreshing}
                      onRefresh={onRefresh}
                      colors={[COLORS.primary]}
                      tintColor={COLORS.primary}
                    />
                  }
                />
              </View>
            </ScrollView>
          )}
        </View>
      </View>

      {/* Footer */}
      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Holiday Allowance • Employee Benefits • "
      />

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingBottom: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Icon name="filter-list" size={22} color={COLORS.primary} />
                <Text style={{ fontSize: 17, fontWeight: '700', color: COLORS.textPrimary, marginLeft: 8 }}>Filter Holiday Allowance</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Icon name="close" size={22} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Location Picker */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 }}>Location</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={selectedLocation}
                    onValueChange={(value: string) => setSelectedLocation(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Locations" value="" color={COLORS.gray} />
                    {locations.map(loc => (
                      <Picker.Item key={loc} label={loc} value={loc} color={COLORS.black} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Division Picker */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 }}>Division</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={selectedDivision}
                    onValueChange={(value: string) => setSelectedDivision(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    <Picker.Item label="All Divisions" value="" color={COLORS.gray} />
                    {divisions.map(div => (
                      <Picker.Item key={div} label={div} value={div} color={COLORS.black} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Month Picker */}
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 }}>Month</Text>
                <View style={{ borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.filterBg }}>
                  <Picker
                    selectedValue={selectedMonth}
                    onValueChange={(value: number) => setSelectedMonth(value)}
                    style={{ height: 50, color: COLORS.textPrimary }}
                    dropdownIconColor={COLORS.primary}
                  >
                    {months.map(m => (
                      <Picker.Item key={m.value} label={m.label} value={m.value} color={COLORS.black} />
                    ))}
                  </Picker>
                </View>
              </View>

              {/* Year Selector */}
              <View style={{ marginBottom: 20 }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 }}>Year</Text>
                <View style={[styles.yearContainer, { backgroundColor: COLORS.filterBg }]}>
                  <TouchableOpacity onPress={() => setSelectedYear(selectedYear - 1)} style={styles.yearButton}>
                    <Icon name="chevron-left" size={22} color={COLORS.darkBlue} />
                  </TouchableOpacity>
                  <Text style={styles.yearText}>{selectedYear}</Text>
                  <TouchableOpacity onPress={() => setSelectedYear(selectedYear + 1)} style={styles.yearButton}>
                    <Icon name="chevron-right" size={22} color={COLORS.darkBlue} />
                  </TouchableOpacity>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.border, marginRight: 8, alignItems: 'center' }}
                  onPress={() => {
                    setSelectedLocation('');
                    setSelectedDivision('');
                    setSelectedMonth(new Date().getMonth() + 1);
                    setSelectedYear(new Date().getFullYear());
                  }}
                >
                  <Text style={{ color: COLORS.textPrimary, fontWeight: '600', fontSize: 14 }}>Clear</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: COLORS.primary, marginLeft: 8, alignItems: 'center' }}
                  onPress={() => {
                    setShowFilterModal(false);
                    if (selectedLocation || tableData.length === 0) {
                      loadData();
                    }
                  }}
                >
                  <Text style={{ color: COLORS.white, fontWeight: '600', fontSize: 14 }}>Apply</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Popup Modal */}
      {renderPopup()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 80,
  },
  controlsCard: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    backgroundColor: COLORS.white,
  },
  pickerIcon: {
    paddingHorizontal: 12,
  },
  pickerWrapper: {
    flex: 1,
    marginLeft: -8,
    marginRight: -8,
  },
  picker: {
    height: 48,
    color: COLORS.textPrimary,
  },
  yearContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    paddingVertical: 8,
  },
  yearButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.lightGray,
    borderRadius: 8,
  },
  yearText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginHorizontal: 20,
    minWidth: 60,
    textAlign: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  loadButton: {
    backgroundColor: COLORS.primary,
  },
  saveButton: {
    backgroundColor: COLORS.green,
  },
  summaryButton: {
    backgroundColor: COLORS.purple,
  },
  disabledButton: {
    opacity: 0.6,
  },
  actionButtonText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '500',
  },

  tableContainer: {
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  loaderContainer: {
    padding: 60,
    alignItems: 'center',
  },
  loaderText: {
    marginTop: 12,
    color: COLORS.textSecondary,
  },
  emptyContainer: {
    padding: 60,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: 12,
  },
  emptyText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  headerCell: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '600',
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    minHeight: 52,
    paddingVertical: 0,
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowEven: {
    backgroundColor: '#F9FAFB',
  },
  cell: {
    fontSize: 12,
    color: COLORS.textPrimary,
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    textAlignVertical: 'center',
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
  },
  tableInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 4,
    paddingVertical: 2,
    paddingHorizontal: 4,
    fontSize: 12,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: COLORS.textPrimary,
    backgroundColor: COLORS.white,
    height: 36,
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  popupContent: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 24,
    width: '80%',
    maxWidth: 320,
    alignItems: 'center',
  },
  popupIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  popupIconSuccess: {
    backgroundColor: '#E8F5E9',
  },
  popupIconError: {
    backgroundColor: '#FFEBEE',
  },
  popupTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  popupMessage: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  popupButton: {
    width: '100%',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  popupButtonSuccess: {
    backgroundColor: COLORS.primary,
  },
  popupButtonError: {
    backgroundColor: COLORS.error,
  },
  popupButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default HolidaysAllowanceScreen;