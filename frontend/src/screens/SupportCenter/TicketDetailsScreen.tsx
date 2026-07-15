import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert
} from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supportAPI } from '../../services/api';
import CommonHeader from '../../components/CommonHeader';

const TicketDetailsScreen = () => {
  const navigation = useNavigation() as any;
  const route = useRoute() as any;
  const { ticketId } = route.params;

  const [ticket, setTicket] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchTicketDetails();
  }, [ticketId]);

  const fetchTicketDetails = async () => {
    try {
      setLoading(true);
      const res = await supportAPI.getTicketById(ticketId);
      if (res.data) {
        // The API returns { ticket: {...}, comments: [...] }
        const { ticket: ticketData, comments } = res.data;
        if (ticketData) {
          // Merge comments into the ticket object for easier state management
          ticketData.comments = comments || [];
          setTicket(ticketData);
        }
      }
    } catch (error) {
      console.error('Error fetching ticket details:', error);
      Alert.alert('Error', 'Failed to load ticket details.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) return;

    try {
      setSubmitting(true);
      await supportAPI.addComment(ticketId, { message: commentText.trim() });
      setCommentText('');
      // Refresh the ticket to show the new comment
      await fetchTicketDetails();
    } catch (error) {
      console.error('Error adding comment:', error);
      Alert.alert('Error', 'Failed to add comment.');
    } finally {
      setSubmitting(false);
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority?.toLowerCase()) {
      case 'critical':
      case 'high':
        return '#ef4444'; // red
      case 'medium':
        return '#f59e0b'; // amber
      case 'low':
        return '#10b981'; // green
      default:
        return '#64748b'; // slate
    }
  };

  const getStatusStyle = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'open':
        return { bg: '#fef3c7', text: '#d97706' };
      case 'resolved':
      case 'closed':
        return { bg: '#f1f5f9', text: '#475569' };
      case 'reopened':
        return { bg: '#f5f3ff', text: '#7c3aed' };
      default:
        return { bg: '#f1f5f9', text: '#64748b' };
    }
  };

  if (loading && !ticket) {
    return (
      <SafeAreaView style={styles.container}>
        <CommonHeader title="Ticket Details" showBack={true} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#4F1A6F" />
        </View>
      </SafeAreaView>
    );
  }

  if (!ticket) {
    return (
      <SafeAreaView style={styles.container}>
        <CommonHeader title="Ticket Details" showBack={true} />
        <View style={styles.center}>
          <Text style={styles.errorText}>Ticket not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const statusStyle = getStatusStyle(ticket.status);
  const employeeName = typeof ticket.employeeId === 'object' && ticket.employeeId
    ? (ticket.employeeId.name || ticket.employeeId.employeeId || 'Unknown')
    : (ticket.employeeId || 'Unknown');

  return (
    <SafeAreaView style={styles.container}>
      <CommonHeader title="Ticket Details" showBack={true} />
      
      <KeyboardAvoidingView 
        style={{ flex: 1 }} 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {/* Main Ticket Card */}
          <View style={styles.ticketCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.ticketId}>{ticket.ticketId || 'N/A'}</Text>
              <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                <Text style={[styles.badgeText, { color: statusStyle.text }]}>
                  {ticket.status?.toUpperCase()}
                </Text>
              </View>
            </View>

            <Text style={styles.subjectText}>{ticket.subject}</Text>
            
            <Text style={styles.descriptionText}>
              {ticket.description || 'No description provided.'}
            </Text>

            <View style={styles.divider} />

            <View style={styles.cardFooter}>
              <View style={styles.footerItem}>
                <MaterialCommunityIcons name="account-outline" size={16} color="#64748b" />
                <Text style={styles.footerText} numberOfLines={1}>{employeeName}</Text>
              </View>
              
              <View style={styles.footerItem}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={16} color="#64748b" />
                <Text style={styles.footerText}>
                  {new Date(ticket.createdAt).toLocaleDateString()}
                </Text>
              </View>

              <View style={styles.footerItem}>
                <MaterialCommunityIcons 
                  name="alert-circle-outline" 
                  size={16} 
                  color={getPriorityColor(ticket.priority)} 
                />
                <Text style={[styles.footerText, { color: getPriorityColor(ticket.priority), fontWeight: '600' }]}>
                  {ticket.priority} Priority
                </Text>
              </View>
            </View>
          </View>

          {/* Conversation Section */}
          <Text style={styles.sectionTitle}>CONVERSATION</Text>
          
          {(ticket.comments || []).length === 0 ? (
            <View style={styles.emptyConversation}>
              <Text style={styles.emptyConversationText}>No comments yet.</Text>
            </View>
          ) : (
            ticket.comments.map((comment: any, index: number) => {
              const commentAuthor = typeof comment.userId === 'object' && comment.userId
                ? (comment.userId.name || 'Unknown')
                : (comment.userId || 'Unknown');
                
              return (
                <View key={index.toString()} style={styles.commentCard}>
                  <View style={styles.commentHeader}>
                    <Text style={styles.commentAuthor}>
                      {commentAuthor.toUpperCase()}
                    </Text>
                    <Text style={styles.commentTime}>
                      {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={styles.commentText}>{comment.message}</Text>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Reply Box */}
        {ticket.status !== 'Closed' && (
          <View style={styles.replyContainer}>
            <TextInput
              style={styles.replyInput}
              placeholder="Type your reply here..."
              placeholderTextColor="#94a3b8"
              value={commentText}
              onChangeText={setCommentText}
              multiline
            />
            <TouchableOpacity 
              style={[styles.sendButton, !commentText.trim() && styles.sendButtonDisabled]}
              onPress={handleAddComment}
              disabled={!commentText.trim() || submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <MaterialCommunityIcons name="send" size={20} color="#ffffff" />
              )}
            </TouchableOpacity>
          </View>
        )}
      </KeyboardAvoidingView>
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
  errorText: {
    fontSize: 16,
    color: '#ef4444',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  ticketCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  ticketId: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563eb', // A nice blue for the ID
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
  },
  subjectText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#0f172a',
    marginBottom: 16,
  },
  descriptionText: {
    fontSize: 15,
    color: '#475569',
    lineHeight: 24,
    marginBottom: 20,
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  footerText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#64748b',
    letterSpacing: 1,
    marginBottom: 16,
    marginLeft: 4,
  },
  emptyConversation: {
    padding: 20,
    alignItems: 'center',
  },
  emptyConversationText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  commentCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  commentAuthor: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  commentTime: {
    fontSize: 11,
    color: '#94a3b8',
  },
  commentText: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
  replyContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    alignItems: 'center',
  },
  replyInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0f172a',
    maxHeight: 100,
    marginRight: 12,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#4F1A6F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#cbd5e1',
  },
});

export default TicketDetailsScreen;
