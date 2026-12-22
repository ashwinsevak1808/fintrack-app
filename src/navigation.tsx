import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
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
import { AccountScreen } from './screens/AccountScreen';
import { AllocationScreen } from './screens/AllocationScreen';
import { EditAllocScreen } from './screens/EditAllocScreen';
import { PlanMonthScreen } from './screens/PlanMonthScreen';
import { StartMonthScreen } from './screens/StartMonthScreen';
import { AddCardScreen } from './screens/AddCardScreen';
import { AddEntryScreen } from './screens/AddEntryScreen';
import { LendingScreen } from './screens/LendingScreen';
import { ImportScreen } from './screens/ImportScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  Home: { label: 'Home', Icon: House },
  Activity: { label: 'Activity', Icon: ReceiptText },
  Plan: { label: 'Allocations', Icon: PieChart },
  Wallet: { label: 'Wallet', Icon: WalletCards },
};

// Docked bar: full width, flush with the bottom edge, hairline on top.
function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const item = (index: number) => {
    const route = state.routes[index];
    const { label, Icon } = TABS[route.name];
    const on = state.index === index;
    return (
      <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={label}
        onPress={() => {
          const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!on && !e.defaultPrevented) { tap(); navigation.navigate(route.name); }
        }}
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 60 }}>
        <View style={{ width: 48, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.mist : 'transparent' }}>
          <Icon size={20} color={on ? C.navy : C.ink3} strokeWidth={on ? 2.4 : 2} />
        </View>
        <Text style={{ fontFamily: on ? F.bold : F.semi, fontSize: 10.5, marginTop: 3, color: on ? C.navy : C.ink3 }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ backgroundColor: C.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#DCE0EA', paddingBottom: insets.bottom, flexDirection: 'row', paddingHorizontal: 4 }}>
      {item(0)}
      {item(1)}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 60 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="New entry" onPress={() => { tap(); navigation.getParent()?.navigate('Add'); }}
          style={({ pressed }) => ({ width: 48, height: 40, borderRadius: 14, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }],
            shadowColor: C.navy, shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 })}>
          <Plus size={22} color="#fff" strokeWidth={2.6} />
        </Pressable>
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
  const { notif, profile, loans, cards, months, ready } = useStore();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => { syncSchedule({ notif, profile, loans, cards, months }).catch(() => {}); }, 800);
    return () => clearTimeout(t);
  }, [ready, notif, profile, loans, cards, months]);
  return null;
}

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.surface, primary: C.navy, text: C.ink, border: C.line } };
const sheet = { animation: 'slide_from_bottom' as const };

export function AppNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <ReminderSync />
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Add" component={AddEntryScreen} options={sheet} />
        <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade', animationDuration: 220 }} />
        <Stack.Screen name="Insights" component={InsightsScreen} />
        <Stack.Screen name="Lending" component={LendingScreen} />
        <Stack.Screen name="Import" component={ImportScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} options={sheet} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Investments" component={InvestmentsScreen} />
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
