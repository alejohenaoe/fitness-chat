import { Tabs } from 'expo-router';
import { View, Text, Platform } from 'react-native';

function TabIcon({ name, focused }: { name: string; focused: boolean }) {
  const icons: Record<string, string> = {
    hoy: '◉',
    progreso: '▦',
    diario: '▤',
    perfil: '◎',
  };
  return (
    <View className="items-center">
      <Text className={`text-xl ${focused ? 'text-ink' : 'text-muted'}`}>
        {icons[name] ?? '●'}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#16181D',
        tabBarInactiveTintColor: '#76756E',
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2DFD6',
          borderTopWidth: 1,
          paddingBottom: Platform.OS === 'ios' ? 24 : 8,
          paddingTop: 8,
          height: Platform.OS === 'ios' ? 84 : 60,
        },
        tabBarLabelStyle: {
          fontFamily: 'Barlow_400Regular',
          fontSize: 11,
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="hoy"
        options={{
          title: 'Hoy',
          tabBarIcon: ({ focused }) => <TabIcon name="hoy" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="progreso"
        options={{
          title: 'Progreso',
          tabBarIcon: ({ focused }) => <TabIcon name="progreso" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="diario"
        options={{
          title: 'Diario',
          tabBarIcon: ({ focused }) => <TabIcon name="diario" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ focused }) => <TabIcon name="perfil" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
