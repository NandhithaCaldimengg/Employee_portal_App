import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  StyleSheet,
  Dimensions,
  Alert,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { employeeAPI, conferenceBookingAPI } from '../services/api';
import CommonHeader from '../components/CommonHeader';
import CommonFooter from '../components/CommonFooter';
import { Picker } from '@react-native-picker/picker';

const { width } = Dimensions.get('window');

const COLORS = {
  primary: '#f8fafc',
  secondary: '#4F1A6F',
  white: '#FFFFFF',
  gray: '#64748b',
  lightGray: '#e2e8f0',
  error: '#EF4444',
  success: '#10B981',
  warning: '#F59E0B',
  info: '#3B82F6',
  darkBlue: '#ffffff',
  cardBg: '#ffffff',
  textMuted: '#64748b',
  blocked: '#475569',
};

export default function OfficeSyncScreen() {
  const navigation = useNavigation();

  // User info
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [myEmployee, setMyEmployee] = useState<any>(null);
  const [hasAccess, setHasAccess] = useState<boolean>(true);
  const [isPrivileged, setIsPrivileged] = useState<boolean>(false);
  const [canBook, setCanBook] = useState<boolean>(false);

  // States
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<string>('day');
  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  const getLocalDateString = (d: Date) => {
    return d.toISOString().split('T')[0];
  };
  const selectedDate = getLocalDateString(currentDate);

  const getWeekDays = (date: Date) => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday as first day
    const monday = new Date(d.setDate(diff));
    const days = [];
    for (let i = 0; i < 7; i++) {
      const nextDay = new Date(monday);
      nextDay.setDate(monday.getDate() + i);
      days.push(nextDay);
    }
    return days;
  };

  const getMonthDays = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    
    let startDayOfWeek = firstDay.getDay();
    if (startDayOfWeek === 0) startDayOfWeek = 7;
    for (let i = startDayOfWeek - 1; i > 0; i--) {
      days.push(new Date(year, month, 1 - i));
    }
    
    for (let i = 1; i <= lastDay.getDate(); i++) {
      days.push(new Date(year, month, i));
    }
    
    let endDayOfWeek = lastDay.getDay();
    if (endDayOfWeek === 0) endDayOfWeek = 7;
    for (let i = 1; i <= 7 - endDayOfWeek; i++) {
      days.push(new Date(year, month + 1, i));
    }
    
    return days;
  };

  // Modals
  const [bookingModalVisible, setBookingModalVisible] = useState<boolean>(false);
  const [blockModalVisible, setBlockModalVisible] = useState<boolean>(false);
  const [conflictModalVisible, setConflictModalVisible] = useState<boolean>(false);
  const [conflictAlternatives, setConflictAlternatives] = useState<any[]>([]);

  // Form states
  const [title, setTitle] = useState<string>('');
  const [startTime, setStartTime] = useState<string>('09:00');
  const [endTime, setEndTime] = useState<string>('10:00');
  const [reason, setReason] = useState<string>('');

  // Pulse animation state
  const pulseAnim = useRef(new Animated.Value(0.6)).current;

  // Time options (09:00 to 18:00 half-hour blocks)
  const timeSlots = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', 
    '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', 
    '17:00', '17:30', '18:00'
  ];

  const navigateDate = (direction: number) => {
    const newD = new Date(currentDate);
    if (viewMode === 'day') {
      newD.setDate(newD.getDate() + direction);
    } else if (viewMode === 'week') {
      newD.setDate(newD.getDate() + direction * 7);
    } else if (viewMode === 'month') {
      newD.setMonth(newD.getMonth() + direction);
    }
    setCurrentDate(newD);
  };

  // Fetch current user and check access rules
  useEffect(() => {
    const fetchUser = async () => {
      try {
        let u = null;
        const userDataStr = await AsyncStorage.getItem('user');
        if (userDataStr) {
          u = JSON.parse(userDataStr);
          setCurrentUser(u);
        }

        const res = await employeeAPI.getMyProfile();
        if (res && res.data) {
          const emp = res.data;
          setMyEmployee(emp);
          
          const role = (u?.role || (emp as any)?.role || 'employees').toLowerCase();
          const empDesignation = (emp.designation || '').trim().toLowerCase();
          const empPosition = (emp.position || '').trim().toLowerCase();

          const isPriv = ['admin', 'hr', 'director'].includes(role) || ['admin', 'hr', 'director'].includes(empDesignation);
          setIsPrivileged(isPriv);

          const isTLorManager = ['teamlead', 'manager', 'projectmanager', 'project_manager'].includes(role) ||
            ['team lead', 'reporting manager', 'project manager', 'manager', 'tl'].some(d =>
              empDesignation.includes(d) || empPosition.includes(d)
            );
          
          setCanBook(isPriv || isTLorManager);

          if (!isPriv) {
            const loc = (emp.location || '').trim().toLowerCase();
            const div = (emp.division || '').replace(/\s+/g, '').toLowerCase();

            const isHosur = loc === 'hosur';
            const isMatchingDivision = ['sds', 'tekla', 'das(software)', 'das'].includes(div);

            if (!isHosur || !isMatchingDivision) {
              setHasAccess(false);
            }
          }
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchUser();
  }, []);

  // Room status pulse animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.6,
          duration: 1000,
          useNativeDriver: true,
        })
      ])
    ).start();
  }, []);

  // Fetch all bookings (so we can filter locally for day/week/month)
  const fetchBookings = async () => {
    if (!hasAccess) return;
    setLoading(true);
    try {
      const res = await conferenceBookingAPI.getAll();
      setBookings(res.data || []);
    } catch (err) {
      console.error('Error fetching bookings:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookings();
  }, [hasAccess]);

  // Compute live room availability details
  const getRoomLiveState = () => {
    const todayStr = new Date().toISOString().split('T')[0];
    if (selectedDate !== todayStr) {
      return { status: 'Schedule View', color: COLORS.info, text: `Schedule for ${selectedDate}` };
    }

    const now = new Date();
    const currentHourStr = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');

    // 1. Check Lunch break auto-block
    if (currentHourStr >= '13:00' && currentHourStr <= '13:45') {
      return { status: 'Lunch Break', color: COLORS.warning, text: 'Room Auto-Blocked for Lunch (13:00 - 13:45)' };
    }

    // 2. Check current bookings
    const activeBooking = bookings.find(b => {
      if (b.status === 'Cancelled' || b.status === 'Rejected') return false;
      return currentHourStr >= b.startTime && currentHourStr <= b.endTime;
    });

    if (activeBooking) {
      if (activeBooking.status === 'Blocked') {
        return { 
          status: 'Maintenance', 
          color: COLORS.blocked, 
          text: `Blocked: ${activeBooking.title || 'Reserved'}` 
        };
      }
      return { 
        status: 'Occupied', 
        color: COLORS.error, 
        text: `Occupied: ${activeBooking.title} (by ${activeBooking.bookedByName})` 
      };
    }

    // 3. Find next booking today
    const futureBookings = bookings
      .filter(b => b.status !== 'Cancelled' && b.status !== 'Rejected' && b.startTime > currentHourStr)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

    if (futureBookings.length > 0) {
      return { 
        status: 'Available', 
        color: COLORS.success, 
        text: `Available • Next Booking: ${futureBookings[0].startTime} (${futureBookings[0].title})` 
      };
    }

    return { status: 'Available', color: COLORS.success, text: 'Available for reservation today' };
  };

  const roomState = getRoomLiveState();

  // Create standard booking
  const handleCreateBooking = async () => {
    if (!title) {
      Alert.alert('Validation Error', 'Please enter a booking title.');
      return;
    }

    if (startTime >= endTime) {
      Alert.alert('Validation Error', 'Start time must be before end time.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        title,
        date: selectedDate,
        startTime,
        endTime,
        reason,
        location: 'Hosur'
      };

      await conferenceBookingAPI.create(payload);
      Alert.alert('Success', 'Conference room booked successfully!');
      setBookingModalVisible(false);
      resetForm();
      fetchBookings();
    } catch (err: any) {
      if (err.response?.data?.conflict) {
        setConflictAlternatives(err.response.data.alternatives || []);
        setConflictModalVisible(true);
      } else {
        Alert.alert('Booking Failed', err.response?.data?.message || 'Error occurred while saving booking.');
      }
    } finally {
      setLoading(false);
    }
  };

  // Block slots (Admin only)
  const handleBlockSlot = async () => {
    if (!title) {
      Alert.alert('Validation Error', 'Please enter a reservation/block title.');
      return;
    }

    if (startTime >= endTime) {
      Alert.alert('Validation Error', 'Start time must be before end time.');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        title,
        date: selectedDate,
        startTime,
        endTime,
        reason,
        location: 'Hosur'
      };

      await conferenceBookingAPI.block(payload);
      Alert.alert('Success', 'Time slot blocked successfully!');
      setBlockModalVisible(false);
      resetForm();
      fetchBookings();
    } catch (err: any) {
      Alert.alert('Operation Failed', err.response?.data?.message || 'Could not block time slot.');
    } finally {
      setLoading(false);
    }
  };

  // Admin Approve / Reject actions
  const handleUpdateStatus = async (id: string, newStatus: string) => {
    try {
      await conferenceBookingAPI.updateStatus(id, { status: newStatus });
      Alert.alert('Updated', `Booking is now ${newStatus}`);
      fetchBookings();
    } catch (err) {
      Alert.alert('Error', 'Failed to update booking status.');
    }
  };

  // Delete booking slot
  const handleDeleteBooking = async (id: string) => {
    Alert.alert(
      'Confirm Delete',
      'Are you sure you want to cancel/delete this booking?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            try {
              await conferenceBookingAPI.delete(id);
              Alert.alert('Deleted', 'Booking removed successfully.');
              fetchBookings();
            } catch (err) {
              Alert.alert('Error', 'Failed to delete booking.');
            }
          }
        }
      ]
    );
  };

  const resetForm = () => {
    setTitle('');
    setStartTime('09:00');
    setEndTime('10:00');
    setReason('');
  };

  if (!hasAccess) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <CommonHeader title="Office Sync" />
        <View style={styles.restrictedContainer}>
          <Icon name="block" size={64} color={COLORS.error} />
          <Text style={styles.restrictedTitle}>Access Restricted</Text>
          <Text style={styles.restrictedMessage}>
            Office Sync conference room booking is currently limited to the Hosur office location and the SDS, TEKLA, or DAS Software divisions.
          </Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
        <CommonFooter 
          companyName="CALDIM ENGINEERING PVT LTD"
          marqueeText="Dashboard • Employee Portal • "
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <CommonHeader title="Office Sync" />

      {/* REAL-TIME AVAILABILITY & INFO STRIP (3 CARDS) */}
      <View style={styles.bannersWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bannersScroll}>
          {/* 1. Availability Banner */}
          <View style={[styles.bannerCard, { borderLeftColor: roomState.color, borderLeftWidth: 4 }]}>
            <View style={styles.bannerIconBox}>
              <Icon name="access-time" size={24} color={roomState.color} />
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerLabel}>ROOM STATUS</Text>
              <Text style={styles.bannerTitle}>{roomState.status}</Text>
              <Text style={styles.bannerSub} numberOfLines={1}>{roomState.text}</Text>
            </View>
            <View style={styles.liveBadge}>
              <Animated.View style={[styles.pulseDotLive, { opacity: pulseAnim, backgroundColor: roomState.color }]} />
              <Text style={styles.liveText}>LIVE</Text>
            </View>
          </View>

          {/* 2. User Booking Profile */}
          <View style={[styles.bannerCard, { borderLeftColor: '#8b5cf6', borderLeftWidth: 4 }]}>
            <View style={[styles.bannerIconBox, { backgroundColor: '#ede9fe' }]}>
              <Icon name="person" size={24} color="#6d28d9" />
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerLabel}>YOUR BOOKING PROFILE</Text>
              <Text style={styles.bannerTitle}>{myEmployee?.name || currentUser?.name || 'Guest User'}</Text>
              <Text style={styles.bannerSub} numberOfLines={1}>
                {myEmployee?.division || currentUser?.division || 'All'} • {isPrivileged ? 'ADMIN/HR' : (canBook ? 'TL/MANAGER' : 'EMPLOYEE')}
              </Text>
            </View>
          </View>

          {/* 3. Room Details */}
          <View style={[styles.bannerCard, { borderLeftColor: '#a855f7', borderLeftWidth: 4 }]}>
            <View style={[styles.bannerIconBox, { backgroundColor: '#f3e8ff' }]}>
              <Icon name="meeting-room" size={24} color="#7e22ce" />
            </View>
            <View style={styles.bannerContent}>
              <Text style={styles.bannerLabel}>CONFERENCE ROOM</Text>
              <Text style={styles.bannerTitle}>Swaminathan Room</Text>
              <Text style={styles.bannerSub} numberOfLines={1}>Cap: 12-15 seats • TV • Whiteboard</Text>
            </View>
          </View>
        </ScrollView>
      </View>

      {/* VIEW MODE & DATE NAVIGATION */}
      <View style={styles.navContainer}>
        <View style={styles.viewModeToggle}>
          {['day', 'week', 'month'].map(mode => (
            <TouchableOpacity 
              key={mode} 
              style={[styles.toggleBtn, viewMode === mode && styles.activeToggleBtn]}
              onPress={() => setViewMode(mode)}
            >
              <Text style={[styles.toggleBtnText, viewMode === mode && styles.activeToggleBtnText]}>
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.dateNav}>
          <TouchableOpacity onPress={() => navigateDate(-1)} style={styles.navArrowBtn}>
            <Icon name="chevron-left" size={24} color={COLORS.secondary} />
          </TouchableOpacity>
          <Text style={styles.navDateText}>
            {currentDate.toLocaleDateString('en-US', { 
              weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' 
            })}
          </Text>
          <TouchableOpacity onPress={() => navigateDate(1)} style={styles.navArrowBtn}>
            <Icon name="chevron-right" size={24} color={COLORS.secondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* TIMELINE VIEW (DAY) OR OTHER VIEWS */}
      <ScrollView style={styles.content}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.info} style={{ marginTop: 20 }} />
        ) : viewMode === 'day' ? (
          <View style={styles.timelineContainer}>
            {/* Generate hours 9:00 to 20:00 */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const hour = 9 + idx;
              const timeLabel = hour <= 12 ? `${hour}:00 ${hour === 12 ? 'PM' : 'AM'}` : `${hour - 12}:00 PM`;
              const isLunch = hour === 13;

              // Find bookings that overlap with this hour block
              const hourStr = String(hour).padStart(2, '0');
              const blockBookings = bookings.filter(b => {
                 if (b.status === 'Cancelled' || b.status === 'Rejected') return false;
                 if (b.date !== selectedDate) return false;
                 const bStartHour = b.startTime.split(':')[0];
                 const bEndHour = b.endTime.split(':')[0];
                 const bEndMin = b.endTime.split(':')[1];
                 
                 const hourInt = hour;
                 const startInt = parseInt(bStartHour, 10);
                 const endInt = parseInt(bEndHour, 10);
                 
                 return (startInt <= hourInt && (endInt > hourInt || (endInt === hourInt && parseInt(bEndMin, 10) > 0)));
              });

              return (
                <View key={hour} style={styles.timelineRow}>
                  <View style={styles.timeLabelContainer}>
                    <Text style={styles.timeLabelText}>{timeLabel}</Text>
                  </View>
                  <View style={styles.timelineContent}>
                    {isLunch ? (
                       <View style={[styles.timelineCard, { backgroundColor: '#f8fafc', borderColor: '#94a3b8', borderStyle: 'dashed', borderWidth: 1.5 }]}>
                         <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
                           <Icon name="restaurant" size={16} color="#64748b" style={{ marginRight: 4 }} />
                           <Text style={[styles.timelineTitle, { color: '#475569', marginBottom: 0 }]}>Lunch Break</Text>
                         </View>
                         <Text style={[styles.timelineUser, { color: '#94a3b8' }]}>Company Rule (1:00 PM - 1:45 PM)</Text>
                       </View>
                    ) : blockBookings.length > 0 ? (
                       blockBookings.map(booking => {
                         const isOwner = currentUser && booking.bookedBy === currentUser.employeeId;
                         let statusColor = COLORS.warning;
                         let bgCol = '#fef3c7';
                         let borderCol = '#fde68a';
                         
                         if (booking.status === 'Approved') { statusColor = COLORS.success; bgCol = '#d1fae5'; borderCol = '#a7f3d0'; }
                         if (booking.status === 'Blocked') { statusColor = COLORS.blocked; bgCol = '#f1f5f9'; borderCol = '#cbd5e1'; }
                         
                         return (
                           <View key={booking._id} style={[styles.timelineCard, { backgroundColor: bgCol, borderColor: borderCol }]}>
                             <View style={styles.bookingHeader}>
                               <Text style={[styles.timelineTime, { color: statusColor }]}>{booking.startTime} - {booking.endTime}</Text>
                               <View style={[styles.statusBadgeTimeline, { backgroundColor: statusColor }]}>
                                 <Text style={styles.statusBadgeText}>{booking.status}</Text>
                               </View>
                             </View>
                             <Text style={styles.timelineTitle}>{booking.title}</Text>
                             <Text style={styles.timelineUser}>{booking.bookedByName} ({booking.division})</Text>
                             
                             {(isOwner || isPrivileged) && (
                                <View style={styles.timelineActions}>
                                  {isPrivileged && booking.status === 'Pending' && (
                                    <>
                                      <TouchableOpacity onPress={() => handleUpdateStatus(booking._id, 'Approved')}>
                                        <Text style={[styles.timelineActionText, { color: COLORS.success }]}>Approve</Text>
                                      </TouchableOpacity>
                                      <TouchableOpacity onPress={() => handleUpdateStatus(booking._id, 'Rejected')}>
                                        <Text style={[styles.timelineActionText, { color: COLORS.error }]}>Reject</Text>
                                      </TouchableOpacity>
                                    </>
                                  )}
                                  {(isOwner || isPrivileged) && (
                                    <TouchableOpacity onPress={() => handleDeleteBooking(booking._id)}>
                                      <Text style={[styles.timelineActionText, { color: COLORS.gray }]}>Cancel</Text>
                                    </TouchableOpacity>
                                  )}
                                </View>
                             )}
                           </View>
                         );
                       })
                    ) : (
                       <View style={styles.timelineEmptySlot}>
                         <Text style={styles.timelineEmptyText}>Available Slot</Text>
                       </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : viewMode === 'week' ? (
          <View style={styles.weekContainer}>
            {getWeekDays(currentDate).map((day, dIdx) => {
              const dStr = getLocalDateString(day);
              const dayBookings = bookings.filter(b => b.date === dStr && b.status !== 'Cancelled' && b.status !== 'Rejected');
              const isToday = getLocalDateString(new Date()) === dStr;
              
              return (
                <View key={dIdx} style={[styles.weekDayCard, isToday && styles.weekDayCardToday]}>
                  <View style={styles.weekDayHeader}>
                    <Text style={[styles.weekDayName, isToday && styles.weekDayNameToday]}>
                      {day.toLocaleDateString('en-US', { weekday: 'short' })}
                    </Text>
                    <Text style={[styles.weekDayNum, isToday && styles.weekDayNumToday]}>
                      {day.getDate()}
                    </Text>
                  </View>
                  <View style={styles.weekDayContent}>
                    {dayBookings.length > 0 ? (
                      dayBookings.map(b => (
                        <View key={b._id} style={styles.weekBookingCard}>
                          <Text style={styles.weekBookingTitle} numberOfLines={1}>{b.title}</Text>
                          <Text style={styles.weekBookingTime}>{b.startTime} - {b.endTime}</Text>
                        </View>
                      ))
                    ) : (
                      <Text style={styles.weekEmptyText}>Free</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        ) : viewMode === 'month' ? (
          <View style={styles.monthContainer}>
            <View style={styles.monthDaysHeader}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(w => (
                <Text key={w} style={styles.monthDayHeaderText}>{w}</Text>
              ))}
            </View>
            <View style={styles.monthGrid}>
              {getMonthDays(currentDate).map((day, dIdx) => {
                const dStr = getLocalDateString(day);
                const dayBookings = bookings.filter(b => b.date === dStr && b.status !== 'Cancelled' && b.status !== 'Rejected');
                const isToday = getLocalDateString(new Date()) === dStr;
                const isCurrentMonth = day.getMonth() === currentDate.getMonth();

                return (
                  <TouchableOpacity 
                    key={dIdx} 
                    style={[
                      styles.monthCell, 
                      isToday && styles.monthCellToday,
                      !isCurrentMonth && styles.monthCellOther
                    ]}
                    onPress={() => {
                      setCurrentDate(day);
                      setViewMode('day');
                    }}
                  >
                    <Text style={[
                      styles.monthCellDate, 
                      isToday && styles.monthCellDateToday,
                      !isCurrentMonth && styles.monthCellDateOther
                    ]}>
                      {day.getDate()}
                    </Text>
                    {dayBookings.length > 0 && (
                      <View style={styles.monthCellBadge}>
                        <Text style={styles.monthCellBadgeText}>{dayBookings.length}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}
        <View style={{ height: 200 }} />
      </ScrollView>

      {/* FLOATING ACTION ACTION BAR */}
      <View style={styles.floatingActions}>
        {canBook && (
          <TouchableOpacity style={styles.reserveBtn} onPress={() => setBookingModalVisible(true)}>
            <Icon name="add-circle" size={20} color="#FFF" />
            <Text style={styles.reserveBtnText}>Book Room</Text>
          </TouchableOpacity>
        )}

        {isPrivileged && (
          <TouchableOpacity style={styles.blockBtnFloating} onPress={() => setBlockModalVisible(true)}>
            <Icon name="lock" size={20} color="#FFF" />
            <Text style={styles.blockBtnTextFloating}>Block Slot</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* BOOK ROOM MODAL */}
      <Modal visible={bookingModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Book Conference Room</Text>
            <Text style={styles.modalSub}>{selectedDate}</Text>

            <TextInput 
              style={styles.input} 
              placeholder="Booking Title / Event Name"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.timeRow}>
              <View style={styles.pickerBox}>
                <Text style={styles.pickerLabel}>Start Time</Text>
                <View style={styles.inputPicker}>
                  <Picker
                    selectedValue={startTime}
                    onValueChange={setStartTime}
                    style={{ color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {timeSlots.map(t => <Picker.Item key={t} label={t} value={t} />)}
                  </Picker>
                </View>
              </View>

              <View style={styles.pickerBox}>
                <Text style={styles.pickerLabel}>End Time</Text>
                <View style={styles.inputPicker}>
                  <Picker
                    selectedValue={endTime}
                    onValueChange={setEndTime}
                    style={{ color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {timeSlots.map(t => <Picker.Item key={t} label={t} value={t} />)}
                  </Picker>
                </View>
              </View>
            </View>

            <TextInput 
              style={[styles.input, { height: 80 }]} 
              placeholder="Reason for meeting (Optional)"
              placeholderTextColor="#64748B"
              multiline
              value={reason}
              onChangeText={setReason}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setBookingModalVisible(false); resetForm(); }}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={handleCreateBooking}>
                <Text style={styles.submitText}>Save Booking</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* BLOCK SLOT MODAL */}
      <Modal visible={blockModalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Block Conference Room</Text>
            <Text style={styles.modalSub}>{selectedDate}</Text>

            <TextInput 
              style={styles.input} 
              placeholder="Block Reason (e.g. Lunch Break, Maintenance)"
              placeholderTextColor="#64748B"
              value={title}
              onChangeText={setTitle}
            />

            <View style={styles.timeRow}>
              <View style={styles.pickerBox}>
                <Text style={styles.pickerLabel}>Start Time</Text>
                <View style={styles.inputPicker}>
                  <Picker
                    selectedValue={startTime}
                    onValueChange={setStartTime}
                    style={{ color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {timeSlots.map(t => <Picker.Item key={t} label={t} value={t} />)}
                  </Picker>
                </View>
              </View>

              <View style={styles.pickerBox}>
                <Text style={styles.pickerLabel}>End Time</Text>
                <View style={styles.inputPicker}>
                  <Picker
                    selectedValue={endTime}
                    onValueChange={setEndTime}
                    style={{ color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {timeSlots.map(t => <Picker.Item key={t} label={t} value={t} />)}
                  </Picker>
                </View>
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => { setBlockModalVisible(false); resetForm(); }}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: COLORS.blocked }]} onPress={handleBlockSlot}>
                <Text style={styles.submitText}>Block Slot</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* CONFLICT ALTERNATIVES MODAL */}
      <Modal visible={conflictModalVisible} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.conflictCard}>
            <Icon name="warning" size={48} color={COLORS.warning} />
            <Text style={styles.conflictTitle}>Time Slot Conflict!</Text>
            <Text style={styles.conflictMsg}>The room is already reserved. Below are available slots for {selectedDate}:</Text>

            <ScrollView style={{ maxHeight: 200, marginVertical: 12 }}>
              {conflictAlternatives.length === 0 ? (
                <Text style={styles.noAltText}>No slots available today.</Text>
              ) : (
                conflictAlternatives.map((alt, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.altSlot}
                    onPress={() => {
                      setStartTime(alt.start);
                      setEndTime(alt.end);
                      setConflictModalVisible(false);
                    }}
                  >
                    <Text style={styles.altText}>{alt.start} - {alt.end}</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>

            <TouchableOpacity 
              style={styles.conflictCloseBtn} 
              onPress={() => setConflictModalVisible(false)}
            >
              <Text style={styles.conflictCloseText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <CommonFooter 
        companyName="CALDIM ENGINEERING PVT LTD"
        marqueeText="Dashboard • Employee Portal • "
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  restrictedContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  restrictedTitle: {
    color: '#1e293b',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  restrictedMessage: {
    color: COLORS.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
  },
  backBtn: {
    backgroundColor: COLORS.info,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  backBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  infoCard: {
    backgroundColor: '#4F1A6F',
    margin: 12,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#4F1A6F',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  roomName: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  roomSpecs: {
    color: '#E2E8F0',
    fontSize: 12,
    marginBottom: 12,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFF',
    marginRight: 8,
  },
  statusText: {
    color: '#FFF',
    fontWeight: 'bold',
    fontSize: 12,
  },
  bannersWrapper: {
    height: 90,
    marginBottom: 16,
  },
  bannersScroll: {
    paddingHorizontal: 12,
  },
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 6,
    width: width * 0.75,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  bannerIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  bannerContent: {
    flex: 1,
  },
  bannerLabel: {
    fontSize: 9,
    fontWeight: 'bold',
    color: COLORS.textMuted,
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 2,
  },
  bannerSub: {
    fontSize: 11,
    color: COLORS.gray,
    fontWeight: '600',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  pulseDotLive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 4,
  },
  liveText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: COLORS.textMuted,
  },
  navContainer: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  viewModeToggle: {
    flexDirection: 'row',
    backgroundColor: '#e2e8f0',
    borderRadius: 8,
    padding: 4,
    marginBottom: 12,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 6,
  },
  activeToggleBtn: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  toggleBtnText: {
    color: COLORS.textMuted,
    fontWeight: 'bold',
    fontSize: 13,
  },
  activeToggleBtnText: {
    color: COLORS.secondary,
  },
  dateNav: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  navArrowBtn: {
    padding: 8,
    backgroundColor: '#ffffff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  navDateText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  timelineContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  timelineRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    minHeight: 80,
  },
  timeLabelContainer: {
    width: 70,
    borderRightWidth: 1,
    borderRightColor: '#f1f5f9',
    alignItems: 'center',
    paddingTop: 12,
  },
  timeLabelText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: 'bold',
  },
  timelineContent: {
    flex: 1,
    padding: 8,
  },
  timelineCard: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  timelineTime: {
    fontSize: 12,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 2,
  },
  timelineUser: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  timelineActions: {
    flexDirection: 'row',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  timelineActionText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 16,
  },
  statusBadgeTimeline: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  timelineEmptySlot: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  timelineEmptyText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontStyle: 'italic',
  },
  content: {
    flex: 1,
    paddingHorizontal: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: COLORS.textMuted,
    marginTop: 10,
    textAlign: 'center',
  },
  bookingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  statusBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  weekContainer: {
    paddingHorizontal: 8,
  },
  weekDayCard: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
    minHeight: 80,
    overflow: 'hidden',
  },
  weekDayCardToday: {
    borderColor: '#818cf8',
    borderLeftWidth: 4,
  },
  weekDayHeader: {
    width: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#f8fafc',
    borderRightWidth: 1,
    borderRightColor: '#e2e8f0',
  },
  weekDayName: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
  },
  weekDayNameToday: {
    color: '#6366f1',
  },
  weekDayNum: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1e293b',
  },
  weekDayNumToday: {
    color: '#4f46e5',
  },
  weekDayContent: {
    flex: 1,
    padding: 10,
    justifyContent: 'center',
  },
  weekEmptyText: {
    color: '#cbd5e1',
    fontSize: 12,
    fontStyle: 'italic',
  },
  weekBookingCard: {
    backgroundColor: '#f1f5f9',
    borderRadius: 6,
    padding: 6,
    marginBottom: 6,
  },
  weekBookingTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#334155',
  },
  weekBookingTime: {
    fontSize: 10,
    color: COLORS.gray,
    marginTop: 2,
  },
  monthContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginHorizontal: 12,
    padding: 10,
  },
  monthDaysHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthDayHeaderText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: 'bold',
    color: '#4f46e5',
    textTransform: 'uppercase',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthCell: {
    width: '14.28%',
    aspectRatio: 1,
    borderWidth: 0.5,
    borderColor: '#f1f5f9',
    alignItems: 'center',
    paddingTop: 6,
  },
  monthCellToday: {
    backgroundColor: '#e0e7ff',
    borderColor: '#c7d2fe',
    borderRadius: 8,
  },
  monthCellOther: {
    opacity: 0.4,
  },
  monthCellDate: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  monthCellDateToday: {
    color: '#4f46e5',
  },
  monthCellDateOther: {
    color: '#94a3b8',
  },
  monthCellBadge: {
    backgroundColor: '#8b5cf6',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginTop: 4,
  },
  monthCellBadgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: 'bold',
  },
  floatingActions: {
    position: 'absolute',
    bottom: 140,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-around',
    zIndex: 99,
    elevation: 5,
  },
  reserveBtn: {
    backgroundColor: COLORS.success,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  reserveBtnText: {
    color: '#FFF',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  blockBtnFloating: {
    backgroundColor: COLORS.blocked,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 5,
  },
  blockBtnTextFloating: {
    color: '#FFF',
    fontWeight: 'bold',
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    width: '90%',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  modalTitle: {
    color: '#1e293b',
    fontSize: 18,
    fontWeight: 'bold',
  },
  modalSub: {
    color: COLORS.secondary,
    fontSize: 12,
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    color: '#0f172a',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#cbd5e1',
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerBox: {
    width: '48%',
  },
  pickerLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginBottom: 4,
  },
  inputPicker: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    overflow: 'hidden',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginRight: 8,
  },
  cancelText: {
    color: COLORS.textMuted,
    fontWeight: 'bold',
  },
  submitBtn: {
    backgroundColor: COLORS.secondary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  submitText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
  conflictCard: {
    backgroundColor: '#ffffff',
    width: '85%',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.warning,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 10,
  },
  conflictTitle: {
    color: '#1e293b',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 10,
  },
  conflictMsg: {
    color: COLORS.textMuted,
    textAlign: 'center',
    marginVertical: 8,
    fontSize: 13,
  },
  altSlot: {
    backgroundColor: '#f1f5f9',
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    width: 200,
    alignItems: 'center',
  },
  altText: {
    color: COLORS.secondary,
    fontWeight: 'bold',
  },
  noAltText: {
    color: COLORS.error,
    fontSize: 13,
  },
  conflictCloseBtn: {
    marginTop: 16,
    backgroundColor: COLORS.gray,
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: 8,
  },
  conflictCloseText: {
    color: '#FFF',
    fontWeight: 'bold',
  },
});
