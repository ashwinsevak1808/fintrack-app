import React from 'react';
import { BottomTabBarProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ContactsBar } from './ui';
import { PeopleTab } from './People';
import { InsightsTab, RecentsTab } from './Calls';
import { FoldersTab } from './Folders';

export { ContactPage } from './ContactPage';
export { Dialer } from './Dialer';
export { EditContact } from './EditContact';
export { FolderScreen, SortFoldersScreen } from './Folders';
export { ToastHost } from './ui';

const Tab = createBottomTabNavigator();

function Bar({ state, navigation, descriptors }: BottomTabBarProps) {
  const route = state.routes[state.index];
  if ((descriptors[route.key].options.tabBarStyle as any)?.display === 'none') return null;
  return <ContactsBar current={route.name} go={(n) => navigation.navigate(n)} dial={() => navigation.getParent()?.navigate('Dialer')} />;
}

// The contact book: its own app inside FinTrack, with its own bottom bar and the dial pad in the middle.
export function ContactsHome({ route }: any) {
  return (
    <Tab.Navigator initialRouteName={route.params?.screen ?? 'People'} tabBar={(props) => <Bar {...props} />} screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Tab.Screen name="People" component={PeopleTab} />
      <Tab.Screen name="Recents" component={RecentsTab} />
      <Tab.Screen name="Folders" component={FoldersTab} />
      <Tab.Screen name="Insights" component={InsightsTab} />
    </Tab.Navigator>
  );
}
