import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  TextInput,
  Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { inductionService, BASE_URL } from '../../services/inductionService';
import { policyAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';
import { SPACING, FONT_SIZE, BORDER_RADIUS } from '../../utils/responsive';

const InductionPortalScreen = () => {
  const navigation = useNavigation();
  
  const [activeTab, setActiveTab] = useState('welcome');
  const [progress, setProgress] = useState<any>(null);
  const [documents, setDocuments] = useState<any[]>([]);
  const [assessment, setAssessment] = useState<any>(null);
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Quiz
  const [quizAnswers, setQuizAnswers] = useState<any>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);

  // Preview
  const [previewDoc, setPreviewDoc] = useState<any>(null);

  // Feedback
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [suggestions, setSuggestions] = useState('');
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [progRes, docsRes, quizRes, cfgRes, polRes] = await Promise.all([
        inductionService.getMyProgress(),
        inductionService.getDocuments(),
        inductionService.getAssessment(),
        inductionService.getConfig(),
        policyAPI.list().catch(() => ({ data: [] }))
      ]);
      
      setProgress(progRes.data);
      const portalPolicies = (Array.isArray(polRes.data) ? polRes.data : []).map((p: any) => ({
        _id: p._id,
        title: p.title,
        category: 'policy',
        subCategory: 'Policy Portal',
        description: p.content ? p.content.replace(/<[^>]*>?/gm, '').replace(/#/g, '').slice(0, 130) + '...' : 'Official company policy from Policy Portal.',
        content: p.content,
        fileUrl: p.fileUrl,
        isMandatory: true
      }));
      
      const allDocs = [...(docsRes.data || []), ...portalPolicies];
      setDocuments(allDocs);
      setAssessment(quizRes.data);
      setConfig(cfgRes.data);

      if (progRes.data && progRes.data.feedback && progRes.data.feedback.submittedAt) {
        setRating(progRes.data.feedback.rating || 5);
        setComments(progRes.data.feedback.comments || '');
        setSuggestions(progRes.data.feedback.suggestions || '');
        setFeedbackSubmitted(true);
      }
    } catch (error) {
      console.error("Failed to load induction data:", error);
      Alert.alert("Error", "Could not load induction data.");
    } finally {
      setLoading(false);
    }
  };

  const handleDocumentOpen = async (doc: any) => {
    try {
      if (!progress?.actions?.some((a: any) => a.actionType === 'document_view' && a.documentId === doc._id)) {
         await inductionService.recordAction('document_view', { documentId: doc._id });
         inductionService.getMyProgress().then(res => setProgress(res.data));
      }
      
      let url = doc.fileUrl || doc.link;
      if (url) {
        if (url.startsWith('/uploads')) {
          url = `${BASE_URL}${url}`;
        }
        Linking.openURL(url);
      } else if (doc.content) {
        setPreviewDoc(doc);
      } else {
        Alert.alert("Notice", "This document has no content or file attached.");
      }
    } catch (e) {
      console.error("Error opening document", e);
    }
  };

  const submitQuiz = async () => {
    if (!assessment || !assessment.questions) return;
    
    let score = 0;
    assessment.questions.forEach((q: any, i: number) => {
      if (quizAnswers[i] === q.correctAnswer || quizAnswers[i] === q.correctOptionIndex) score++;
    });
    
    const percentage = (score / assessment.questions.length) * 100;
    const passed = percentage >= (assessment.passingScore || 80);
    
    setQuizScore(percentage);
    setQuizSubmitted(true);
    
    if (passed) {
      try {
        await inductionService.recordAction('assessment_passed', { score: percentage });
        inductionService.getMyProgress().then(res => setProgress(res.data));
        Alert.alert("Congratulations!", "You have passed the assessment.");
      } catch (e) {
        console.error("Error saving assessment result", e);
      }
    } else {
      Alert.alert("Keep Trying", "You did not meet the passing score. Please review the material and try again.");
    }
  };

  const submitFeedbackHandler = async () => {
    try {
      await inductionService.recordAction('submit_feedback', {
        feedback: { rating, comments, suggestions }
      });
      setFeedbackSubmitted(true);
      Alert.alert("Success", "Thank you for your feedback!");
    } catch (e) {
      console.error("Error submitting feedback", e);
      Alert.alert("Error", "Could not submit feedback.");
    }
  };

  const handleAcknowledge = async (policyName: string) => {
    try {
      await inductionService.recordAction('acknowledge', { policyName });
      inductionService.getMyProgress().then(res => setProgress(res.data));
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Could not submit acknowledgement.");
    }
  };

  const tabs = [
    { key: 'welcome', label: 'Welcome', icon: 'hand-wave' },
    { key: 'overview', label: 'Company Overview', icon: 'domain' },
    { key: 'policies', label: 'Company Policies', icon: 'shield-check' },
    { key: 'handbook', label: 'Employee Handbook', icon: 'book-open-page-variant' },
    { key: 'knowledge', label: 'Knowledge Sharing', icon: 'account-group' },
    { key: 'training', label: 'Mandatory Training', icon: 'video' },
    { key: 'assessment', label: 'Assessment', icon: 'clipboard-check' },
    { key: 'acknowledgement', label: 'Acknowledgement', icon: 'check-decagram' },
    { key: 'feedback', label: 'Feedback', icon: 'message-draw' },
  ];

  const renderTabs = () => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabContainer} contentContainerStyle={styles.tabContentContainer}>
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
    </ScrollView>
  );

  const renderWelcome = () => (
    <View style={styles.contentSection}>
      <Text style={styles.sectionTitle}>Welcome to Your New Journey!</Text>
      <Text style={styles.sectionDesc}>
        We are thrilled to embark on this path of innovation, collaboration, and growth together with you.
      </Text>
      {progress && (
        <View style={styles.progressCard}>
          <Text style={styles.progressTitle}>Your Progress</Text>
          <Text style={styles.progressText}>
            Status: {progress.status || 'Pending'}
          </Text>
        </View>
      )}
    </View>
  );

  const renderOverview = () => (
    <View style={styles.contentSection}>
      <Text style={styles.sectionTitle}>Company Overview</Text>
      <View style={styles.overviewCard}>
        <View style={styles.overviewHeader}>
          <View style={styles.avatarMD}><Text style={styles.avatarText}>MD</Text></View>
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.overviewTitle}>Managing Director / CEO Message</Text>
            <Text style={styles.overviewSub}>Executive Leadership</Text>
          </View>
        </View>
        <Text style={styles.overviewDesc}>
          Dear Team Member, welcome! Your unique talents and perspectives are vital to our mission. We encourage you to innovate boldly, collaborate openly, and make a lasting impact.
        </Text>
      </View>

      <View style={styles.overviewCard}>
        <View style={styles.overviewHeader}>
          <View style={styles.avatarGM}><Text style={styles.avatarText}>GM</Text></View>
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.overviewTitle}>General Manager Message</Text>
            <Text style={styles.overviewSub}>Operations & Execution</Text>
          </View>
        </View>
        <Text style={styles.overviewDesc}>
          Welcome! As part of our operational core, we value efficiency, clear communication, and collaborative execution. I look forward to working with you to achieve milestones together.
        </Text>
      </View>

      <View style={styles.overviewCard}>
        <View style={styles.overviewHeader}>
          <View style={styles.avatarHR}><Text style={styles.avatarText}>HR</Text></View>
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.overviewTitle}>Message from HR</Text>
            <Text style={styles.overviewSub}>People & Culture Team</Text>
          </View>
        </View>
        <Text style={styles.overviewDesc}>
          Welcome aboard! We are thrilled to have you join our dynamic family. Our HR team is dedicated to supporting your continuous growth, well-being, and professional journey every step of the way.
        </Text>
      </View>
    </View>
  );

  const renderDocumentsList = (category: string, title: string) => {
    const docs = documents.filter(d => d.category === category);
    return (
      <View style={styles.contentSection}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {docs.length === 0 && <Text style={styles.emptyText}>No documents available in this section.</Text>}
        {docs.map((doc, index) => {
          const isRead = progress?.readDocuments?.includes(doc._id) || progress?.readDocuments?.includes(doc.title);
          
          if (category === 'policy') {
            return (
              <View key={index} style={styles.richPolicyCard}>
                <View style={styles.policyCardHeader}>
                  <View style={styles.policyTags}>
                    <Text style={styles.policyPortalTag}>Policy Portal</Text>
                    {doc.isMandatory !== false && <Text style={styles.mandatoryTag}>MANDATORY</Text>}
                  </View>
                  <View style={styles.policyStatus}>
                    <Icon name={isRead ? "check-circle-outline" : "clock-outline"} size={14} color={isRead ? "#10b981" : "#f59e0b"} />
                    <Text style={[styles.policyStatusText, { color: isRead ? "#10b981" : "#f59e0b" }]}>
                      {isRead ? " Read" : " Pending"}
                    </Text>
                  </View>
                </View>
                
                <Text style={styles.policyTitle}>{doc.title}</Text>
                <Text style={styles.policyDesc} numberOfLines={2}>{doc.description || 'Company policy document.'}</Text>
                
                <View style={styles.policyFooter}>
                  <Text style={styles.policyFooterText}>Policy Portal • LIVE • Effective Now</Text>
                  <TouchableOpacity style={styles.readPolicyBtn} onPress={() => handleDocumentOpen(doc)}>
                    <Icon name="eye" size={14} color="#fff" />
                    <Text style={styles.readPolicyBtnText}>Read Policy</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }

          return (
            <TouchableOpacity key={index} style={styles.docCard} onPress={() => handleDocumentOpen(doc)}>
              <Icon name={category === 'training' ? 'video' : 'file-document-outline'} size={24} color="#3b82f6" />
              <View style={styles.docInfo}>
                <Text style={styles.docTitle}>{doc.title}</Text>
                <Text style={styles.docSub}>{doc.subCategory || 'General'}</Text>
              </View>
              <Icon name="chevron-right" size={24} color="#94a3b8" />
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  const renderAssessment = () => {
    if (!assessment || !assessment.questions || assessment.questions.length === 0) {
      return <Text style={styles.emptyText}>No assessment available.</Text>;
    }
    
    return (
      <View style={styles.contentSection}>
        <Text style={styles.sectionTitle}>Mandatory Assessment</Text>
        <Text style={styles.sectionDesc}>Passing Score: {assessment.passingScore || 80}%</Text>
        
        {assessment.questions.map((q: any, i: number) => (
          <View key={i} style={styles.questionCard}>
            <Text style={styles.questionText}>{i + 1}. {q.question}</Text>
            {q.options.map((opt: string, optIdx: number) => (
              <TouchableOpacity
                key={optIdx}
                style={[
                  styles.optionButton,
                  quizAnswers[i] === optIdx && styles.selectedOption
                ]}
                onPress={() => !quizSubmitted && setQuizAnswers({ ...quizAnswers, [i]: optIdx })}
                disabled={quizSubmitted}
              >
                <Icon
                  name={quizAnswers[i] === optIdx ? "radiobox-marked" : "radiobox-blank"}
                  size={20}
                  color={quizAnswers[i] === optIdx ? "#3b82f6" : "#94a3b8"}
                />
                <Text style={styles.optionText}>{opt}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ))}
        
        {!quizSubmitted && (
          <TouchableOpacity style={styles.submitBtn} onPress={submitQuiz}>
            <Text style={styles.submitBtnText}>Submit Assessment</Text>
          </TouchableOpacity>
        )}
        
        {quizSubmitted && quizScore !== null && (
          <View style={styles.resultCard}>
            <Text style={styles.resultText}>Your Score: {quizScore.toFixed(1)}%</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => { setQuizSubmitted(false); setQuizAnswers({}); }}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const renderAcknowledgement = () => {
    const modules = [
      { id: 'Company Policies', tabKey: 'policies', category: 'policy' },
      { id: 'Employee Handbook', tabKey: 'handbook', category: 'handbook' },
      { id: 'Knowledge Sharing', tabKey: 'knowledge', category: 'knowledge' },
      { id: 'Training Material', tabKey: 'training', category: 'training' },
      { id: 'Induction Assessment Quiz', tabKey: 'assessment', category: 'assessment' },
    ];

    return (
      <View style={styles.contentSection}>
        <Text style={styles.sectionTitle}>Digital Policy Acknowledgement</Text>
        <Text style={styles.sectionDesc}>
          By checking the boxes below, you legally verify and acknowledge that you have read, understood, and agree to strictly comply with all stated company policies and ethical guidelines.
        </Text>
        
        {modules.map((mod, idx) => {
          let isCompleted = false;
          let subText = '';
          
          if (mod.category === 'assessment') {
             isCompleted = progress?.assessmentAttempts?.some((a: any) => a.passed) || (quizSubmitted && quizScore !== null && quizScore >= (assessment?.passingScore || 80));
             subText = isCompleted ? "Quiz passed" : "Requires passing quiz score";
          } else {
             const mandatoryDocs = documents.filter(d => d.category === mod.category && d.isMandatory !== false);
             if (mandatoryDocs.length === 0) {
                isCompleted = true; // No mandatory docs
                subText = "No mandatory files";
             } else {
                const readCount = mandatoryDocs.filter(d => progress?.readDocuments?.includes(d._id) || progress?.readDocuments?.includes(d.title)).length;
                isCompleted = readCount >= mandatoryDocs.length;
                subText = `Must read all mandatory files (${readCount}/${mandatoryDocs.length} read)`;
             }
          }
          
          const isAcked = progress?.acknowledgements?.some((a: any) => a.policyName === mod.id);
          const ackData = progress?.acknowledgements?.find((a: any) => a.policyName === mod.id);
          
          let cardStyle: any = styles.ackModCard;
          let iconColor = '#cbd5e1';
          if (isAcked) {
             cardStyle = [styles.ackModCard, styles.ackModCardGreen];
             iconColor = '#10b981';
          } else if (isCompleted) {
             cardStyle = [styles.ackModCard, styles.ackModCardPurple];
             iconColor = '#6366f1';
          }
          
          return (
            <View key={idx} style={cardStyle}>
               <View style={styles.ackModLeft}>
                 <Icon name={isAcked ? "check-circle" : (isCompleted ? "circle-outline" : "checkbox-blank-circle-outline")} size={24} color={iconColor} style={{ marginRight: 12 }} />
                 <View style={{ flex: 1, paddingRight: 8 }}>
                   <Text style={[styles.ackModTitle, isCompleted && !isAcked && { color: '#1e3a8a' }]}>{mod.id}</Text>
                   {!isAcked && <Text style={[styles.ackModSub, !isCompleted && { color: '#d97706' }]}>{subText}</Text>}
                 </View>
               </View>
               
               {isAcked ? (
                 <View style={styles.ackModRight}>
                   <View style={styles.ackBadge}>
                     <Icon name="check" size={14} color="#059669" />
                     <Text style={styles.ackBadgeText}>Digitally Acknowledged & Signed</Text>
                   </View>
                   <Text style={styles.ackDateText}>
                     {progress?.employeeName || 'Employee'} • {new Date(ackData?.acknowledgedAt || Date.now()).toLocaleDateString()}
                   </Text>
                 </View>
               ) : isCompleted ? (
                 <TouchableOpacity style={styles.ackBtn} onPress={() => handleAcknowledge(mod.id)}>
                   <Text style={styles.ackBtnText}>Click to Acknowledge</Text>
                 </TouchableOpacity>
               ) : (
                 <TouchableOpacity style={styles.goBtn} onPress={() => setActiveTab(mod.tabKey)}>
                   <Text style={styles.goBtnText}>Go to {mod.id} →</Text>
                 </TouchableOpacity>
               )}
            </View>
          );
        })}
      </View>
    );
  };

  const renderFeedback = () => (
    <View style={styles.contentSection}>
      <Text style={styles.sectionTitle}>Feedback</Text>
      <Text style={styles.sectionDesc}>We would love to hear your thoughts on the induction program.</Text>
      
      <View style={styles.feedbackCard}>
        <Text style={styles.label}>Rate your experience (1-5):</Text>
        <View style={styles.ratingRow}>
          {[1, 2, 3, 4, 5].map(num => (
            <TouchableOpacity key={num} onPress={() => !feedbackSubmitted && setRating(num)} disabled={feedbackSubmitted}>
              <Icon name={num <= rating ? 'star' : 'star-outline'} size={32} color="#fbbf24" />
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Comments:</Text>
        <TextInput
          style={styles.textInput}
          multiline
          numberOfLines={3}
          value={comments}
          onChangeText={setComments}
          editable={!feedbackSubmitted}
          placeholder="How was the induction program?"
        />

        <Text style={styles.label}>Suggestions for improvement:</Text>
        <TextInput
          style={styles.textInput}
          multiline
          numberOfLines={3}
          value={suggestions}
          onChangeText={setSuggestions}
          editable={!feedbackSubmitted}
          placeholder="Any suggestions?"
        />

        {!feedbackSubmitted && (
          <TouchableOpacity style={styles.submitBtn} onPress={submitFeedbackHandler}>
            <Text style={styles.submitBtnText}>Submit Feedback</Text>
          </TouchableOpacity>
        )}
        
        {feedbackSubmitted && (
          <Text style={styles.successText}>Feedback submitted successfully!</Text>
        )}
      </View>
    </View>
  );

  const renderPreviewModal = () => (
    <Modal
      visible={!!previewDoc}
      animationType="slide"
      transparent={true}
      onRequestClose={() => setPreviewDoc(null)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>{previewDoc?.title}</Text>
            <TouchableOpacity onPress={() => setPreviewDoc(null)}>
              <Icon name="close" size={24} color="#64748b" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalBody}>
            <Text style={styles.modalText}>
              {previewDoc?.content ? previewDoc.content.replace(/<[^>]*>?/gm, '').replace(/#/g, '') : ''}
            </Text>
          </ScrollView>
          <View style={styles.modalFooter}>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={() => setPreviewDoc(null)}>
              <Text style={styles.modalCloseBtnText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <CommonHeader title="Induction Portal" />
      <View style={styles.container}>
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color="#3b82f6" />
          </View>
        ) : (
          <View style={{ flex: 1 }}>
            {renderTabs()}
            <ScrollView style={styles.contentContainer}>
              {activeTab === 'welcome' && renderWelcome()}
              {activeTab === 'overview' && renderOverview()}
              {activeTab === 'policies' && renderDocumentsList('policy', 'Company Policies')}
              {activeTab === 'handbook' && renderDocumentsList('handbook', 'Employee Handbook')}
              {activeTab === 'knowledge' && renderDocumentsList('knowledge', 'Knowledge Sharing')}
              {activeTab === 'training' && renderDocumentsList('training', 'Mandatory Training')}
              {activeTab === 'assessment' && renderAssessment()}
              {activeTab === 'acknowledgement' && renderAcknowledgement()}
              {activeTab === 'feedback' && renderFeedback()}
            </ScrollView>
            {renderPreviewModal()}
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
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    maxHeight: 60,
  },
  tabContentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.full,
    marginRight: SPACING.sm,
    backgroundColor: '#f1f5f9',
  },
  activeTabButton: { backgroundColor: '#3b82f6' },
  tabText: { marginLeft: 4, color: '#64748b', fontWeight: '500' },
  activeTabText: { color: '#fff' },
  contentContainer: { flex: 1, padding: SPACING.md },
  contentSection: { paddingBottom: SPACING.xl },
  sectionTitle: { fontSize: FONT_SIZE.xl, fontWeight: '700', color: '#0f172a', marginBottom: SPACING.xs },
  sectionDesc: { fontSize: FONT_SIZE.sm, color: '#64748b', marginBottom: SPACING.lg },
  progressCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0' },
  progressTitle: { fontSize: FONT_SIZE.md, fontWeight: '600', color: '#1e293b' },
  progressText: { fontSize: FONT_SIZE.sm, color: '#64748b', marginTop: 4 },
  
  overviewCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: SPACING.md },
  overviewHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  avatarMD: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#f3e8ff', alignItems: 'center', justifyContent: 'center' },
  avatarGM: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center' },
  avatarHR: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#fce7f3', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: 'bold', color: '#6b21a8' },
  overviewTitle: { fontSize: FONT_SIZE.md, fontWeight: 'bold', color: '#1e293b' },
  overviewSub: { fontSize: FONT_SIZE.xs, color: '#6b21a8' },
  overviewDesc: { fontSize: FONT_SIZE.sm, color: '#64748b', lineHeight: 20 },

  docCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, marginBottom: SPACING.sm, borderWidth: 1, borderColor: '#e2e8f0' },
  docInfo: { flex: 1, marginLeft: SPACING.md },
  docTitle: { fontSize: FONT_SIZE.md, fontWeight: '600', color: '#1e293b' },
  docSub: { fontSize: FONT_SIZE.xs, color: '#64748b', marginTop: 2 },
  emptyText: { textAlign: 'center', color: '#64748b', marginTop: SPACING.xl },
  questionCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, marginBottom: SPACING.md, borderWidth: 1, borderColor: '#e2e8f0' },
  questionText: { fontSize: FONT_SIZE.md, fontWeight: '600', color: '#1e293b', marginBottom: SPACING.md },
  optionButton: { flexDirection: 'row', alignItems: 'center', padding: SPACING.sm, borderRadius: BORDER_RADIUS.sm, marginBottom: 8, backgroundColor: '#f8fafc', borderWidth: 1, borderColor: '#e2e8f0' },
  selectedOption: { borderColor: '#3b82f6', backgroundColor: '#eff6ff' },
  optionText: { marginLeft: SPACING.sm, color: '#334155', fontSize: FONT_SIZE.sm },
  submitBtn: { backgroundColor: '#10b981', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, alignItems: 'center', marginTop: SPACING.md },
  submitBtnText: { color: '#fff', fontWeight: 'bold', fontSize: FONT_SIZE.md },
  resultCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, alignItems: 'center', marginTop: SPACING.md, borderWidth: 1, borderColor: '#e2e8f0' },
  resultText: { fontSize: FONT_SIZE.lg, fontWeight: 'bold', color: '#1e293b', marginBottom: SPACING.md },
  retryBtn: { backgroundColor: '#3b82f6', paddingHorizontal: SPACING.xl, paddingVertical: SPACING.sm, borderRadius: BORDER_RADIUS.md },
  retryBtnText: { color: '#fff', fontWeight: '500' },
  ackCard: { backgroundColor: '#fff', padding: SPACING.xl, borderRadius: BORDER_RADIUS.md, alignItems: 'center', borderWidth: 1, borderColor: '#e2e8f0', marginTop: SPACING.xl },
  ackTitle: { fontSize: FONT_SIZE.xl, fontWeight: 'bold', color: '#1e293b', marginTop: SPACING.md },
  ackText: { fontSize: FONT_SIZE.md, color: '#64748b', textAlign: 'center', marginTop: SPACING.sm },
  
  feedbackCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0' },
  label: { fontSize: FONT_SIZE.sm, fontWeight: '600', color: '#1e293b', marginTop: SPACING.md, marginBottom: SPACING.xs },
  ratingRow: { flexDirection: 'row', gap: 8 },
  textInput: { borderWidth: 1, borderColor: '#cbd5e1', borderRadius: BORDER_RADIUS.sm, padding: SPACING.sm, textAlignVertical: 'top', color: '#1e293b' },
  successText: { color: '#10b981', fontWeight: 'bold', marginTop: SPACING.md, textAlign: 'center' },

  richPolicyCard: { backgroundColor: '#fff', padding: SPACING.md, borderRadius: BORDER_RADIUS.md, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: SPACING.md },
  policyCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  policyTags: { flexDirection: 'row', alignItems: 'center' },
  policyPortalTag: { backgroundColor: '#eff6ff', color: '#3b82f6', fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontWeight: 'bold', marginRight: 8, borderWidth: 1, borderColor: '#bfdbfe' },
  mandatoryTag: { backgroundColor: '#fef2f2', color: '#ef4444', fontSize: 10, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, fontWeight: 'bold', borderWidth: 1, borderColor: '#fecaca' },
  policyStatus: { flexDirection: 'row', alignItems: 'center' },
  policyStatusText: { fontSize: 10, fontWeight: 'bold', marginLeft: 2 },
  policyTitle: { fontSize: FONT_SIZE.md, fontWeight: 'bold', color: '#1e293b', marginBottom: 4, textTransform: 'uppercase' },
  policyDesc: { fontSize: FONT_SIZE.xs, color: '#64748b', marginBottom: SPACING.md, lineHeight: 18 },
  policyFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingTop: SPACING.sm },
  policyFooterText: { fontSize: 10, color: '#94a3b8' },
  readPolicyBtn: { backgroundColor: '#4f46e5', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: BORDER_RADIUS.full },
  readPolicyBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold', marginLeft: 4 },

  ackModCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#e2e8f0', marginBottom: 16 },
  ackModCardPurple: { borderColor: '#818cf8', backgroundColor: '#fcfcff' },
  ackModCardGreen: { borderColor: '#6ee7b7', backgroundColor: '#ecfdf5' },
  ackModLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  ackModTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b' },
  ackModSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  ackModRight: { alignItems: 'flex-end' },
  ackBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#d1fae5', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 4, marginBottom: 4 },
  ackBadgeText: { color: '#059669', fontSize: 11, fontWeight: '700', marginLeft: 4 },
  ackDateText: { fontSize: 10, color: '#64748b' },
  ackBtn: { backgroundColor: '#1e1b4b', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  ackBtnText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  goBtn: { backgroundColor: '#eff6ff', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#dbeafe' },
  goBtnText: { color: '#6366f1', fontSize: 12, fontWeight: '600' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { backgroundColor: '#fff', borderTopLeftRadius: 16, borderTopRightRadius: 16, height: '80%', padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingBottom: 12, marginBottom: 16 },
  modalTitle: { fontSize: 18, fontWeight: 'bold', color: '#1e293b', flex: 1, marginRight: 16 },
  modalBody: { flex: 1 },
  modalText: { fontSize: 14, color: '#334155', lineHeight: 22 },
  modalFooter: { borderTopWidth: 1, borderTopColor: '#e2e8f0', paddingTop: 16, marginTop: 16, alignItems: 'center' },
  modalCloseBtn: { backgroundColor: '#3b82f6', paddingHorizontal: 32, paddingVertical: 12, borderRadius: 8, width: '100%', alignItems: 'center' },
  modalCloseBtnText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
});

export default InductionPortalScreen;
