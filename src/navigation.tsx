import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartColumn, House, Plus, PieChart, WalletCards } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F } from './theme';
import { tap } from './ui/kit';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { CardsScreen } from './screens/CardsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { PlanScreen } from './screens/PlanScreen';
import { AllocationScreen } from './screens/AllocationScreen';
import { EditAllocScreen } from './screens/EditAllocScreen';
import { PlanMonthScreen } from './screens/PlanMonthScreen';
import { CloseMonthScreen } from './screens/CloseMonthScreen';
import { AddCardScreen } from './screens/AddCardScreen';
import { AddEntryScreen } from './screens/AddEntryScreen';
import { LendingScreen } from './screens/LendingScreen';
import { ImportScreen } from './screens/ImportScreen';
import { TransactionsScreen } from './screens/TransactionsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  Home: { label: 'Home', Icon: House },
  Plan: { label: 'Allocations', Icon: PieChart },
  Cards: { label: 'Wallet', Icon: WalletCards },
  Insights: { label: 'Insights', Icon: ChartColumn },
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
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 64 }}>
        <View style={{ width: 52, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.mist : 'transparent' }}>
          <Icon size={21} color={on ? C.ink : C.ink3} strokeWidth={on ? 2.4 : 2} />
        </View>
        <Text style={{ fontFamily: on ? F.bold : F.semi, fontSize: 11, marginTop: 3, color: on ? C.ink : C.ink3 }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ backgroundColor: C.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#DCE0EA', paddingBottom: insets.bottom, flexDirection: 'row', paddingHorizontal: 6 }}>
      {item(0)}
      {item(1)}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 64 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="New entry" onPress={() => { tap(); navigation.getParent()?.navigate('Add'); }}
          style={({ pressed }) => ({ width: 52, height: 44, borderRadius: 16, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.92 : 1 }] })}>
          <Plus size={24} color="#fff" strokeWidth={2.6} />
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
      <Tab.Screen name="Plan" component={PlanScreen} />
      <Tab.Screen name="Cards" component={CardsScreen} />
      <Tab.Screen name="Insights" component={InsightsScreen} />
    </Tab.Navigator>
  );
}

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg, card: C.surface, primary: C.navy, text: C.ink, border: C.line } };

export function AppNavigator() {
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Add" component={AddEntryScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="Transactions" component={TransactionsScreen} />
        <Stack.Screen name="Lending" component={LendingScreen} />
        <Stack.Screen name="Import" component={ImportScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} />
        <Stack.Screen name="Allocation" component={AllocationScreen} />
        <Stack.Screen name="EditAlloc" component={EditAllocScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="PlanMonth" component={PlanMonthScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="CloseMonth" component={CloseMonthScreen} options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="AddCard" component={AddCardScreen} options={{ animation: 'slide_from_bottom' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
