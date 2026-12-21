import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartPie, CreditCard, House, Plus, UserRound } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { C, F } from './theme';
import { tap } from './ui/kit';
import { HomeScreen } from './screens/HomeScreen';
import { InsightsScreen } from './screens/InsightsScreen';
import { CardsScreen } from './screens/CardsScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { AddEntryScreen } from './screens/AddEntryScreen';
import { LendingScreen } from './screens/LendingScreen';
import { ImportScreen } from './screens/ImportScreen';
import { TransactionsScreen } from './screens/TransactionsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const TABS: Record<string, { label: string; Icon: LucideIcon }> = {
  Home: { label: 'Home', Icon: House },
  Insights: { label: 'Insights', Icon: ChartPie },
  Cards: { label: 'Cards', Icon: CreditCard },
  Profile: { label: 'Profile', Icon: UserRound },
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
        <View style={{ position: 'absolute', top: 0, width: 22, height: 2.5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: on ? C.navy : 'transparent' }} />
        <Icon size={22} color={on ? C.navy : C.ink3} strokeWidth={on ? 2 : 1.6} />
        <Text style={{ fontFamily: on ? F.med : F.reg, fontSize: 11, marginTop: 4, color: on ? C.navy : C.ink3 }}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={{ backgroundColor: C.surface, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#DCE0EA', paddingBottom: insets.bottom, flexDirection: 'row', paddingHorizontal: 6 }}>
      {item(0)}
      {item(1)}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 60 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="New entry" onPress={() => { tap(); navigation.getParent()?.navigate('Add'); }}
          style={({ pressed }) => ({ width: 48, height: 40, borderRadius: 14, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Plus size={22} color="#fff" strokeWidth={2} />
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
      <Tab.Screen name="Insights" component={InsightsScreen} />
      <Tab.Screen name="Cards" component={CardsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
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
      </Stack.Navigator>
    </NavigationContainer>
  );
}
