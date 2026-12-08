import { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type ImageStyle,
  type StyleProp,
} from 'react-native';

import { getPlantPreviewPhoto } from '@/api/plantApi';
import { colors } from '@/theme/colors';

type Props = {
  plantId: string;
  photo: ImageSourcePropType | null;
  style: StyleProp<ImageStyle>;
  accessibilityLabel: string;
};

export function PlantPreviewPhoto({
  plantId,
  photo,
  style,
  accessibilityLabel,
}: Props) {
  const [resolvedPhoto, setResolvedPhoto] = useState<{
    plantId: string;
    photo: ImageSourcePropType | null;
  } | null>(null);
  const [failedPlantId, setFailedPlantId] = useState<string | null>(null);
  const displayPhoto = photo ??
    (resolvedPhoto?.plantId === plantId ? resolvedPhoto.photo : null);

  useEffect(() => {
    if (photo) return;
    let active = true;

    getPlantPreviewPhoto(plantId)
      .then((uri) => {
        if (active) {
          setResolvedPhoto({
            plantId,
            photo: uri ? { uri } : null,
          });
        }
      })
      .catch(() => {
        if (active) {
          setResolvedPhoto({ plantId, photo: null });
        }
      });

    return () => {
      active = false;
    };
  }, [plantId, photo]);

  if (!displayPhoto || failedPlantId === plantId) {
    return <View style={[style, styles.placeholder]} accessibilityLabel={`${accessibilityLabel} unavailable`} />;
  }

  return (
    <Image
      source={displayPhoto}
      style={style}
      resizeMode="cover"
      accessibilityLabel={accessibilityLabel}
      onError={() => setFailedPlantId(plantId)}
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    backgroundColor: colors.paleGreen,
  },
});
