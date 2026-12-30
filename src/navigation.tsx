import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { House, PieChart, Plus, ReceiptText, WalletCards } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F } from './theme';
import { tap } from './ui/kit';
import { useStore } from './store';
import { syncSchedule } from './lib/notify';
import { HomeScreen } from './screens/HomeScreen';
import { ActivityScreen } from './screens/ActivityScreen';
import { PlanScreen } from './screens/PlanScreen';
import { WalletScreen } from './screens/WalletScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { SearchScreen } from './screens/SearchScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { EditProfileScreen } from './screens/EditProfileScreen';
import { NotificationsScreen } from './screens/NotificationsScreen';
import { InvestmentsScreen } from './screens/InvestmentsScreen';
import { MarketsScreen, QuoteScreen } from './screens/MarketsScreen';
import { CardActivityScreen } from './screens/CardActivityScreen';
import { BillsScreen } from './screens/BillsScreen';
import { BackupScreen, SheetAutoSync } from './screens/BackupScreen';
import { ContactsScreen } from './screens/ContactsScreen';
import { ContactScreen } from './screens/ContactScreen';
import { ContactFolderScreen, DuplicatesScreen } from './screens/ContactFolderScreen';
import { DialerScreen } from './screens/DialerScreen';
import { ContactEditScreen } from './screens/ContactEditScreen';
import { CallsScreen } from './screens/CallsScreen';
import { ContactPrefsSync, PendingOpen } from './ui/calls';
import { ReportScreen } from './screens/ReportScreen';
import { AccountScreen } from './screens/AccountScreen';
import { AllocationScreen } from './screens/AllocationScreen';
import { EditAllocScreen } from './screens/EditAllocScreen';
import { PlanMonthScreen } from './screens/PlanMonthScreen';
import { StartMonthScreen } from './screens/StartMonthScreen';
import { AddCardScreen } from './screens/AddCardScreen';
import { AddEntryScreen } from './screens/AddEntryScreen';
import { LendingScreen } from './screens/LendingScreen';
import { ImportScreen } from './screens/ImportScreen';
import { ImportReviewScreen } from './screens/ImportReviewScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  Home: { label: 'Home', Icon: House },
  Activity: { label: 'Activity', Icon: ReceiptText },
  Plan: { label: 'Allocations', Icon: PieChart },
  Wallet: { label: 'Wallet', Icon: WalletCards },
};

// Docked bar: full width, flush with the bottom edge. A navy line slides to the open tab on a spring,
// the open tab's icon sits in a soft pill that springs in, and the + button rises out of the bar.
function TabItem({ on, label, Icon, onPress }: { on: boolean; label: string; Icon: LucideIcon; onPress: () => void }) {
  const v = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: true, speed: 16, bounciness: 9 }).start(); }, [on]);
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label} onPress={onPress}
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 64 }}>
      <View style={{ width: 52, height: 32, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 52, height: 32, borderRadius: 10, backgroundColor: '#E6EAF5', opacity: v, transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }] }} />
        <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }] }}>
          <Icon size={21} color={on ? C.navy : '#8C94AB'} strokeWidth={on ? 2.4 : 2} />
        </Animated.View>
      </View>
      <Text numberOfLines={1} style={{ fontFamily: on ? F.bold : F.semi, fontSize: 11, marginTop: 4, color: on ? C.navy : '#8C94AB' }}>{label}</Text>
    </Pressable>
  );
}

function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const plus = useRef(new Animated.Value(0)).current;
  const slot = (i: number) => (i < 2 ? i : i + 1); // the + button takes the middle slot
  useEffect(() => {
    if (!w) return;
    const cell = (w - 8) / 5;
    Animated.spring(x, { toValue: 4 + slot(state.index) * cell + cell / 2 - 14, useNativeDriver: true, speed: 14, bounciness: 8 }).start();
  }, [state.index, w]);

  const item = (index: number) => {
    const route = state.routes[index];
    const { label, Icon } = TABS[route.name];
    const on = state.index === index;
    return (
      <TabItem key={route.key} on={on} label={label} Icon={Icon} onPress={() => {
        const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!on && !e.defaultPrevented) { tap(); navigation.navigate(route.name); }
      }} />
    );
  };
  const press = (to: number) => Animated.spring(plus, { toValue: to, useNativeDriver: true, speed: 30, bounciness: to ? 0 : 12 }).start();

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={{ backgroundColor: C.surface, borderTopWidth: 1, borderTopColor: C.border, paddingBottom: insets.bottom, flexDirection: 'row', paddingHorizontal: 4 }}>
      {item(0)}
      {item(1)}
      <View style={{ flex: 1, alignItems: 'center', height: 64 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="New entry" onPressIn={() => press(1)} onPressOut={() => press(0)}
          onPress={() => { tap(); navigation.getParent()?.navigate('Add'); }} style={{ marginTop: -20 }}>
          <Animated.View style={[{ width: 58, height: 58, borderRadius: 29, borderWidth: 4, borderColor: C.surface, alignItems: 'center', justifyContent: 'center', backgroundColor: C.navy },
            { transform: [{ scale: plus.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) }, { rotate: plus.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }] }]}>
            <Plus size={24} color="#fff" strokeWidth={2.6} />
          </Animated.View>
        </Pressable>
        <Text style={{ fontFamily: F.semi, fontSize: 11, color: '#8C94AB', marginTop: 4 }}>Add</Text>
      </View>
      {item(2)}
      {item(3)}
    </View>
  );
}

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg } }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Activity" component={ActivityScreen} />
      <Tab.Screen name="Plan" component={PlanScreen} />
      <Tab.Screen name="Wallet" component={WalletScreen} />
    </Tab.Navigator>
  );
}

// Keeps the phone's reminder schedule in step with settings and data.
function ReminderSync() {
  const { notif, profile, loans, cards, months, investments, tx, allocs, bills, ready } = useStore();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { syncSchedule({ notif, profile, loans, cards, months, investments, tx, allocs, bills }).catch(() => {}); }, 1500);
    return () => clearTimeout(t);
  }, [ready, notif, profile, loans, cards, months, investments, tx, allocs, bills]);
  return null;
}

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.surface, primary: C.navy, text: C.ink, border: C.line } };
const sheet = { animation: 'slide_from_bottom' as const };

const navRef = createNavigationContainerRef<any>();

export function AppNavigator() {
  return (
    <NavigationContainer theme={theme} ref={navRef}>
      <ReminderSync />
      <SheetAutoSync />
      <ContactPrefsSync />
      <PendingOpen nav={navRef} />
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Add" component={AddEntryScreen} options={sheet} />
        <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade', animationDuration: 220 }} />
        <Stack.Screen name="Insights" component={InsightsScreen} />
        <Stack.Screen name="Lending" component={LendingScreen} />
        <Stack.Screen name="Import" component={ImportScreen} />
        <Stack.Screen name="ImportReview" component={ImportReviewScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} options={sheet} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Investments" component={InvestmentsScreen} />
        <Stack.Screen name="Markets" component={MarketsScreen} />
        <Stack.Screen name="Quote" component={QuoteScreen} />
        <Stack.Screen name="Report" component={ReportScreen} />
        <Stack.Screen name="CardActivity" component={CardActivityScreen} />
        <Stack.Screen name="Entries" component={ActivityScreen} />
        <Stack.Screen name="Bills" component={BillsScreen} />
        <Stack.Screen name="Backup" component={BackupScreen} />
        <Stack.Screen name="Contacts" component={ContactsScreen} />
        <Stack.Screen name="Contact" component={ContactScreen} />
        <Stack.Screen name="ContactFolder" component={ContactFolderScreen} />
        <Stack.Screen name="Duplicates" component={DuplicatesScreen} />
        <Stack.Screen name="ContactEdit" component={ContactEditScreen} />
        <Stack.Screen name="Dialer" component={DialerScreen} options={sheet} />
        <Stack.Screen name="Calls" component={CallsScreen} />
        <Stack.Screen name="Account" component={AccountScreen} />
        <Stack.Screen name="Allocation" component={AllocationScreen} />
        <Stack.Screen name="EditAlloc" component={EditAllocScreen} options={sheet} />
        <Stack.Screen name="PlanMonth" component={PlanMonthScreen} options={sheet} />
        <Stack.Screen name="StartMonth" component={StartMonthScreen} options={sheet} />
        <Stack.Screen name="AddCard" component={AddCardScreen} options={sheet} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
