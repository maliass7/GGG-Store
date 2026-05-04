import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { favoritesStore } from '../store/favoritesStore';

/**
 * Универсальная кнопка «Избранное».
 * Меняет состояние ТОЛЬКО при нажатии.
 */
type Props = {
  item: {
    id: string;
    name: string;
    price: number;
    oldPrice?: number;
    image: string;
  };
  size?: number;
  color?: string;
  activeColor?: string;
  style?: any;
};

export default function FavButton({ item, size = 24, color = '#000', activeColor = '#e11d48', style }: Props) {
  const [isFav, setIsFav] = useState(false);

  const handlePress = () => {
    favoritesStore.toggle({
      id: item.id,
      name: item.name,
      price: item.price,
      oldPrice: item.oldPrice,
      image: item.image,
    });
    setIsFav(!isFav);
  };

  return (
    <TouchableOpacity onPress={handlePress} style={style} activeOpacity={0.7}>
      <Ionicons
        name={isFav ? 'heart' : 'heart-outline'}
        size={size}
        color={isFav ? activeColor : color}
      />
    </TouchableOpacity>
  );
}
