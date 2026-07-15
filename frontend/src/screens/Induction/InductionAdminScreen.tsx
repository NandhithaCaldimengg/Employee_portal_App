import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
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

  const renderProgress = () => (
    <View style={styles.contentSection}>
      <Text style={styles.sectionTitle}>Employee Progress</Text>
      {allProgress.length === 0 ? (
        <Text style={styles.emptyText}>No progress records found.</Text>
      ) : (
        allProgress.map((prog, index) => (
          <View key={index} style={styles.card}>
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle}>{prog.userId?.name || 'Unknown User'}</Text>
              <Text style={styles.cardSub}>Status: {prog.status}</Text>
            </View>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{prog.completionPercentage}%</Text>
            </View>
          </View>
        ))
      )}
    </View>
  );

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
});

export default InductionAdminScreen;
