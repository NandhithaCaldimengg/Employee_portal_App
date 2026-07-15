import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  FlatList,
  Modal,
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Picker } from '@react-native-picker/picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supportAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';

const STATUS_FILTERS = [
  { label: 'All Statuses', value: '' },
  { label: 'Open', value: 'Open' },
  { label: 'Resolved', value: 'Resolved' },
  { label: 'Closed', value: 'Closed' },
  { label: 'Reopened', value: 'Reopened' },
];

const PRIORITY_FILTERS = [
  { label: 'All Priorities', value: '' },
  { label: 'Critical', value: 'Critical' },
  { label: 'High', value: 'High' },
  { label: 'Medium', value: 'Medium' },
  { label: 'Low', value: 'Low' },
];

const SupportQueueScreen = () => {
  const navigation = useNavigation() as any;
  const route = useRoute() as any;

  const [tickets, setTickets] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);

  // Handle incoming filters from dashboard
  useEffect(() => {
    const dashboardFilter = route.params?.filter;
    if (dashboardFilter) {
      if (dashboardFilter === 'HighPriority') {
        setPriorityFilter('High'); // default to High when clicked from HighPriority
        setStatusFilter('');
      } else if (dashboardFilter === 'all') {
        setStatusFilter('');
        setPriorityFilter('');
      } else {
        setStatusFilter(dashboardFilter);
        setPriorityFilter('');
      }
    }
  }, [route.params?.filter]);

  const fetchTickets = async () => {
    try {
      const { default: AsyncStorage } = await import('@react-native-async-storage/async-storage');
      const userStr = await AsyncStorage.getItem('user');
      let role = '';
      if (userStr) {
        const u = JSON.parse(userStr);
        role = u.role || '';
      }
      
      let res;
      if (role === 'admin' || role === 'hr') {
        res = await supportAPI.getAllTickets();
      } else {
        res = await supportAPI.getMyTickets();
      }
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Error fetching tickets for queue:', err);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTickets();
  };

  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Open':
        return { bg: '#eff6ff', text: '#2563eb' };
      case 'Resolved':
        return { bg: '#d1fae5', text: '#059669' };
      case 'Closed':
        return { bg: '#f1f5f9', text: '#475569' };
      case 'Reopened':
        return { bg: '#f5f3ff', text: '#7c3aed' };
      default:
        return { bg: '#f8fafc', text: '#64748b' };
    }
  };

  const getPriorityStyle = (priority: string) => {
    switch (priority) {
      case 'Critical':
        return { bg: '#fee2e2', text: '#ef4444' };
      case 'High':
        return { bg: '#ffedd5', text: '#f97316' };
      case 'Medium':
        return { bg: '#fef3c7', text: '#d97706' };
      case 'Low':
        return { bg: '#eff6ff', text: '#3b82f6' };
      default:
        return { bg: '#f1f5f9', text: '#64748b' };
    }
  };

  const filteredTickets = tickets.filter(t => {
    const empName = typeof t.employeeId === 'object' && t.employeeId ? t.employeeId.name : '';
    const empIdStr = typeof t.employeeId === 'object' && t.employeeId ? t.employeeId.employeeId : (t.employeeId || '');

    const matchesSearch = 
      t.subject?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.ticketId?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      empName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      empIdStr?.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = !statusFilter || t.status === statusFilter;
    
    let matchesPriority = true;
    if (priorityFilter === 'High') {
      matchesPriority = t.priority === 'High' || t.priority === 'Critical';
    } else if (priorityFilter) {
      matchesPriority = t.priority === priorityFilter;
    }

    return matchesSearch && matchesStatus && matchesPriority;
  });

  const clearFilters = () => {
    setSearchQuery('');
    setStatusFilter('');
    setPriorityFilter('');
  };

  const hasActiveFilters = searchQuery !== '' || statusFilter !== '' || priorityFilter !== '';

  const stats = {
    total: tickets.length,
    open: tickets.filter(t => t.status === 'Open' || t.status === 'Reopened').length,
    resolved: tickets.filter(t => t.status === 'Resolved' || t.status === 'Closed').length,
    inProgress: tickets.filter(t => t.status === 'In Review' || t.status === 'Assigned').length,
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f8fafc' }}>
      <CommonHeader 
        title="My Tickets" 
        showBack={true}
        bottomComponent={
          <View style={{ paddingHorizontal: 0 }}>
            <Text style={[styles.headerSubtitle, { color: '#e2e8f0', marginTop: 4 }]}>Track and manage your reported issues.</Text>
          </View>
        }
      />
      <View style={styles.container}>

        {/* Stats Section */}
        <View style={styles.statsContainer}>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#ffffff', borderColor: '#e2e8f0' }]}>
              <Text style={styles.statLabel}>Total Tickets</Text>
              <Text style={[styles.statValue, { color: '#0f172a' }]}>{stats.total}</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#f0f9ff', borderColor: '#bae6fd' }]}>
              <Text style={[styles.statLabel, { color: '#0284c7' }]}>Open Issues</Text>
              <Text style={[styles.statValue, { color: '#0369a1' }]}>{stats.open}</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, { backgroundColor: '#f0fdf4', borderColor: '#bbf7d0' }]}>
              <Text style={[styles.statLabel, { color: '#16a34a' }]}>Resolved</Text>
              <Text style={[styles.statValue, { color: '#15803d' }]}>{stats.resolved}</Text>
            </View>
            <View style={[styles.statCard, { backgroundColor: '#fff7ed', borderColor: '#fed7aa' }]}>
              <Text style={[styles.statLabel, { color: '#ea580c' }]}>In Progress</Text>
              <Text style={[styles.statValue, { color: '#c2410c' }]}>{stats.inProgress}</Text>
            </View>
          </View>
        </View>

      {/* Search and Filter Bar */}
      <View style={{ paddingHorizontal: 16, marginBottom: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', paddingHorizontal: 12, marginRight: 12 }}>
            <MaterialCommunityIcons name="magnify" size={20} color="#94a3b8" />
            <TextInput
              style={{ flex: 1, height: 40, marginLeft: 8, color: '#0f172a' }}
              placeholder="Search by ID, Subject..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            {searchQuery !== '' && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <MaterialCommunityIcons name="close-circle" size={18} color="#94a3b8" />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#ffffff', paddingHorizontal: 12, height: 40, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0' }}
            onPress={() => setShowFilterModal(true)}
          >
            <MaterialCommunityIcons name="filter-variant" size={20} color="#4F1A6F" />
            <Text style={{ marginLeft: 8, fontSize: 14, fontWeight: '500', color: '#0f172a' }}>Filter</Text>
          </TouchableOpacity>
        </View>

        {hasActiveFilters && (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 14, color: '#64748b' }}>
              Found {filteredTickets.length} ticket{filteredTickets.length !== 1 ? 's' : ''}
            </Text>
            <TouchableOpacity onPress={clearFilters} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <MaterialCommunityIcons name="filter-remove-outline" size={16} color="#ef4444" />
              <Text style={{ color: '#ef4444', fontSize: 13, marginLeft: 4 }}>Clear Filters</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#ffffff', borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingBottom: 15 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <MaterialCommunityIcons name="filter-variant" size={24} color="#0f172a" />
                <Text style={{ fontSize: 18, fontWeight: '600', color: '#0f172a', marginLeft: 10 }}>Filter Tickets</Text>
              </View>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <MaterialCommunityIcons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#64748b', marginBottom: 8 }}>Status</Text>
                <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, backgroundColor: '#f8fafc' }}>
                  <Picker
                    selectedValue={statusFilter}
                    onValueChange={(value) => setStatusFilter(value)}
                    style={{ height: 50, color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {STATUS_FILTERS.map(f => (
                      <Picker.Item key={f.label} label={f.label} value={f.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ marginBottom: 16 }}>
                <Text style={{ fontSize: 14, fontWeight: '500', color: '#64748b', marginBottom: 8 }}>Priority</Text>
                <View style={{ borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, backgroundColor: '#f8fafc' }}>
                  <Picker
                    selectedValue={priorityFilter}
                    onValueChange={(value) => setPriorityFilter(value)}
                    style={{ height: 50, color: '#0f172a' }}
                    dropdownIconColor="#4F1A6F"
                  >
                    {PRIORITY_FILTERS.map(f => (
                      <Picker.Item key={f.label} label={f.label} value={f.value} />
                    ))}
                  </Picker>
                </View>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, marginBottom: 20 }}>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e2e8f0', marginRight: 8, alignItems: 'center' }}
                  onPress={clearFilters}
                >
                  <Text style={{ color: '#0f172a', fontWeight: '600', fontSize: 14 }}>Reset Filter</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 8, backgroundColor: '#4F1A6F', marginLeft: 8, alignItems: 'center' }}
                  onPress={() => setShowFilterModal(false)}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '600', fontSize: 14 }}>Apply</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Main List */}
      {isLoading && !refreshing ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4F1A6F" />
        </View>
      ) : (
        <FlatList
          data={filteredTickets}
          keyExtractor={item => item._id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#4F1A6F']} />
          }
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="ticket-outline" size={64} color="#cbd5e1" />
              <Text style={styles.emptyTitle}>No tickets matches your filters</Text>
              <Text style={styles.emptySub}>Try searching or changing status/priority filters.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const statusStyle = getStatusStyle(item.status);
            return (
              <TouchableOpacity 
                style={styles.ticketCard}
                onPress={() => navigation.navigate('TicketDetails', { ticketId: item._id })}
              >
                <View style={styles.ticketIconContainer}>
                  <MaterialCommunityIcons name="clock-outline" size={24} color="#f97316" />
                </View>

                <View style={styles.ticketMainContent}>
                  <View style={styles.cardHeader}>
                    <View style={styles.ticketIdAndStatus}>
                      <Text style={styles.ticketId}>{item.ticketId || 'N/A'}</Text>
                      <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                        <Text style={[styles.badgeText, { color: statusStyle.text }]}>
                          {item.status?.toUpperCase()}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <Text style={styles.subjectText} numberOfLines={1}>
                    {item.subject}
                  </Text>

                  <View style={styles.ticketCategoryRow}>
                    <MaterialCommunityIcons name="filter-outline" size={14} color="#64748b" />
                    <Text style={styles.categoryText} numberOfLines={1}>
                      {item.category || 'Support'} • Raised on {new Date(item.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                </View>

                <View style={styles.ticketRightEnd}>
                  <View style={styles.lastUpdateContainer}>
                    <Text style={styles.lastUpdateLabel}>LAST UPDATE</Text>
                    <Text style={styles.lastUpdateDate}>
                      {new Date(item.updatedAt || item.createdAt).toLocaleDateString()}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#cbd5e1" />
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
    <CommonFooter 
      companyName="CALDIM ENGINEERING PVT LTD"
      marqueeText="Dashboard • Employee Portal • "
    />
  </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 20,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  filterSection: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    padding: 0,
  },
  clearSearchIcon: {
    marginLeft: 8,
  },
  pickersRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  pickerContainer: {
    flex: 1,
  },
  pickerLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#64748b',
    marginBottom: 4,
  },
  pickerWrapper: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    minHeight: 55,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  picker: {
    color: '#0f172a',
    backgroundColor: 'transparent',
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  resultsCount: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  clearBtnText: {
    fontSize: 12,
    color: '#ef4444',
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  ticketCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  ticketId: {
    fontSize: 12,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  cardBadges: {
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  subjectText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 10,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginBottom: 10,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  employeeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    marginRight: 10,
  },
  employeeName: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  ticketDate: {
    fontSize: 11,
    color: '#94a3b8',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#475569',
    marginTop: 16,
  },
  emptySub: {
    fontSize: 13,
    color: '#94a3b8',
    marginTop: 4,
    textAlign: 'center',
  },
  statsContainer: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    paddingTop: 8,
    gap: 12,
    backgroundColor: '#fff',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    height: 70,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  ticketIconContainer: {
    backgroundColor: '#fff7ed',
    borderRadius: 8,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  ticketMainContent: {
    flex: 1,
    marginRight: 8,
  },
  ticketIdAndStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketCategoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  categoryText: {
    fontSize: 12,
    color: '#64748b',
    flex: 1,
  },
  ticketRightEnd: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexDirection: 'row',
    width: 80,
  },
  lastUpdateContainer: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    marginRight: 4,
  },
  lastUpdateLabel: {
    fontSize: 9,
    color: '#94a3b8',
    fontWeight: '700',
    marginBottom: 2,
  },
  lastUpdateDate: {
    fontSize: 11,
    fontWeight: '600',
    color: '#475569',
  },
});

export default SupportQueueScreen;
