// components/CommonHeader.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
  Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSidebar } from '../context/SidebarContext';
import { notificationAPI, employeeAPI } from '../services/api';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LinearGradient from 'react-native-linear-gradient';
import {
  scale,
  moderateScale,
  verticalScale,
  SPACING,
  FONT_SIZE,
  ICON_SIZE,
} from '../utils/responsive';

const COLORS = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  white: '#FFFFFF',
  gray: '#6B7280',
  lightGray: '#E5E7EB',
};

interface CommonHeaderProps {
  title: string;
  showBack?: boolean;
  showMenu?: boolean;
  onMenuPress?: () => void;
  onBack?: () => void;
  rightComponent?: React.ReactNode;
  showNotification?: boolean;
  currentTime?: string;
  greeting?: string;
  userName?: string;
  backgroundColor?: string;
  bottomComponent?: React.ReactNode;
}

const CommonHeader: React.FC<CommonHeaderProps> = ({
  title,
  showBack = false,
  showMenu = true,
  onMenuPress,
  onBack,
  rightComponent,
  showNotification = true,
  currentTime,
  greeting,
  userName,
  backgroundColor,
  bottomComponent,
}) => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { toggleSidebar } = useSidebar();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [userProfile, setUserProfile] = useState<any>(null);

  useFocusEffect(
    useCallback(() => {
      AsyncStorage.getItem('user').then(async str => {
        if (str) {
          const parsedUser = JSON.parse(str);
          setUserProfile(parsedUser);
          
          try {
            const res = await employeeAPI.getMyProfile();
            if (res.data) {
              const emp = res.data;
              const updatedUser = {
                ...parsedUser,
                profilePicture: emp.profilePicture || '',
              };
              setUserProfile(updatedUser);
              await AsyncStorage.setItem('user', JSON.stringify(updatedUser));
            }
          } catch (e) {
            console.log('Error syncing profile in CommonHeader:', e);
          }
        }
      });
    }, [])
  );

  useEffect(() => {
    if (showNotification) {
      fetchNotifications();
    }
  }, [showNotification]);

  const fetchNotifications = async () => {
    try {
      const res = await notificationAPI.getAll();
      if (res.data && Array.isArray(res.data)) {
        const unread = res.data.filter((n: any) => !n.isRead).length;
        setUnreadCount(unread);
      }
    } catch (err) {
      console.log('Error fetching notifications in header', err);
    }
  };

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigation.goBack();
    }
  };

  const handleMenuPress = () => {
    if (onMenuPress) {
      onMenuPress();
    } else {
      toggleSidebar();
    }
  };

  const handleLogout = async () => {
    setShowProfileModal(false);
    await AsyncStorage.removeItem('user');
    await AsyncStorage.removeItem('token');
    (navigation as any).reset({
      index: 0,
      routes: [{ name: 'Login' }],
    });
  };

  const getGreeting = () => {
    if (greeting) return greeting;
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  return (
    <LinearGradient
      colors={[backgroundColor || COLORS.primary, COLORS.secondary]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[
        styles.header, 
        { 
          marginTop: -insets.top, 
          paddingTop: (Platform.OS === 'android' ? verticalScale(48) : verticalScale(44)) + insets.top 
        }
      ]}
    >
      <StatusBar translucent={true} backgroundColor="transparent" barStyle="light-content" />
      
      <View style={styles.headerTop}>
        <View style={styles.headerLeft}>
          {showMenu && (
            <TouchableOpacity onPress={handleMenuPress} style={styles.menuButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Icon name="menu" size={ICON_SIZE.xl} color={COLORS.white} />
            </TouchableOpacity>
          )}
          

        </View>

        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
        </View>
        
        <View style={styles.headerRight}>
          {rightComponent}
          {showNotification && (
            <TouchableOpacity 
              onPress={() => (navigation as any).navigate('Notifications')}
              style={styles.headerIcon}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Icon name="notifications" size={ICON_SIZE.lg} color={COLORS.white} />
              {unreadCount > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          )}
          <TouchableOpacity 
            onPress={() => setShowProfileModal(true)}
            style={styles.avatarButton}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {userProfile?.profilePicture ? (
              <Image 
                source={{ uri: userProfile.profilePicture }} 
                style={styles.avatarImage} 
              />
            ) : (
              <Text style={styles.avatarButtonText}>
                {userProfile?.name?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>

      {(currentTime || greeting || userName) && (
        <View style={styles.timeContainer}>
          {currentTime && <Text style={styles.headerTime}>{currentTime}</Text>}
          {greeting && userName && (
            <Text style={styles.headerGreeting}>
              {greeting}, {userName}!
            </Text>
          )}
        </View>
      )}

      {bottomComponent && (
        <View style={styles.bottomComponentContainer}>
          {bottomComponent}
        </View>
      )}

      <Modal
        visible={showProfileModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProfileModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowProfileModal(false)}
        >
          <View style={styles.dropdownContainer}>
            <TouchableOpacity 
              style={styles.dropdownHeaderButton}
              onPress={() => {
                setShowProfileModal(false);
                (navigation as any).navigate('MyProfile');
              }}
            >
              <View style={styles.dropdownAvatar}>
                {userProfile?.profilePicture ? (
                  <Image 
                    source={{ uri: userProfile.profilePicture }} 
                    style={styles.dropdownAvatarImage} 
                  />
                ) : (
                  <Text style={styles.dropdownAvatarText}>
                    {userProfile?.name?.charAt(0)?.toUpperCase() || 'U'}
                  </Text>
                )}
              </View>
              <View style={styles.dropdownUserInfo}>
                <Text style={styles.dropdownGreeting}>{getGreeting()}</Text>
                <Text style={styles.dropdownName}>{userProfile?.name?.toUpperCase() || 'USER'}</Text>
                <Text style={styles.dropdownEmpId}>Employee ID: {userProfile?.employeeId || userProfile?.username || 'N/A'}</Text>
              </View>
            </TouchableOpacity>
            
            <View style={styles.dropdownDivider} />
            
            <TouchableOpacity 
              style={styles.logoutButton}
              onPress={handleLogout}
            >
              <Text style={styles.logoutText}>Log out</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: COLORS.primary,
    paddingBottom: verticalScale(20),
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 40,
  },
  menuButton: {
    marginRight: SPACING.md,
  },
  backButton: {
    marginRight: SPACING.md,
  },
  headerTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: FONT_SIZE.xl,
    fontWeight: '600',
    textAlign: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    minWidth: 40,
  },
  headerIcon: {
    marginLeft: SPACING.lg,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#FF3B30',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  timeContainer: {
    marginTop: SPACING.sm,
  },
  bottomComponentContainer: {
    marginTop: SPACING.md,
  },
  headerTime: {
    color: COLORS.white,
    fontSize: FONT_SIZE.sm,
    opacity: 0.9,
  },
  headerGreeting: {
    color: COLORS.white,
    fontSize: FONT_SIZE.lg,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  avatarButton: {
    marginLeft: SPACING.lg,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.1)',
  },
  dropdownContainer: {
    position: 'absolute',
    top: Platform.OS === 'android' ? verticalScale(80) : verticalScale(85),
    right: SPACING.lg,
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
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    resizeMode: 'cover',
  },
  dropdownAvatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 24,
    resizeMode: 'cover',
  },
});

export default CommonHeader;