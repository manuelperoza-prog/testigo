import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Home, Image as ImageIcon, LayoutGrid, User } from 'lucide-react-native';
import { usePalette } from '@/src/theme/usePalette';
import { ICON_STROKE, TYPO } from '@/src/theme/tokens';

function TabBarIconWrap({
  focused,
  color,
  children,
}: {
  focused: boolean;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.iconWrap}>
      {focused ? (
        <View style={[styles.activeBar, { backgroundColor: color }]} />
      ) : null}
      {children}
    </View>
  );
}

export default function TabsLayout() {
  const p = usePalette();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: p.accent,
        tabBarInactiveTintColor: p.textMuted,
        tabBarStyle: {
          backgroundColor: p.bgElevated,
          borderTopColor: p.borderHairline,
          borderTopWidth: 1,
          height: 68,
          paddingBottom: 10,
          paddingTop: 4,
        },
        tabBarLabelStyle: {
          fontFamily: TYPO.family.mono,
          fontSize: TYPO.size.monoSm,
          letterSpacing: 0.6,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'HOY',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIconWrap focused={focused} color={p.accent}>
              <Home size={20} color={color} strokeWidth={ICON_STROKE} />
            </TabBarIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="photos"
        options={{
          title: 'FOTOS',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIconWrap focused={focused} color={p.accent}>
              <ImageIcon size={20} color={color} strokeWidth={ICON_STROKE} />
            </TabBarIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="widget"
        options={{
          title: 'WIDGET',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIconWrap focused={focused} color={p.accent}>
              <LayoutGrid size={20} color={color} strokeWidth={ICON_STROKE} />
            </TabBarIconWrap>
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'PERFIL',
          tabBarIcon: ({ color, focused }) => (
            <TabBarIconWrap focused={focused} color={p.accent}>
              <User size={20} color={color} strokeWidth={ICON_STROKE} />
            </TabBarIconWrap>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 52,
    height: 28,
    position: 'relative',
  },
  activeBar: {
    position: 'absolute',
    top: -8,
    width: 28,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
});
