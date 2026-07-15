// src/components/GlobalSidebar.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  Animated,
  StyleSheet,
  Dimensions,
  ScrollView,
  Alert,
  Modal,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import IconCommunity from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSidebar } from '../context/SidebarContext';
import {
  scale,
  moderateScale,
  verticalScale,
  wp,
  SPACING,
  FONT_SIZE,
  ICON_SIZE,
  SCREEN,
} from '../utils/responsive';

const COLORS = {
  primary: '#0A0F2C',
  secondary: '#1A237E',
  white: '#FFFFFF',
  gray: '#666666',
  lightGray: '#CCCCCC',
};

// Sidebar width: 75% on small phones, 65% on larger ones, max 320dp
const SIDEBAR_WIDTH = Math.min(wp(73), scale(300));

const GlobalSidebar = () => {
  const navigation = useNavigation();
  const { 
    isSidebarOpen, 
    toggleSidebar, 
    slideAnim, 
    sidebarModules, 
    userRole, 
    userPermissions,
    closeSidebar,
    clearUser
  } = useSidebar();
  const [expandedDropdowns, setExpandedDropdowns] = useState<Record<string, boolean>>({});

  const toggleDropdown = (folderName: string) => {
    setExpandedDropdowns(prev => ({ ...prev, [folderName]: !prev[folderName] }));
  };

  const handleModulePress = (module: any) => {
    toggleSidebar();
    if (module.screen === 'Dashboard') {
      (navigation as any).navigate('Dashboard');
    } else if (module.hasDropdown && module.children && module.children.length > 0) {
      const firstChild = module.children[0];
      (navigation as any).navigate(firstChild.screen);
    } else {
      (navigation as any).navigate(module.screen);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout', 
      'Are you sure you want to logout?', 
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          onPress: async () => {
            try {
              closeSidebar();
              clearUser();
              await AsyncStorage.multiRemove(['token', 'user']);
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' as any }],
              });
            } catch (error) {
              console.error('Error during logout:', error);
              navigation.reset({
                index: 0,
                routes: [{ name: 'Login' as any }],
              });
            }
          } 
        }
      ],
      { cancelable: true }
    );
  };

  if (!isSidebarOpen) return null;

  return (
    <Modal
      transparent={true}
      visible={isSidebarOpen}
      animationType="none"
      onRequestClose={toggleSidebar}
    >
      <TouchableOpacity 
        activeOpacity={1} 
        onPress={toggleSidebar} 
        style={styles.overlay}
      >
        <Animated.View 
          style={[styles.sidebar, { transform: [{ translateX: slideAnim }] }]}
          onStartShouldSetResponder={() => true}
        >
          <View style={styles.sidebarHeader}>
            <Image
              source={require('../assets/images/steel-logo.png')}
              style={styles.sidebarLogo}
              resizeMode="contain"
            />
            <TouchableOpacity onPress={toggleSidebar} style={styles.sidebarCloseButton} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.sidebarContent} showsVerticalScrollIndicator={false}>
            {sidebarModules.map((module, index) => {
              if (module.hasDropdown) {
                if (!module.children || module.children.length === 0) return null;
                
                return (
                  <View key={module.name}>
                    <TouchableOpacity
                      onPress={() => toggleDropdown(module.name)}
                      style={styles.sidebarMenuItem}
                    >
                      <View style={styles.sidebarMenuIcon}>
                        {module.iconFamily === 'MaterialCommunityIcons' ? (
                          <IconCommunity name={module.icon} size={ICON_SIZE.md} color={COLORS.white} />
                        ) : (
                          <Icon name={module.icon} size={ICON_SIZE.md} color={COLORS.white} />
                        )}
                      </View>
                      <Text style={styles.sidebarMenuText} numberOfLines={1}>{module.name}</Text>
                      <Icon 
                        name={expandedDropdowns[module.name] ? "expand-less" : "expand-more"} 
                        size={ICON_SIZE.md} 
                        color={COLORS.white} 
                      />
                    </TouchableOpacity>
                    {expandedDropdowns[module.name] && module.children.map((child: any, idx: number) => (
                      <TouchableOpacity
                        key={idx}
                        onPress={() => handleModulePress(child)}
                        style={styles.sidebarSubMenuItem}
                      >
                        <View style={styles.sidebarSubMenuIcon}>
                          {child.iconFamily === 'MaterialCommunityIcons' ? (
                            <IconCommunity name={child.icon} size={ICON_SIZE.sm} color="rgba(255,255,255,0.7)" />
                          ) : (
                            <Icon name={child.icon} size={ICON_SIZE.sm} color="rgba(255,255,255,0.7)" />
                          )}
                        </View>
                        <Text style={styles.sidebarSubMenuText} numberOfLines={1}>{child.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                );
              } else {
                return (
                  <TouchableOpacity
                    key={module.name}
                    onPress={() => handleModulePress(module)}
                    style={styles.sidebarMenuItem}
                  >
                    <View style={styles.sidebarMenuIcon}>
                      {module.iconFamily === 'MaterialCommunityIcons' ? (
                        <IconCommunity name={module.icon} size={ICON_SIZE.md} color={COLORS.white} />
                      ) : (
                        <Icon name={module.icon} size={ICON_SIZE.md} color={COLORS.white} />
                      )}
                    </View>
                    <Text style={styles.sidebarMenuText} numberOfLines={1}>{module.name}</Text>
                  </TouchableOpacity>
                );
              }
            })}
            
            <TouchableOpacity
              onPress={handleLogout}
              style={[styles.sidebarMenuItem, styles.logoutItem]}
            >
              <View style={styles.sidebarMenuIcon}>
                <Icon name="logout" size={ICON_SIZE.md} color="#FF4444" />
              </View>
              <Text style={[styles.sidebarMenuText, { color: '#FF4444' }]}>Logout</Text>
            </TouchableOpacity>
          </ScrollView>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sidebar: {
    width: SIDEBAR_WIDTH,
    height: '100%',
    backgroundColor: COLORS.primary,
    elevation: 5,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
  },
  sidebarHeader: {
    padding: SPACING.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    paddingTop: Platform.OS === 'android' ? verticalScale(48) : verticalScale(44),
  },
  sidebarLogo: {
    width: scale(110),
    height: verticalScale(60),
  },
  sidebarCloseButton: {
    padding: SPACING.xs,
  },
  closeText: {
    fontSize: FONT_SIZE.xl,
    color: COLORS.white,
  },
  sidebarContent: {
    flex: 1,
    paddingTop: SPACING.sm,
  },
  sidebarMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(13),
    paddingHorizontal: SPACING.xl,
  },
  sidebarMenuIcon: {
    width: scale(28),
    marginRight: SPACING.md,
    alignItems: 'center',
  },
  sidebarMenuText: {
    flex: 1,
    color: COLORS.white,
    fontSize: FONT_SIZE.md,
    fontWeight: '500',
  },
  sidebarSubMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: verticalScale(11),
    paddingHorizontal: SPACING.xl,
    paddingLeft: scale(58),
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  sidebarSubMenuIcon: {
    width: scale(22),
    marginRight: SPACING.sm,
    alignItems: 'center',
  },
  sidebarSubMenuText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: FONT_SIZE.sm,
    flex: 1,
  },
  logoutItem: {
    marginTop: SPACING.xl,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
    marginBottom: verticalScale(30),
  },
});

export default GlobalSidebar;
