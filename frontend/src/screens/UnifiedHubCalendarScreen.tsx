// screens/UnifiedHubCalendarScreen.tsx
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
  Dimensions,
  StatusBar,
  FlatList,
  Animated,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { leaveAPI, celebrationAPI, officeHolidayAPI, regionalHolidayAPI } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import LinearGradient from 'react-native-linear-gradient';
import Confetti from 'react-native-confetti';
import { useSidebar } from '../context/SidebarContext';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

// Calculate day cell size (7 days per row)
const DAY_CELL_SIZE = Math.floor((width - 64) / 7); // Subtract padding (16*2 for content + 16*2 for card)

// Enhanced color palette
const COLORS = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  accent: '#4A148C',
  white: '#FFFFFF',
  black: '#000000',
  gray: '#666666',
  lightGray: '#CCCCCC',
  error: '#FF4444',
  success: '#00C851',
  warning: '#FFA000',
  info: '#2196F3',
  birthday: '#FF6B6B',
  anniversary: '#4ECDC4',
  holiday: '#FF9F1C',
  leave: '#6C5CE7',
  background: '#F8F9FF',
  cardBg: '#FFFFFF',
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  border: '#E9ECEF',
  weekend: '#FF6B6B',
  today: '#4A90E2',
  event: '#9B59B6',
};

// Holiday Calendar 2026 data
const HOLIDAYS_2026 = [
  { date: '2026-01-01', day: 'THURSDAY', occasion: 'NEW YEAR' },
  { date: '2026-01-15', day: 'THURSDAY', occasion: 'THAI PONGAL' },
  { date: '2026-01-16', day: 'FRIDAY', occasion: 'MATTU PONGAL' },
  { date: '2026-01-26', day: 'MONDAY', occasion: 'REPUBLIC DAY' },
  { date: '2026-04-14', day: 'TUESDAY', occasion: 'TAMIL NEW YEAR' },
  { date: '2026-05-01', day: 'FRIDAY', occasion: 'LABOUR DAY' },
  { date: '2026-09-14', day: 'MONDAY', occasion: 'VINAYAGAR CHATHURTHI' },
  { date: '2026-10-02', day: 'FRIDAY', occasion: 'GANDHI JAYANTHI' },
  { date: '2026-10-19', day: 'MONDAY', occasion: 'AYUDHA POOJA' },
];

// Day headers
const DAYS = [
  { name: 'SUN', color: '#FF6B6B' },
  { name: 'MON', color: '#4A90E2' },
  { name: 'TUE', color: '#50C878' },
  { name: 'WED', color: '#FFB347' },
  { name: 'THU', color: '#9B59B6' },
  { name: 'FRI', color: '#3498DB' },
  { name: 'SAT', color: '#FF8C42' },
];

// Month names
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

// Interfaces
interface Celebration {
  _id?: string;
  eventType: 'Birthday' | 'Work Anniversary';
  employeeName: string;
  employeeId: string;
  eventDate: string;
  division?: string;
  location?: string;
  department?: string;
  designation?: string;
  isWished?: boolean;
}

interface Leave {
  _id?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  status: string;
  dayType?: string;
  reason?: string;
  regionalHolidayName?: string;
}

interface OfficeHolidayItem {
  id?: string;
  name: string;
  date: string;
  dateISO?: string;
}

interface RegionalHolidayItem {
  id?: string;
  name: string;
  date: string;
  location?: string;
  dateISO?: string;
}

interface WishHistory {
  _id: string;
  eventType: 'Birthday' | 'Work Anniversary';
  senderName: string;
  receiverName: string;
  receiverEmployeeId: string;
  message: string;
  replyMessage?: string;
  replyDate?: string;
  date: string;
}

interface WishStats {
  birthdayWishesSent: number;
  anniversaryWishesSent: number;
  wishHistory: WishHistory[];
  currentUserEmployeeId?: string;
}

interface HolidayItem {
  name: string;
  date: Date | null;
  detail: string;
}

interface LeaveItem {
  name: string;
  date: Date | null;
  detail: string;
}

interface CelebrationItem {
  name: string;
  date: Date | null;
  detail: string;
  division?: string;
  location?: string;
  employeeId?: string;
  department?: string;
  designation?: string;
  isWished?: boolean;
}

type FilteredListItem = HolidayItem | LeaveItem | CelebrationItem;

const UnifiedHubCalendarScreen = () => {
  const navigation = useNavigation();
  const { toggleSidebar } = useSidebar();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<{
    leaves: Leave[];
    balance: any;
    celebrations: Celebration[];
    wishStats: WishStats | null;
    officeHolidays: OfficeHolidayItem[];
    regionalHolidays: RegionalHolidayItem[];
  }>({
    leaves: [],
    balance: null,
    celebrations: [],
    wishStats: null,
    officeHolidays: [],
    regionalHolidays: [],
  });
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [selectedEmployeeForWish, setSelectedEmployeeForWish] = useState<CelebrationItem | null>(null);
  const [isWishModalOpen, setIsWishModalOpen] = useState(false);
  const [replyingToWish, setReplyingToWish] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [showHistoryPanel, setShowHistoryPanel] = useState<'Birthday' | 'Anniversary' | null>(null);
  const [wishMessage, setWishMessage] = useState('');
  const [sendingWish, setSendingWish] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showDateDetails, setShowDateDetails] = useState(false);
  const [dateEvents, setDateEvents] = useState<any[]>([]);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const confettiRef = useRef<Confetti>(null);

  useFocusEffect(
    React.useCallback(() => {
      fetchUnifiedData();
    }, [currentDate])
  );

  // Confetti trigger function
  const triggerConfetti = () => {
    if (confettiRef.current) {
      confettiRef.current.startConfetti();
      
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 3,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setTimeout(() => {
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 1000,
            useNativeDriver: true,
          }).start(() => {
            if (confettiRef.current) {
              confettiRef.current.stopConfetti();
            }
          });
        }, 3000);
      });
    }
  };

  const fetchUnifiedData = async () => {
    try {
      setLoading(true);
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();

      const [leavesRes, balanceRes, celebRes, statsRes, officeRes, regionalRes] = await Promise.all([
        leaveAPI.myLeaves().catch(() => ({ data: [] })),
        leaveAPI.myBalance().catch(() => ({ data: null })),
        celebrationAPI.getCalendar({ month, year }).catch(() => ({ data: [] })),
        celebrationAPI.getWishStats({ month, year }).catch(() => ({ data: null })),
        officeHolidayAPI.list().catch(() => ({ data: [] })),
        regionalHolidayAPI.list().catch(() => ({ data: [] })),
      ]);

      setData({
        leaves: Array.isArray(leavesRes.data) ? leavesRes.data : [],
        balance: balanceRes?.data || null,
        celebrations: Array.isArray(celebRes.data) ? celebRes.data : [],
        wishStats: statsRes?.data || null,
        officeHolidays: Array.isArray(officeRes.data) ? officeRes.data : [],
        regionalHolidays: Array.isArray(regionalRes.data) ? regionalRes.data : [],
      });
    } catch (error) {
      console.error("Error fetching unified calendar data:", error);
      Alert.alert('Error', 'Failed to load calendar data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchUnifiedData();
  };

  const changeMonth = (increment: number) => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + increment, 1));
  };

  const goToToday = () => {
    setCurrentDate(new Date());
  };

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1).getDay(); // 0 = Sunday
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const days: (Date | null)[] = [];
    
    // Add empty cells for days before the first day of month
    for (let i = 0; i < firstDay; i++) {
      days.push(null);
    }
    
    // Add actual days
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(new Date(year, month, i));
    }
    
    // Add empty cells to complete the grid (to have multiple of 7)
    const remainingCells = 7 - (days.length % 7);
    if (remainingCells !== 7) {
      for (let i = 0; i < remainingCells; i++) {
        days.push(null);
      }
    }

    return days;
  };

  const pad2 = (n: number) => String(n).padStart(2, '0');

  const toDateKey = (input: string | Date | null | undefined): string => {
    if (!input) return '';
    if (input instanceof Date) {
      if (isNaN(input.getTime())) return '';
      return `${input.getFullYear()}-${pad2(input.getMonth() + 1)}-${pad2(input.getDate())}`;
    }
    const str = String(input).trim();
    if (!str || str === 'REGIONAL') return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
    if (/^\d{4}-\d{2}-\d{2}T00:00:00/.test(str)) return str.slice(0, 10);
    const d = new Date(str);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  };

  const parseDate = (dateStr: string): Date | null => {
    const key = toDateKey(dateStr);
    if (!key) return null;
    const [year, month, day] = key.split('-').map(Number);
    return new Date(year, month - 1, day);
  };

  const isSameDay = (d1: Date, d2: Date): boolean => {
    return d1 && d2 &&
      d1.getDate() === d2.getDate() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getFullYear() === d2.getFullYear();
  };

  interface DayEvent {
    type: 'holiday' | 'leave' | 'birthday' | 'anniversary';
    title: string;
    color: string;
    icon: string;
    iconFamily?: 'MaterialIcons' | 'MaterialCommunityIcons';
    data?: any;
  }

  const getDayEvents = (date: Date | null): DayEvent[] => {
    if (!date) return [];
    const events: DayEvent[] = [];
    const dateKey = toDateKey(date);

    // 1. Office Holidays (API or fallback) & Regional Holidays
    const officeList = data.officeHolidays.length > 0
      ? data.officeHolidays.map(h => ({ date: h.dateISO || h.date, name: h.name }))
      : HOLIDAYS_2026.map(h => ({ date: h.date, name: h.occasion }));

    officeList
      .filter(h => toDateKey(h.date) === dateKey)
      .forEach(h => {
        events.push({
          type: 'holiday',
          title: h.name,
          color: COLORS.holiday,
          icon: '🏖️',
          iconFamily: 'MaterialCommunityIcons',
          data: { ...h, isRegional: false },
        });
      });

    data.regionalHolidays
      .filter(rh => toDateKey(rh.dateISO || rh.date) === dateKey)
      .forEach(rh => {
        events.push({
          type: 'holiday',
          title: rh.location ? `${rh.name} (${rh.location})` : rh.name,
          color: COLORS.holiday,
          icon: '🏖️',
          iconFamily: 'MaterialCommunityIcons',
          data: { ...rh, isRegional: true },
        });
      });

    // 2. Approved Personal Leaves (current employee only)
    const approvedLeaves = data.leaves.filter(l => {
      if (l.status !== 'Approved') return false;
      const startKey = toDateKey(l.startDate);
      const endKey = toDateKey(l.endDate);
      if (!startKey || !endKey) return false;
      return dateKey >= startKey && dateKey <= endKey;
    });
    approvedLeaves.forEach(leave => {
      const leaveTitle =
        leave.leaveType === 'REGIONAL_HOLIDAY'
          ? (leave.regionalHolidayName ? `Regional Holiday (${leave.regionalHolidayName})` : 'Regional Holiday')
          : `${leave.leaveType} Leave`;
      events.push({
        type: 'leave',
        title: leaveTitle,
        color: COLORS.leave,
        icon: '🗓️',
        iconFamily: 'MaterialCommunityIcons',
        data: leave
      });
    });

    // 3. Celebrations
    const celebs = data.celebrations.filter(c => {
      const eventDate = new Date(c.eventDate);
      return isSameDay(eventDate, date);
    });
    
    celebs.forEach(c => {
      if (c.eventType === 'Birthday') {
        events.push({
          type: 'birthday',
          title: c.employeeName,
          color: COLORS.birthday,
          icon: '🎂',
          iconFamily: 'MaterialCommunityIcons',
          data: c
        });
      } else {
        events.push({
          type: 'anniversary',
          title: c.employeeName,
          color: COLORS.anniversary,
          icon: '🎉',
          iconFamily: 'MaterialCommunityIcons',
          data: c
        });
      }
    });

    return events;
  };

  const handleDayPress = (date: Date, events: DayEvent[]) => {
    setSelectedDate(date);
    setDateEvents(events);
    setShowDateDetails(true);
    
    if (events.some(e => e.type === 'birthday' || e.type === 'anniversary')) {
      triggerConfetti();
    }
  };

  const getFilteredList = (category: string | null): FilteredListItem[] => {
    const month = currentDate.getMonth();
    const year = currentDate.getFullYear();

    if (!category) return [];

    switch (category) {
      case 'Holidays': {
        const officeItems = (
          data.officeHolidays.length > 0
            ? data.officeHolidays.map(h => ({
                name: h.name,
                date: parseDate(h.dateISO || h.date),
                isRegional: false,
                location: '',
              }))
            : HOLIDAYS_2026.map(h => ({
                name: h.occasion,
                date: parseDate(h.date),
                isRegional: false,
                location: '',
              }))
        );

        const regionalItems = data.regionalHolidays.map(rh => ({
          name: rh.name,
          date: parseDate(rh.dateISO || rh.date),
          isRegional: true,
          location: rh.location || '',
        }));

        return [...officeItems, ...regionalItems]
          .filter(h => h.date && h.date.getMonth() === month && h.date.getFullYear() === year)
          .sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0))
          .map(h => ({
            name: h.name,
            date: h.date,
            detail: h.isRegional
              ? `Regional Holiday${h.location ? ` • ${h.location}` : ''}`
              : `Office Holiday • ${h.date ? h.date.toLocaleDateString('en-US', { weekday: 'long' }) : ''}`,
          }));
      }

      case 'My Leaves': {
        const monthStartKey = `${year}-${pad2(month + 1)}-01`;
        const lastDay = new Date(year, month + 1, 0).getDate();
        const monthEndKey = `${year}-${pad2(month + 1)}-${pad2(lastDay)}`;

        return data.leaves
          .filter(l => {
            if (l.status !== 'Approved') return false;
            const startKey = toDateKey(l.startDate);
            const endKey = toDateKey(l.endDate);
            if (!startKey || !endKey) return false;
            return startKey <= monthEndKey && endKey >= monthStartKey;
          })
          .sort((a, b) => toDateKey(a.startDate).localeCompare(toDateKey(b.startDate)))
          .map(l => {
            const startKey = toDateKey(l.startDate);
            const endKey = toDateKey(l.endDate);
            const leaveName =
              l.leaveType === 'REGIONAL_HOLIDAY'
                ? (l.regionalHolidayName ? `Regional Holiday (${l.regionalHolidayName})` : 'Regional Holiday')
                : `${l.leaveType} Leave`;
            return {
              name: leaveName,
              date: parseDate(startKey),
              detail: `${l.dayType || 'Full Day'}${startKey !== endKey ? ` • ${startKey} to ${endKey}` : ''}`,
            };
          });
      }

      case 'Birthdays':
        return data.celebrations
          .filter(c => c.eventType === 'Birthday')
          .filter(c => {
            const eventDate = new Date(c.eventDate);
            return eventDate.getMonth() === month && eventDate.getFullYear() === year;
          })
          .sort((a, b) => new Date(a.eventDate).getDate() - new Date(b.eventDate).getDate())
          .map(c => ({
            name: c.employeeName,
            date: new Date(c.eventDate),
            detail: '🎂 Birthday',
            division: c.division,
            location: c.location,
            employeeId: c.employeeId,
            department: c.department,
            designation: c.designation || 'Employee',
            isWished: c.isWished
          }));

      case 'Anniversaries':
        return data.celebrations
          .filter(c => c.eventType === 'Work Anniversary')
          .filter(c => {
            const eventDate = new Date(c.eventDate);
            return eventDate.getMonth() === month && eventDate.getFullYear() === year;
          })
          .sort((a, b) => new Date(a.eventDate).getDate() - new Date(b.eventDate).getDate())
          .map(c => ({
            name: c.employeeName,
            date: new Date(c.eventDate),
            detail: '🎊 Work Anniversary',
            division: c.division,
            location: c.location,
            employeeId: c.employeeId,
            department: c.department,
            designation: c.designation || 'Employee',
            isWished: c.isWished
          }));

      default:
        return [];
    }
  };

  const submitReply = async (wishId: string) => {
    if (!replyText.trim()) return;
    try {
      await celebrationAPI.replyWish(wishId, { replyMessage: replyText });
      setReplyingToWish(null);
      setReplyText('');
      fetchUnifiedData();
      Alert.alert('Success', 'Reply sent successfully');
    } catch (error) {
      console.error("Error replying to wish:", error);
      Alert.alert('Error', 'Failed to send reply');
    }
  };

  const sendWish = async () => {
    if (!selectedEmployeeForWish || !wishMessage.trim()) return;
    
    try {
      setSendingWish(true);
      await celebrationAPI.sendWish({
        receiverEmployeeId: selectedEmployeeForWish.employeeId,
        message: wishMessage,
        eventType: selectedCategory === 'Birthdays' ? 'Birthday' : 'Work Anniversary'
      });
      
      setIsWishModalOpen(false);
      setSelectedEmployeeForWish(null);
      setWishMessage('');
      fetchUnifiedData();
      Alert.alert('Success', 'Wish sent successfully');
      triggerConfetti();
    } catch (error) {
      console.error("Error sending wish:", error);
      Alert.alert('Error', 'Failed to send wish');
    } finally {
      setSendingWish(false);
    }
  };

  const days = getDaysInMonth(currentDate);

  // Type guard
  const isCelebrationItem = (item: FilteredListItem): item is CelebrationItem => {
    return 'isWished' in item;
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      month: 'long', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />
      
      <Confetti
        ref={confettiRef}
        confettiCount={100}
        timeout={3}
        untilStopped={true}
        duration={3000}
        colors={['#FF6B6B', '#4ECDC4', '#FF9F1C', '#6C5CE7', '#FFB347', '#9B59B6']}
      />

      <Animated.View
        style={[
          styles.celebrationOverlay,
          { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }
        ]}
        pointerEvents="none"
      >
        <View style={styles.celebrationContent}>
          <IconCommunity name="party-popper" size={60} color={COLORS.white} />
          <Text style={styles.celebrationText}>Celebration Time! 🎉</Text>
        </View>
      </Animated.View>
      
      <CommonHeader 
        title="Unified Hub Calendar" 
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[COLORS.primary]} />
        }
      >
        <View style={styles.content}>

          {/* Stats Cards */}
          <View style={styles.statsContainer}>
            <TouchableOpacity
              onPress={() => setShowHistoryPanel('Birthday')}
              style={styles.statCard}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#FF6B6B', '#FF8E8E']}
                style={styles.statCardGradient}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              >
                <View style={styles.statIconContainer}>
                  <IconCommunity name="cake" size={20} color={COLORS.white} />
                </View>
                <Text style={styles.statNumber}>{data.wishStats?.birthdayWishesSent || 0}</Text>
                <Text style={styles.statLabel}>Birthday Wishes</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowHistoryPanel('Anniversary')}
              style={styles.statCard}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#4ECDC4', '#45B7AA']}
                style={styles.statCardGradient}
                start={{x: 0, y: 0}}
                end={{x: 1, y: 1}}
              >
                <View style={styles.statIconContainer}>
                  <IconCommunity name="party-popper" size={20} color={COLORS.white} />
                </View>
                <Text style={styles.statNumber}>{data.wishStats?.anniversaryWishesSent || 0}</Text>
                <Text style={styles.statLabel}>Anniversary Wishes</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Month Selector */}
          <View style={styles.monthSelector}>
            <TouchableOpacity onPress={() => changeMonth(-1)} style={styles.monthNavButton}>
              <Icon name="chevron-left" size={28} color={COLORS.primary} />
            </TouchableOpacity>
            
            <View style={styles.monthDisplay}>
              <Text style={styles.monthText}>{MONTHS[currentDate.getMonth()]}</Text>
              <Text style={styles.yearText}>{currentDate.getFullYear()}</Text>
            </View>
            
            <TouchableOpacity onPress={() => changeMonth(1)} style={styles.monthNavButton}>
              <Icon name="chevron-right" size={28} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          {/* Today Button */}
          <TouchableOpacity onPress={goToToday} style={styles.todayButton}>
            <Icon name="today" size={18} color={COLORS.white} />
            <Text style={styles.todayButtonText}>Today</Text>
          </TouchableOpacity>

          {/* Calendar Card */}
          <View style={styles.calendarCard}>
            {/* Day Headers - 7 days */}
            <View style={styles.dayHeaders}>
              {DAYS.map(day => (
                <View key={day.name} style={styles.dayHeaderCell}>
                  <Text style={[styles.dayHeaderText, { color: day.color }]}>
                    {day.name}
                  </Text>
                </View>
              ))}
            </View>

            {/* Calendar Grid - 7 columns */}
            <View style={styles.calendarGrid}>
              {days.map((date, index) => {
                if (!date) {
                  return (
                    <View key={`empty-${index}`} style={[styles.dayCell, styles.emptyDayCell]} />
                  );
                }

                const events = getDayEvents(date);
                const isToday = isSameDay(date, new Date());
                const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                const dayNumber = date.getDate();

                return (
                  <TouchableOpacity
                    key={`day-${index}`}
                    onPress={() => handleDayPress(date, events)}
                    style={[
                      styles.dayCell,
                      isToday && styles.todayCell,
                      events.length > 0 && styles.dayCellWithEvents,
                    ]}
                    activeOpacity={0.7}
                  >
                    <Text style={[
                      styles.dayNumber,
                      isToday && styles.todayNumber,
                      isWeekend && !isToday && styles.weekendNumber,
                    ]}>
                      {dayNumber}
                    </Text>
                    
                    {/* Event Icons */}
                    <View style={styles.eventIcons}>
                      {events.slice(0, 2).map((event, idx) => (
                        <Text key={idx} style={styles.eventIcon}>
                          {event.icon}
                        </Text>
                      ))}
                    </View>

                    {/* Event Count Badge */}
                    {events.length > 2 && (
                      <View style={styles.eventCountBadge}>
                        <Text style={styles.eventCountText}>+{events.length - 2}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Legend Grid */}
          <View style={styles.legendCard}>
            <Text style={styles.legendTitle}>Quick Filters</Text>
            <View style={styles.legendGrid}>
              <TouchableOpacity
                style={[styles.legendItem, { backgroundColor: '#FFF5F5' }]}
                onPress={() => {
                  setSelectedCategory('Holidays');
                  setShowModal(true);
                }}
              >
                <View style={[styles.legendIcon, { backgroundColor: COLORS.holiday }]}>
                  <Text style={styles.legendIconText}>🏖️</Text>
                </View>
                <View>
                  <Text style={styles.legendLabel}>Holidays</Text>
                  <Text style={styles.legendCount}>
                    {getFilteredList('Holidays').length} this month
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.legendItem, { backgroundColor: '#F0F4FF' }]}
                onPress={() => {
                  setSelectedCategory('My Leaves');
                  setShowModal(true);
                }}
              >
                <View style={[styles.legendIcon, { backgroundColor: COLORS.leave }]}>
                  <Text style={styles.legendIconText}>🗓️</Text>
                </View>
                <View>
                  <Text style={styles.legendLabel}>My Leaves</Text>
                  <Text style={styles.legendCount}>
                    {getFilteredList('My Leaves').length} this month
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.legendItem, { backgroundColor: '#FFF0F0' }]}
                onPress={() => {
                  setSelectedCategory('Birthdays');
                  setShowModal(true);
                }}
              >
                <View style={[styles.legendIcon, { backgroundColor: COLORS.birthday }]}>
                  <Text style={styles.legendIconText}>🎂</Text>
                </View>
                <View>
                  <Text style={styles.legendLabel}>Birthdays</Text>
                  <Text style={styles.legendCount}>
                    {getFilteredList('Birthdays').length} this month
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.legendItem, { backgroundColor: '#F0FFF4' }]}
                onPress={() => {
                  setSelectedCategory('Anniversaries');
                  setShowModal(true);
                }}
              >
                <View style={[styles.legendIcon, { backgroundColor: COLORS.anniversary }]}>
                  <Text style={styles.legendIconText}>🎉</Text>
                </View>
                <View>
                  <Text style={styles.legendLabel}>Anniversaries</Text>
                  <Text style={styles.legendCount}>
                    {getFilteredList('Anniversaries').length} this month
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Stats */}
          <View style={styles.quickStatsContainer}>
            <TouchableOpacity
              onPress={() => {
                setSelectedCategory('Birthdays');
                setShowModal(true);
              }}
              style={styles.quickStatCard}
            >
              <View style={[styles.quickStatIcon, { backgroundColor: '#FFE5E5' }]}>
                <Text style={styles.quickStatEmoji}>🎂</Text>
              </View>
              <View>
                <Text style={styles.quickStatValue}>
                  {data.celebrations.filter(c => c.eventType === 'Birthday').length}
                </Text>
                <Text style={styles.quickStatLabel}>Birthdays</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setSelectedCategory('Anniversaries');
                setShowModal(true);
              }}
              style={styles.quickStatCard}
            >
              <View style={[styles.quickStatIcon, { backgroundColor: '#E5FFF5' }]}>
                <Text style={styles.quickStatEmoji}>🎉</Text>
              </View>
              <View>
                <Text style={styles.quickStatValue}>
                  {data.celebrations.filter(c => c.eventType === 'Work Anniversary').length}
                </Text>
                <Text style={styles.quickStatLabel}>Anniversaries</Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* History Panel Modal */}
      <Modal
        visible={showHistoryPanel !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setShowHistoryPanel(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.historyModalContent}>
            <View style={styles.historyModalHeader}>
              <View style={styles.historyModalTitleContainer}>
                {showHistoryPanel === 'Birthday' ? (
                  <IconCommunity name="cake" size={24} color={COLORS.birthday} />
                ) : (
                  <IconCommunity name="party-popper" size={24} color={COLORS.anniversary} />
                )}
                <Text style={styles.historyModalTitle}>
                  {showHistoryPanel === 'Birthday' ? 'Birthday Wishes Sent' : 'Anniversary Wishes Sent'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setShowHistoryPanel(null)} style={styles.modalCloseButton}>
                <Icon name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={data.wishStats?.wishHistory?.filter(w => 
                w.eventType === (showHistoryPanel === 'Birthday' ? 'Birthday' : 'Work Anniversary')
              )}
              keyExtractor={(item, index) => item._id || index.toString()}
              contentContainerStyle={styles.historyList}
              renderItem={({ item: wish }) => (
                <View style={styles.historyItem}>
                  <View style={styles.historyItemHeader}>
                    <View style={styles.senderAvatar}>
                      <Text style={styles.senderAvatarText}>
                        {wish.senderName.charAt(0)}
                      </Text>
                    </View>
                    <View style={styles.historyItemInfo}>
                      <Text style={styles.senderName}>{wish.senderName}</Text>
                      <Text style={styles.wishDate}>
                        {new Date(wish.date).toLocaleDateString()} • {new Date(wish.date).toLocaleTimeString()}
                      </Text>
                    </View>
                  </View>
                  
                  <View style={styles.wishMessageContainer}>
                    <Text style={styles.wishMessage}>"{wish.message}"</Text>
                  </View>
                  
                  <Text style={styles.receiverInfo}>
                    to <Text style={styles.receiverName}>{wish.receiverName}</Text>
                  </Text>
                  
                  {wish.replyMessage && (
                    <View style={styles.replyContainer}>
                      <View style={styles.replyHeader}>
                        <Icon name="reply" size={12} color={COLORS.info} />
                        <Text style={styles.replyLabel}>Reply from {wish.receiverName}</Text>
                      </View>
                      <Text style={styles.replyText}>{wish.replyMessage}</Text>
                      {wish.replyDate && (
                        <Text style={styles.replyDate}>
                          {new Date(wish.replyDate).toLocaleString()}
                        </Text>
                      )}
                    </View>
                  )}

                  {!wish.replyMessage && wish.receiverEmployeeId === data.wishStats?.currentUserEmployeeId && (
                    <View style={styles.replyAction}>
                      {replyingToWish === wish._id ? (
                        <View style={styles.replyInputContainer}>
                          <TextInput
                            style={styles.replyInput}
                            value={replyText}
                            onChangeText={setReplyText}
                            placeholder="Type your reply..."
                            multiline
                            placeholderTextColor={COLORS.lightGray}
                          />
                          <View style={styles.replyButtons}>
                            <TouchableOpacity
                              onPress={() => setReplyingToWish(null)}
                              style={styles.cancelButton}
                            >
                              <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => submitReply(wish._id)}
                              style={styles.sendButton}
                            >
                              <Text style={styles.sendButtonText}>Send</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() => setReplyingToWish(wish._id)}
                          style={styles.replyButton}
                        >
                          <Icon name="reply" size={14} color={COLORS.info} />
                          <Text style={styles.replyButtonText}>Reply</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.emptyHistory}>
                  <IconCommunity name="heart-outline" size={48} color={COLORS.lightGray} />
                  <Text style={styles.emptyHistoryText}>No wishes sent yet</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Day Details Modal */}
      <Modal
        visible={showDateDetails}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDateDetails(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.dayModalContent}>
            <View style={styles.dayModalHeader}>
              <View>
                <Text style={styles.dayModalDate}>
                  {selectedDate && formatDate(selectedDate)}
                </Text>
                <View style={styles.dayEventCountBadge}>
                  <Text style={styles.dayEventCountText}>{dateEvents.length} Events</Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowDateDetails(false)} style={styles.modalCloseButton}>
                <Icon name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.dayModalBody}>
              {dateEvents.map((event, index) => (
                <View key={index} style={[styles.dayEventItem, { backgroundColor: event.color + '15' }]}>
                  <View style={[styles.dayEventIcon, { backgroundColor: event.color }]}>
                    <Text style={styles.dayEventIconText}>{event.icon}</Text>
                  </View>
                  <View style={styles.dayEventInfo}>
                    <Text style={styles.dayEventTitle}>{event.title}</Text>
                    <Text style={styles.dayEventType}>
                      {event.type === 'holiday'
                        ? event.data?.isRegional
                          ? `Regional Holiday${event.data?.location ? ` • ${event.data.location}` : ''}`
                          : 'Office Holiday'
                        : event.type === 'leave' && event.data
                        ? `${event.data.dayType || 'Full Day'} • Approved`
                        : event.type.charAt(0).toUpperCase() + event.type.slice(1)}
                    </Text>
                    {event.type === 'birthday' && !event.data?.isWished && (
                      <TouchableOpacity
                        style={styles.dayEventWishButton}
                        onPress={() => {
                          setShowDateDetails(false);
                          setSelectedEmployeeForWish({
                            name: event.data.employeeName,
                            employeeId: event.data.employeeId,
                            designation: event.data.designation,
                            isWished: event.data.isWished
                          } as CelebrationItem);
                          setWishMessage('');
                          setIsWishModalOpen(true);
                        }}
                      >
                        <Icon name="favorite" size={14} color={COLORS.white} />
                        <Text style={styles.dayEventWishText}>Send Wish</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Details Modal */}
      <Modal
        visible={showModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <LinearGradient 
              colors={[COLORS.primary, COLORS.secondary]} 
              style={styles.modalHeader}
              start={{x: 0, y: 0}}
              end={{x: 1, y: 0}}
            >
              <Text style={styles.modalTitle}>{selectedCategory}</Text>
              <TouchableOpacity onPress={() => setShowModal(false)} style={styles.modalCloseButton}>
                <Icon name="close" size={24} color={COLORS.white} />
              </TouchableOpacity>
            </LinearGradient>

            <FlatList
              data={getFilteredList(selectedCategory)}
              keyExtractor={(item, index) => index.toString()}
              contentContainerStyle={styles.modalList}
              renderItem={({ item }) => (
                <View style={styles.modalItem}>
                  <View style={styles.modalItemLeft}>
                    <View style={styles.modalItemDate}>
                      <Text style={styles.modalItemDay}>
                        {item.date ? item.date.getDate() : ''}
                      </Text>
                      <Text style={styles.modalItemMonth}>
                        {item.date ? item.date.toLocaleString('default', { month: 'short' }) : ''}
                      </Text>
                    </View>
                    <View style={styles.modalItemInfo}>
                      <Text style={styles.modalItemName}>{item.name}</Text>
                      <Text style={styles.modalItemDetail}>{item.detail}</Text>
                      {isCelebrationItem(item) && (item.division || item.location) && (
                        <View style={styles.modalItemTags}>
                          {item.division && (
                            <View style={styles.tag}>
                              <Text style={styles.tagText}>{item.division}</Text>
                            </View>
                          )}
                          {item.location && (
                            <View style={[styles.tag, styles.locationTag]}>
                              <Text style={styles.tagText}>{item.location}</Text>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={styles.modalItemRight}>
                    {(selectedCategory === 'Birthdays' || selectedCategory === 'Anniversaries') && 
                     isCelebrationItem(item) && (
                      <TouchableOpacity
                        onPress={() => {
                          if (item.isWished) return;
                          setShowModal(false);
                          setSelectedEmployeeForWish(item);
                          setWishMessage('');
                          setIsWishModalOpen(true);
                        }}
                        style={[
                          styles.wishButton,
                          item.isWished && styles.wishedButton
                        ]}
                        disabled={item.isWished}
                      >
                        <Text style={[
                          styles.wishButtonText,
                          item.isWished && styles.wishedButtonText
                        ]}>
                          {item.isWished ? '✓ Wished' : 'Send Wish'}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
              ListEmptyComponent={
                <View style={styles.noEvents}>
                  <IconCommunity name="calendar-blank" size={48} color={COLORS.lightGray} />
                  <Text style={styles.noEventsText}>No events found this month.</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>

      {/* Wish Modal */}
      <Modal
        visible={isWishModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsWishModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.wishModalContent}>
            <View style={styles.wishModalHeader}>
              <Text style={styles.wishModalTitle}>
                Send {selectedCategory === 'Birthdays' ? 'Birthday' : 'Anniversary'} Wish
              </Text>
              <TouchableOpacity onPress={() => setIsWishModalOpen(false)}>
                <Icon name="close" size={24} color={COLORS.gray} />
              </TouchableOpacity>
            </View>

            {selectedEmployeeForWish && (
              <View style={styles.wishModalBody}>
                <View style={styles.wishEmployeeInfo}>
                  <LinearGradient
                    colors={[COLORS.primary, COLORS.secondary]}
                    style={styles.wishEmployeeAvatar}
                  >
                    <Text style={styles.wishEmployeeAvatarText}>
                      {selectedEmployeeForWish.name.charAt(0)}
                    </Text>
                  </LinearGradient>
                  <View style={styles.wishEmployeeDetails}>
                    <Text style={styles.wishEmployeeName}>{selectedEmployeeForWish.name}</Text>
                    <Text style={styles.wishEmployeeDesignation}>
                      {selectedEmployeeForWish.designation}
                    </Text>
                  </View>
                </View>

                <TextInput
                  style={styles.wishInput}
                  placeholder="Type your wish message..."
                  placeholderTextColor={COLORS.lightGray}
                  value={wishMessage}
                  onChangeText={setWishMessage}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />

                <View style={styles.wishModalButtons}>
                  <TouchableOpacity
                    onPress={() => setIsWishModalOpen(false)}
                    style={styles.wishCancelButton}
                  >
                    <Text style={styles.wishCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={sendWish}
                    style={[
                      styles.wishSendButton,
                      (!wishMessage.trim() || sendingWish) && styles.wishSendButtonDisabled
                    ]}
                    disabled={!wishMessage.trim() || sendingWish}
                  >
                    {sendingWish ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <Text style={styles.wishSendButtonText}>Send Wish</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Loading Overlay */}
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>Loading Calendar...</Text>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FF',
  },
  celebrationOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(106, 90, 205, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
    elevation: 9999,
  },
  celebrationContent: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 30,
    paddingVertical: 20,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: COLORS.white,
    alignItems: 'center',
  },
  celebrationText: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: 'bold',
    marginTop: 10,
  },
  header: {
    paddingTop: Platform.OS === 'ios' ? 20 : 10,
    paddingBottom: 20,
    paddingHorizontal: 16,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 5,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  headerRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIcon: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerRight: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    padding: 16,
    paddingBottom: 30,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 5,
  },
  statCardGradient: {
    padding: 12,
    alignItems: 'center',
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.9)',
    textTransform: 'uppercase',
  },
  monthSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  monthNavButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.white,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  monthDisplay: {
    alignItems: 'center',
  },
  monthText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  yearText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.info,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 25,
    alignSelf: 'center',
    marginBottom: 20,
    elevation: 3,
  },
  todayButtonText: {
    fontSize: 14,
    color: COLORS.white,
    fontWeight: '600',
  },
  calendarCard: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 16,
    marginBottom: 20,
    elevation: 3,
  },
  dayHeaders: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  dayHeaderCell: {
    width: DAY_CELL_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayHeaderText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: DAY_CELL_SIZE,
    height: DAY_CELL_SIZE,
    padding: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    marginVertical: 1,
  },
  emptyDayCell: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  avatarButton: {
    marginLeft: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  avatarButtonText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: 'bold',
  },
  todayCell: {
    backgroundColor: COLORS.info,
    borderColor: COLORS.info,
  },
  dayCellWithEvents: {
    borderWidth: 2,
    borderColor: COLORS.event,
  },
  dayNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  todayNumber: {
    color: COLORS.white,
    fontWeight: 'bold',
  },
  weekendNumber: {
    color: COLORS.weekend,
  },
  eventIcons: {
    flexDirection: 'row',
    gap: 2,
  },
  eventIcon: {
    fontSize: 10,
  },
  eventCountBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.event,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  eventCountText: {
    fontSize: 8,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  legendCard: {
    backgroundColor: COLORS.white,
    borderRadius: 24,
    padding: 20,
    marginBottom: 20,
    elevation: 3,
  },
  legendTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: 16,
  },
  legendGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
  },
  legendIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  legendIconText: {
    fontSize: 22,
  },
  legendLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  legendCount: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  quickStatsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  quickStatCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    elevation: 2,
  },
  quickStatIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickStatEmoji: {
    fontSize: 24,
  },
  quickStatValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  quickStatLabel: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  historyModalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    maxHeight: '80%',
  },
  historyModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  historyModalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  historyModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  historyList: {
    padding: 20,
  },
  historyItem: {
    backgroundColor: '#F8F9FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  historyItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  senderAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  senderAvatarText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  historyItemInfo: {
    flex: 1,
  },
  senderName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  wishDate: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  wishMessageContainer: {
    backgroundColor: COLORS.white,
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  wishMessage: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontStyle: 'italic',
  },
  receiverInfo: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  receiverName: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  replyContainer: {
    backgroundColor: '#EFF6FF',
    borderRadius: 12,
    padding: 12,
    marginTop: 8,
  },
  replyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  replyLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.info,
    textTransform: 'uppercase',
  },
  replyText: {
    fontSize: 13,
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  replyDate: {
    fontSize: 10,
    color: COLORS.textSecondary,
  },
  replyAction: {
    marginTop: 12,
  },
  replyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
  },
  replyButtonText: {
    fontSize: 12,
    color: COLORS.info,
    fontWeight: '600',
  },
  replyInputContainer: {
    marginTop: 8,
  },
  replyInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    backgroundColor: COLORS.white,
    marginBottom: 8,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  replyButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  cancelButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#F3F4F6',
  },
  cancelButtonText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  sendButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.info,
  },
  sendButtonText: {
    fontSize: 12,
    color: COLORS.white,
    fontWeight: '600',
  },
  emptyHistory: {
    alignItems: 'center',
    padding: 40,
  },
  emptyHistoryText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  dayModalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    maxHeight: '70%',
  },
  dayModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dayModalDate: {
    fontSize: 16,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  dayEventCountBadge: {
    marginTop: 4,
  },
  dayEventCountText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  dayModalBody: {
    padding: 20,
  },
  dayEventItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  dayEventIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dayEventIconText: {
    fontSize: 24,
  },
  dayEventInfo: {
    flex: 1,
  },
  dayEventTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  dayEventType: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  dayEventWishButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.birthday,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  dayEventWishText: {
    fontSize: 12,
    color: COLORS.white,
    fontWeight: '600',
  },
  modalContent: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  modalCloseButton: {
    padding: 4,
  },
  modalList: {
    padding: 20,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F8F9FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
  },
  modalItemLeft: {
    flexDirection: 'row',
    flex: 1,
    gap: 12,
  },
  modalItemDate: {
    width: 50,
    height: 50,
    borderRadius: 12,
    backgroundColor: COLORS.info,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalItemDay: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  modalItemMonth: {
    fontSize: 10,
    color: COLORS.white,
    marginTop: -2,
  },
  modalItemInfo: {
    flex: 1,
  },
  modalItemName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  modalItemDetail: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  modalItemTags: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 4,
  },
  tag: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  locationTag: {
    backgroundColor: '#F3F4F6',
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.info,
  },
  modalItemRight: {
    marginLeft: 8,
  },
  wishButton: {
    backgroundColor: COLORS.birthday,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  wishedButton: {
    backgroundColor: '#D1FAE5',
  },
  wishButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
  wishedButtonText: {
    color: COLORS.success,
  },
  noEvents: {
    alignItems: 'center',
    padding: 40,
  },
  noEventsText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
  },
  wishModalContent: {
    backgroundColor: COLORS.white,
    borderRadius: 30,
    margin: 20,
    padding: 20,
  },
  wishModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  wishModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  wishModalBody: {
    gap: 20,
  },
  wishEmployeeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    backgroundColor: '#F8F9FF',
    padding: 16,
    borderRadius: 20,
  },
  wishEmployeeAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  wishEmployeeAvatarText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.white,
  },
  wishEmployeeDetails: {
    flex: 1,
  },
  wishEmployeeName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  wishEmployeeDesignation: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  wishInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    padding: 16,
    fontSize: 15,
    minHeight: 120,
    backgroundColor: '#F8F9FF',
    color: COLORS.textPrimary,
  },
  wishModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  wishCancelButton: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  wishCancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  wishSendButton: {
    flex: 2,
    padding: 16,
    borderRadius: 16,
    backgroundColor: COLORS.birthday,
    alignItems: 'center',
  },
  wishSendButtonDisabled: {
    backgroundColor: COLORS.lightGray,
  },
  wishSendButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.white,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9998,
    elevation: 9998,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: COLORS.primary,
    fontWeight: '600',
  },
  dropdownModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  dropdownContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? 80 : 85,
    right: 16,
    backgroundColor: COLORS.white,
    borderRadius: 12,
    width: 250,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    overflow: 'hidden',
  },
  dropdownHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  dropdownAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  dropdownAvatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
  },
  dropdownUserInfo: {
    flex: 1,
  },
  dropdownGreeting: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 2,
  },
  dropdownName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#111827',
    marginBottom: 2,
  },
  dropdownEmpId: {
    fontSize: 12,
    color: '#6B7280',
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
  },
  logoutButton: {
    padding: 16,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default UnifiedHubCalendarScreen;