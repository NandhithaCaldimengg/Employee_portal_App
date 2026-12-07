// screens/Documents/DocumentTemplatesScreen.tsx
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Dimensions,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { documentTemplateAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';
import CommonFooter from '../../components/CommonFooter';
import { scale, moderateScale, verticalScale } from '../../utils/responsive';

const { width } = Dimensions.get('window');

const COLORS = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  accent: '#FF7900',
  white: '#FFFFFF',
  black: '#000000',
  gray: '#666666',
  lightGray: '#E5E7EB',
  error: '#EF4444',
  success: '#10B981',
  background: '#F9FAFB',
  cardBg: '#FFFFFF',
  border: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  indigoDark: '#262760',
};

interface SavedDocument {
  _id: string;
  title: string;
  content: string;
  createdAt: string;
}

const DocumentTemplatesScreen = () => {
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState<'CREATE' | 'SAVED'>('CREATE');
  const [documentTitle, setDocumentTitle] = useState('');
  const [documentContent, setDocumentContent] = useState('');
  const [savedDocuments, setSavedDocuments] = useState<SavedDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({ type: '', text: '' });

  useEffect(() => {
    fetchSavedDocuments();
  }, []);

  const fetchSavedDocuments = async () => {
    setLoading(true);
    try {
      const res = await documentTemplateAPI.getDocuments();
      if (res.data?.success) {
        setSavedDocuments(res.data.data);
      }
    } catch (err) {
      console.error('Error loading saved documents:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDocument = async () => {
    if (!documentTitle.trim()) {
      setMessage({ type: 'error', text: 'Please enter a document name / title before saving.' });
      return;
    }

    if (!documentContent.trim()) {
      setMessage({ type: 'error', text: 'Please enter document content before saving.' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const payload = {
        templateId: 'CUSTOM',
        templateName: documentTitle,
        employeeId: 'EMP-GENERAL',
        employeeDetails: { name: 'General Document' },
        title: documentTitle,
        content: documentContent,
        submitNow: false,
      };

      const res = await documentTemplateAPI.createDocument(payload);
      if (res.data?.success) {
        setMessage({ type: 'success', text: `Document "${documentTitle}" saved successfully!` });
        setDocumentTitle('');
        setDocumentContent('');
        fetchSavedDocuments();
        setActiveTab('SAVED');
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to save document.' });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadDocument = (doc: SavedDocument) => {
    setDocumentTitle(doc.title);
    setDocumentContent(doc.content);
    setActiveTab('CREATE');
    setMessage({ type: 'success', text: `Loaded "${doc.title}" into editor and letterhead preview.` });
  };

  const handleDeleteDocument = (id: string, title: string) => {
    Alert.alert(
      'Delete Document',
      `Are you sure you want to delete "${title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await documentTemplateAPI.archiveDocument(id);
              setMessage({ type: 'success', text: `Deleted "${title}".` });
              fetchSavedDocuments();
            } catch (err) {
              setMessage({ type: 'error', text: 'Failed to delete document.' });
            }
          },
        },
      ]
    );
  };

  const handleClear = () => {
    setDocumentTitle('');
    setDocumentContent('');
    setMessage({ type: '', text: '' });
  };

  const formattedDate = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <CommonHeader title="Document Templates" showBack={true} showMenu={false} onBack={() => navigation.goBack()} />
      
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        {/* Navigation Tabs */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'CREATE' && styles.activeTabButton]}
            onPress={() => setActiveTab('CREATE')}
          >
            <Icon name="edit" size={20} color={activeTab === 'CREATE' ? COLORS.white : COLORS.indigoDark} />
            <Text style={[styles.tabText, activeTab === 'CREATE' && styles.activeTabText]}>Generator</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'SAVED' && styles.activeTabButton]}
            onPress={() => setActiveTab('SAVED')}
          >
            <Icon name="folder" size={20} color={activeTab === 'SAVED' ? COLORS.white : COLORS.indigoDark} />
            <Text style={[styles.tabText, activeTab === 'SAVED' && styles.activeTabText]}>
              Saved ({savedDocuments.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Message Banner */}
        {message.text ? (
          <View style={[styles.messageBanner, message.type === 'error' ? styles.errorBanner : styles.successBanner]}>
            <Text style={[styles.messageText, message.type === 'error' ? styles.errorText : styles.successText]}>
              {message.text}
            </Text>
            <TouchableOpacity onPress={() => setMessage({ type: '', text: '' })}>
              <Icon name="close" size={18} color={message.type === 'error' ? COLORS.error : COLORS.success} />
            </TouchableOpacity>
          </View>
        ) : null}

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {activeTab === 'CREATE' ? (
            <View style={styles.formContainer}>
              <View style={styles.card}>
                <Text style={styles.cardHeader}>Enter Document Details</Text>
                
                <Text style={styles.label}>Document Name / Title *</Text>
                <TextInput
                  value={documentTitle}
                  onChangeText={setDocumentTitle}
                  style={styles.input}
                  placeholder="e.g. Relieving & Experience Certificate"
                  placeholderTextColor="#9CA3AF"
                />

                <Text style={styles.label}>Document Content / Body *</Text>
                <TextInput
                  value={documentContent}
                  onChangeText={setDocumentContent}
                  style={[styles.input, styles.textArea]}
                  multiline={true}
                  numberOfLines={10}
                  placeholder="Enter your document text here..."
                  placeholderTextColor="#9CA3AF"
                  textAlignVertical="top"
                />

                <View style={styles.buttonRow}>
                  <TouchableOpacity style={styles.clearButton} onPress={handleClear}>
                    <Icon name="refresh" size={18} color={COLORS.indigoDark} />
                    <Text style={styles.clearButtonText}>Clear</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.saveButton} onPress={handleSaveDocument} disabled={saving}>
                    {saving ? (
                      <ActivityIndicator size="small" color={COLORS.white} />
                    ) : (
                      <>
                        <Icon name="save" size={18} color={COLORS.white} />
                        <Text style={styles.saveButtonText}>Save Document</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              {/* Letterhead Preview Component */}
              <View style={styles.letterheadContainer}>
                <Text style={styles.previewHeader}>Official CALDIM Letterhead Preview</Text>
                
                <View style={styles.letterheadPaper}>
                  {/* Caldim Header spacing */}
                  <View style={styles.letterheadTopBanner}>
                    <Text style={styles.bannerText}>CALDIM ENGINEERING</Text>
                    <View style={styles.bannerLine} />
                  </View>

                  <View style={styles.letterheadBody}>
                    {/* Date */}
                    <Text style={styles.previewDate}>Date: {formattedDate}</Text>

                    {/* Title */}
                    <Text style={styles.previewTitle}>
                      {documentTitle.trim() ? documentTitle.toUpperCase() : 'OFFICIAL DOCUMENT'}
                    </Text>

                    {/* Content */}
                    <Text style={styles.previewContent}>
                      {documentContent.trim() ? documentContent : 'Type a document name and text above to see the live letterhead preview.'}
                    </Text>

                    {/* Signatory */}
                    <View style={styles.signatoryBlock}>
                      <Text style={styles.signatoryFor}>For CALDIM ENGINEERING PRIVATE LIMITED</Text>
                      <View style={styles.signatureLine} />
                      <Text style={styles.signatoryTitle}>Authorized Signatory</Text>
                    </View>
                  </View>
                  
                  {/* Caldim Footer spacing */}
                  <View style={styles.letterheadFooter}>
                    <View style={styles.footerLine} />
                    <Text style={styles.footerText}>CALDIM ENGINEERING PVT LTD • www.caldim.com</Text>
                  </View>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.savedContainer}>
              {loading ? (
                <ActivityIndicator size="large" color={COLORS.indigoDark} style={styles.loader} />
              ) : savedDocuments.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Icon name="folder-open" size={48} color={COLORS.gray} />
                  <Text style={styles.emptyText}>No saved documents yet.</Text>
                </View>
              ) : (
                savedDocuments.map((doc) => (
                  <View key={doc._id} style={styles.savedCard}>
                    <View style={styles.savedCardHeader}>
                      <Text style={styles.savedCardTitle} numberOfLines={1}>
                        {doc.title}
                      </Text>
                      <Text style={styles.savedCardDate}>
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Text style={styles.savedCardPreview} numberOfLines={2}>
                      {doc.content}
                    </Text>
                    <View style={styles.savedCardActions}>
                      <TouchableOpacity style={styles.loadButton} onPress={() => handleLoadDocument(doc)}>
                        <Icon name="visibility" size={16} color={COLORS.white} />
                        <Text style={styles.loadButtonText}>Load & Preview</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteDocument(doc._id, doc.title)}>
                        <Icon name="delete" size={18} color={COLORS.error} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      <CommonFooter />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.white,
    padding: scale(10),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(8),
    marginHorizontal: scale(5),
    borderRadius: scale(8),
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  activeTabButton: {
    backgroundColor: COLORS.indigoDark,
    borderColor: COLORS.indigoDark,
  },
  tabText: {
    fontSize: moderateScale(14),
    fontWeight: '600',
    color: COLORS.indigoDark,
    marginLeft: scale(6),
  },
  activeTabText: {
    color: COLORS.white,
  },
  messageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: scale(12),
    margin: scale(10),
    borderRadius: scale(8),
    borderWidth: 1,
  },
  successBanner: {
    backgroundColor: '#E8F5E9',
    borderColor: '#C8E6C9',
  },
  errorBanner: {
    backgroundColor: '#FFEBEE',
    borderColor: '#FFCDD2',
  },
  messageText: {
    fontSize: moderateScale(13),
    fontWeight: '500',
    flex: 1,
  },
  successText: {
    color: COLORS.success,
  },
  errorText: {
    color: COLORS.error,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: scale(20),
  },
  formContainer: {
    padding: scale(10),
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: scale(12),
    padding: scale(15),
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: scale(15),
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cardHeader: {
    fontSize: moderateScale(16),
    fontWeight: '700',
    color: COLORS.indigoDark,
    marginBottom: scale(15),
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingBottom: scale(8),
  },
  label: {
    fontSize: moderateScale(13),
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: scale(6),
    marginTop: scale(10),
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: scale(8),
    paddingHorizontal: scale(12),
    paddingVertical: scale(8),
    fontSize: moderateScale(14),
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
  },
  textArea: {
    height: verticalScale(120),
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: scale(15),
    gap: scale(10),
  },
  clearButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(10),
    borderRadius: scale(8),
    borderWidth: 1,
    borderColor: COLORS.indigoDark,
    backgroundColor: COLORS.white,
  },
  clearButtonText: {
    color: COLORS.indigoDark,
    fontSize: moderateScale(14),
    fontWeight: '600',
    marginLeft: scale(5),
  },
  saveButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(10),
    borderRadius: scale(8),
    backgroundColor: COLORS.indigoDark,
  },
  saveButtonText: {
    color: COLORS.white,
    fontSize: moderateScale(14),
    fontWeight: '600',
    marginLeft: scale(5),
  },
  letterheadContainer: {
    backgroundColor: COLORS.white,
    borderRadius: scale(12),
    padding: scale(15),
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  previewHeader: {
    fontSize: moderateScale(15),
    fontWeight: '700',
    color: COLORS.indigoDark,
    marginBottom: scale(12),
    textAlign: 'center',
  },
  letterheadPaper: {
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: scale(4),
    padding: scale(12),
    minHeight: verticalScale(380),
    justifyContent: 'space-between',
  },
  letterheadTopBanner: {
    alignItems: 'center',
    marginBottom: scale(15),
  },
  bannerText: {
    fontSize: moderateScale(16),
    fontWeight: 'bold',
    color: COLORS.indigoDark,
    letterSpacing: scale(1),
  },
  bannerLine: {
    height: scale(2),
    backgroundColor: COLORS.accent,
    width: '100%',
    marginTop: scale(4),
  },
  letterheadBody: {
    flex: 1,
    paddingHorizontal: scale(10),
  },
  previewDate: {
    fontSize: moderateScale(11),
    color: COLORS.textSecondary,
    textAlign: 'right',
    marginBottom: scale(12),
  },
  previewTitle: {
    fontSize: moderateScale(14),
    fontWeight: 'bold',
    color: COLORS.indigoDark,
    textAlign: 'center',
    marginBottom: scale(15),
    textDecorationLine: 'underline',
  },
  previewContent: {
    fontSize: moderateScale(12),
    color: COLORS.textPrimary,
    lineHeight: scale(18),
    marginBottom: scale(25),
  },
  signatoryBlock: {
    marginTop: scale(20),
    alignItems: 'flex-start',
  },
  signatoryFor: {
    fontSize: moderateScale(10),
    color: COLORS.textSecondary,
    fontStyle: 'italic',
    marginBottom: scale(15),
  },
  signatureLine: {
    width: scale(120),
    height: 1,
    backgroundColor: COLORS.black,
    marginBottom: scale(4),
  },
  signatoryTitle: {
    fontSize: moderateScale(11),
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  letterheadFooter: {
    marginTop: scale(15),
    alignItems: 'center',
  },
  footerLine: {
    height: 1,
    backgroundColor: COLORS.lightGray,
    width: '100%',
    marginBottom: scale(6),
  },
  footerText: {
    fontSize: moderateScale(9),
    color: COLORS.gray,
  },
  savedContainer: {
    padding: scale(10),
  },
  loader: {
    marginTop: scale(40),
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: scale(60),
  },
  emptyText: {
    fontSize: moderateScale(14),
    color: COLORS.gray,
    marginTop: scale(10),
  },
  savedCard: {
    backgroundColor: COLORS.white,
    borderRadius: scale(10),
    padding: scale(12),
    marginBottom: scale(10),
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  savedCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: scale(6),
  },
  savedCardTitle: {
    fontSize: moderateScale(14),
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    marginRight: scale(10),
  },
  savedCardDate: {
    fontSize: moderateScale(11),
    color: COLORS.gray,
  },
  savedCardPreview: {
    fontSize: moderateScale(12),
    color: COLORS.textSecondary,
    marginBottom: scale(10),
  },
  savedCardActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  loadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.indigoDark,
    paddingHorizontal: scale(12),
    paddingVertical: scale(6),
    borderRadius: scale(6),
  },
  loadButtonText: {
    color: COLORS.white,
    fontSize: moderateScale(12),
    fontWeight: '600',
    marginLeft: scale(4),
  },
  deleteButton: {
    padding: scale(4),
  },
});

export default DocumentTemplatesScreen;
