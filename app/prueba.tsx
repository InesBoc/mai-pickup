
import React from 'react';
import { View, Text, Pressable, Alert } from 'react-native';

export default function PruebaScreen() {
  return (
    <View style={{
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: '#FFF0F5',
      gap: 25,
    }}>
      <Text style={{ fontSize: 24 }}>
        Prueba de MAI Cosmetics
      </Text>

      <Pressable
        onPress={() => Alert.alert('Funciona', 'React Native responde')}
        style={{
          backgroundColor: '#C2185B',
          padding: 20,
          borderRadius: 15,
        }}
      >
        <Text style={{ color: 'white', fontSize: 18 }}>
          PROBAR PRESSABLE
        </Text>
      </Pressable>

      <Text
        onPress={() => window.alert('Funciona el Text')}
        style={{ fontSize: 18, color: '#C2185B' }}
      >
        PROBAR TEXTO CLICKEABLE
      </Text>
    </View>
  );
}
