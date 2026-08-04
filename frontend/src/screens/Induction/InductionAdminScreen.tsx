import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { inductionService } from '../../services/inductionService';
import CommonHeader from '../../components/CommonHeader';
import { SPACING, FONT_SIZE, BORDER_RADIUS } from '../../utils/responsive';

const InductionAdminScreen = () => {
  const [activeTab, setActiveTab] = useState('documents');
  const [documents, setDocuments] = useState<any[]>([]);
  const [allProgress, setAllProgress] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [assessment, setAssessment] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [docsRes, progRes, quizRes] = await Promise.all([
        inductionService.getDocuments(),
        inductionService.getAllProgress(),
        inductionService.getAssessment()
      ]);
      setDocuments(docsRes.data || []);
      setAllProgress(progRes.data || []);
      setAssessment(quizRes.data);
    } catch (error) {
      console.error("Failed to load admin induction data:", error);
      Alert.alert("Error", "Could not load induction data.");
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { key: 'documents', label: 'Documents', icon: 'file-document-multiple' },
    { key: 'progress', label: 'User Progress', icon: 'chart-box' },
    { key: 'assessment', label: 'Assessment', icon: 'format-list-checks' },
  ];

  const renderTabs = () => (
    <View style={styles.tabContainer}>
      {tabs.map(tab => (
        <TouchableOpacity
          key={tab.key}
          style={[styles.tabButton, activeTab === tab.key && styles.activeTabButton]}
          onPress={() => setActiveTab(tab.key)}
        >
          <Icon name={tab.icon} size={20} color={activeTab === tab.key ? '#fff' : '#64748b'} />
          <Text style={[styles.tabText, activeTab === tab.key && styles.activeTabText]}>
            {tab.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  const renderDocuments = () => (
    <View style={styles.contentSection}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Manage Documents</Text>
        <TouchableOpacity style={styles.addBtn}>
          <Icon name="plus" size={20} color="#fff" />
          <Text style={styles.addBtnText}>Add Document</Text>
        </TouchableOpacity>
      </View>
      {documents.length === 0 ? (
        <Text style={styles.emptyText}>No documents found.</Text>
      ) : (
        documents.map((doc, index) => (
          <View key={index} style={styles.card}>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{doc.title}</Text>
              <Text style={styles.cardSub}>{doc.subCategory || 'General'}</Text>
            </View>
            <TouchableOpacity style={styles.iconBtn}>
              <Icon name="delete" size={20} color="#ef4444" />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );

  const renderProgress = () => {
    const totalJoiners = allProgress.length;
    const completedInductions = allProgress.filter(p => p.progressPercentage === 100 || p.status === 'Completed').length;
    const pendingInductions = totalJoiners - completedInductions;
    const avgCompletion = totalJoiners > 0 
      ? Math.round(allProgress.reduce((sum, p) => sum + (p.progressPercentage || 0), 0) / totalJoiners) 
      : 0;

    const filteredProgress = allProgress.filter(prog => {
      const term = searchQuery.toLowerCase();
      const name = (prog.employeeName || prog.userId?.name || '').toLowerCase();
      const id = (prog.employeeId || prog.userId?.employeeId || '').toLowerCase();
      const dept = (prog.department || '').toLowerCase();
      return name.includes(term) || id.includes(term) || dept.includes(term);
    });

    return (
      <View style={styles.contentSection}>
        <Text style={styles.sectionTitle}>Employee Progress</Text>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#eff6ff' }]}>
              <Icon name="account-group-outline" size={24} color="#3b82f6" />
            </View>
            <View>
              <Text style={styles.statLabel}>TOTAL NEW JOINERS</Text>
              <Text style={styles.statValue}>{totalJoiners}</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#f0fdf4' }]}>
              <Icon name="check-circle-outline" size={24} color="#22c55e" />
            </View>
            <View>
              <Text style={styles.statLabel}>COMPLETED INDUCTIONS</Text>
              <Text style={styles.statValue}>{completedInductions}</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#fffbeb' }]}>
              <Icon name="clock-outline" size={24} color="#f59e0b" />
            </View>
            <View>
              <Text style={styles.statLabel}>PENDING INDUCTIONS</Text>
              <Text style={styles.statValue}>{pendingInductions}</Text>
            </View>
          </View>
          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: '#f5f3ff' }]}>
              <Icon name="ribbon" size={24} color="#8b5cf6" />
            </View>
            <View>
              <Text style={styles.statLabel}>AVG COMPLETION %</Text>
              <Text style={styles.statValue}>{avgCompletion}%</Text>
            </View>
          </View>
        </ScrollView>

        <View style={styles.actionRow}>
          <View style={styles.searchContainer}>
            <Icon name="magnify" size={20} color="#94a3b8" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search employee or dept..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#94a3b8"
            />
          </View>
          <View style={styles.exportButtons}>
            <TouchableOpacity style={styles.exportBtn}>
              <Icon name="file-excel" size={16} color="#fff" />
              <Text style={styles.exportBtnText}>Export Excel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.exportBtn}>
              <Icon name="file-pdf-box" size={16} color="#fff" />
              <Text style={styles.exportBtnText}>Export PDF</Text>
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={true}>
          <View style={styles.tableContainer}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableHeaderText, styles.colEmployee]}>EMPLOYEE NAME / EMPLOYEE ID</Text>
              <Text style={[styles.tableHeaderText, styles.colLocation]}>LOCATIONS</Text>
              <Text style={[styles.tableHeaderText, styles.colDivision]}>DIVISIONS</Text>
              <Text style={[styles.tableHeaderText, styles.colProgress]}>PROGRESS</Text>
              <Text style={[styles.tableHeaderText, styles.colQuiz]}>QUIZ STATUS</Text>
              <Text style={[styles.tableHeaderText, styles.colHR]}>HR VERIFICATION</Text>
              <Text style={[styles.tableHeaderText, styles.colActions]}>ACTIONS</Text>
            </View>

            {filteredProgress.length === 0 ? (
              <Text style={styles.emptyText}>No progress records found.</Text>
            ) : (
              filteredProgress.map((prog, index) => {
                const name = prog.employeeName || prog.userId?.name || 'Unknown User';
                const empId = prog.employeeId || prog.userId?.employeeId || 'N/A';
                const email = prog.email || prog.userId?.email || 'N/A';
                const progressVal = prog.progressPercentage || 0;
                const quizStatus = prog.assessmentAttempts?.length > 0 && prog.assessmentAttempts[prog.assessmentAttempts.length - 1].passed ? 'Passed' : 'Pending';
                
                return (
                  <View key={index} style={styles.tableRow}>
                    <View style={styles.colEmployee}>
                      <Text style={styles.empName}>{name}</Text>
                      <Text style={styles.empIdEmail}>ID: {empId} • {email}</Text>
                    </View>
                    <View style={styles.colLocation}>
                      <Text style={styles.cellText}>{prog.location || 'Hosur'}</Text>
                    </View>
                    <View style={styles.colDivision}>
                      <Text style={styles.cellText}>{prog.division || 'N/A'}</Text>
                    </View>
                    <View style={styles.colProgress}>
                      <View style={styles.progressBarBg}>
                        <View style={[styles.progressBarFill, { width: `${progressVal}%` }]} />
                      </View>
                      <Text style={styles.progressText}>{progressVal}%</Text>
                    </View>
                    <View style={styles.colQuiz}>
                      <Text style={[styles.quizText, quizStatus === 'Passed' ? styles.quizPassed : styles.quizPending]}>{quizStatus}</Text>
                    </View>
                    <View style={styles.colHR}>
                      <Text style={[styles.hrText, prog.hrVerified ? styles.hrVerified : styles.hrPending]}>
                        {prog.hrVerified ? 'Verified' : 'Pending Review'}
                      </Text>
                    </View>
                    <View style={styles.colActions}>
                      <TouchableOpacity style={styles.verifyBtn} onPress={() => {
                        inductionService.verifyProgress(prog.userId._id || prog.userId).then(() => fetchData());
                      }}>
                        <Text style={styles.verifyBtnText}>Verify</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.remindBtn} onPress={() => {
                        inductionService.sendReminder(prog.userId._id || prog.userId).then(() => Alert.alert("Success", "Reminder sent!"));
                      }}>
                        <Icon name="bell-ring-outline" size={14} color="#fff" />
                        <Text style={styles.remindBtnText}>Remind</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </View>
        </ScrollView>
      </View>
    );
  };

  const renderAssessment = () => (
    <View style={styles.contentSection}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Manage Assessment</Text>
      </View>
      {!assessment || !assessment.questions ? (
        <Text style={styles.emptyText}>No assessment configured.</Text>
      ) : (
        assessment.questions.map((q: any, i: number) => (
          <View key={i} style={styles.quizCard}>
            <Text style={styles.quizQuestion}>Q{i + 1}: {q.question}</Text>
            <Text style={styles.quizAnswer}>Answer: {q.correctAnswer}</Text>
          </View>
        ))
      )}
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <CommonHeader title="Induction Admin" />
      <View style={styles.container}>
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            {renderTabs()}
            <ScrollView style={styles.contentContainer}>
              {activeTab === 'documents' && renderDocuments()}
              {activeTab === 'progress' && renderProgress()}
              {activeTab === 'assessment' && renderAssessment()}
            </ScrollView>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },
  activeTabButton: { backgroundColor: '#3b82f6' },
  tabText: { marginLeft: 4, color: '#64748b', fontWeight: '500', fontSize: FONT_SIZE.sm },
  activeTabText: { color: '#fff' },
  contentContainer: { flex: 1, padding: SPACING.md },
  contentSection: { paddingBottom: SPACING.xl },
  statsContainer: { flexDirection: 'row', marginBottom: SPACING.lg, marginTop: SPACING.md },
  statCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0', marginRight: SPACING.md, minWidth: 200 },
  statIconContainer: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: SPACING.md },
  statLabel: { fontSize: 10, fontWeight: '700', color: '#94a3b8', marginBottom: 4, textTransform: 'uppercase' },
  statValue: { fontSize: 20, fontWeight: '800', color: '#0f172a' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONT_SIZE.lg, fontWeight: '700', color: '#0f172a' },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#3b82f6', paddingHorizontal: SPACING.md, paddingVertical: 6, borderRadius: BORDER_RADIUS.md },
  addBtnText: { color: '#fff', fontSize: FONT_SIZE.sm, fontWeight: '500', marginLeft: 4 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, marginBottom: SPACING.sm, borderWidth: 1, borderColor: '#e2e8f0' },
  cardInfo: { flex: 1 },
  cardTitle: { fontSize: FONT_SIZE.md, fontWeight: '600', color: '#1e293b' },
  cardSub: { fontSize: FONT_SIZE.xs, color: '#64748b', marginTop: 2 },
  iconBtn: { padding: 4 },
  emptyText: { textAlign: 'center', color: '#64748b', marginTop: SPACING.xl },
  badge: { backgroundColor: '#e0f2fe', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: '#0369a1', fontSize: FONT_SIZE.xs, fontWeight: '600' },
  quizCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, marginBottom: SPACING.sm, borderWidth: 1, borderColor: '#e2e8f0' },
  quizQuestion: { fontSize: FONT_SIZE.sm, fontWeight: '600', color: '#1e293b', marginBottom: 4 },
  quizAnswer: { fontSize: FONT_SIZE.xs, color: '#10b981' },
  
  actionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md, marginTop: SPACING.md, flexWrap: 'wrap', gap: SPACING.sm },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, paddingHorizontal: SPACING.sm, width: 250, height: 40 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 13, color: '#334155' },
  exportButtons: { flexDirection: 'row', gap: 8 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e1b4b', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 6, marginLeft: 8 },
  exportBtnText: { color: '#fff', fontSize: 12, fontWeight: '600', marginLeft: 6 },
  
  tableContainer: { backgroundColor: '#fff', borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0', overflow: 'hidden' },
  tableHeader: { flexDirection: 'row', backgroundColor: '#1e1b4b', paddingVertical: 12, paddingHorizontal: SPACING.md },
  tableHeaderText: { color: '#fff', fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  tableRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingVertical: SPACING.md, paddingHorizontal: SPACING.md },
  
  colEmployee: { width: 220, marginRight: SPACING.md },
  colLocation: { width: 100, marginRight: SPACING.md },
  colDivision: { width: 120, marginRight: SPACING.md },
  colProgress: { width: 150, marginRight: SPACING.md, flexDirection: 'row', alignItems: 'center' },
  colQuiz: { width: 100, marginRight: SPACING.md },
  colHR: { width: 120, marginRight: SPACING.md },
  colActions: { width: 180, flexDirection: 'row', alignItems: 'center' },
  
  empName: { fontSize: 13, fontWeight: '700', color: '#1e293b', textTransform: 'uppercase' },
  empIdEmail: { fontSize: 11, color: '#94a3b8', marginTop: 2 },
  cellText: { fontSize: 13, color: '#334155' },
  
  progressBarBg: { flex: 1, height: 6, backgroundColor: '#e2e8f0', borderRadius: 3, marginRight: 8 },
  progressBarFill: { height: 6, backgroundColor: '#4f46e5', borderRadius: 3 },
  progressText: { fontSize: 12, fontWeight: '600', color: '#334155', width: 35 },
  
  quizText: { fontSize: 12, fontWeight: '600', backgroundColor: '#fef3c7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, overflow: 'hidden' },
  quizPassed: { color: '#10b981', backgroundColor: '#d1fae5' },
  quizPending: { color: '#f59e0b', backgroundColor: '#fef3c7' },
  
  hrText: { fontSize: 12, fontWeight: '500' },
  hrVerified: { color: '#10b981' },
  hrPending: { color: '#94a3b8' },
  
  verifyBtn: { backgroundColor: '#1e1b4b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginRight: 8 },
  verifyBtnText: { color: '#fff', fontSize: 11, fontWeight: '600' },
  remindBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#1e1b4b', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  remindBtnText: { color: '#fff', fontSize: 11, fontWeight: '600', marginLeft: 4 },
});

export default InductionAdminScreen;
