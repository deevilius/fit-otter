import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { View } from 'react-native';
import { GUIDES } from '../content/exercises';
import { C } from '../lib/theme';
import { StillFigure } from './Figure';

/** Kleines Standbild einer Übung für Listen. Der Name steht daneben, deshalb liest der Screenreader es nicht vor. */
export const ExerciseThumb = memo(function ExerciseThumb({ id, height = 44 }: { id: string; height?: number }) {
  const guide = GUIDES[id];
  const width = height * 1.2;
  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }} aria-hidden importantForAccessibility="no-hide-descendants">
      {guide ? <StillFigure move={guide.move} height={height} /> : <Ionicons name="barbell-outline" size={height / 2} color={C.muted} />}
    </View>
  );
});
