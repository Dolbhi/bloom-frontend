import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { colors } from '@/theme/colors';

type MapBottomSheetProps = {
  children: ReactNode;
  collapsedHeight: number;
  expandedHeight: number;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
};

export function MapBottomSheet({
  children,
  collapsedHeight,
  expandedHeight,
  expanded,
  onExpandedChange,
}: MapBottomSheetProps) {
  const [height] = useState(() => new Animated.Value(collapsedHeight));
  const [isAtTop, setIsAtTop] = useState(true);

  useEffect(() => {
    Animated.spring(height, {
      toValue: expanded ? expandedHeight : collapsedHeight,
      damping: 26,
      stiffness: 220,
      overshootClamping: true,
      useNativeDriver: false,
    }).start();
  }, [collapsedHeight, expanded, expandedHeight, height]);

  const panResponder = useMemo(() => {
    let dragStartHeight = collapsedHeight;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 5,
      onPanResponderGrant: () => {
        height.stopAnimation((currentHeight) => {
          dragStartHeight = currentHeight;
        });
      },
      onPanResponderMove: (_event, gesture) => {
        const nextHeight = dragStartHeight - gesture.dy;
        height.setValue(Math.min(expandedHeight, Math.max(collapsedHeight, nextHeight)));
      },
      onPanResponderRelease: (_event, gesture) => {
        if (!expanded) {
          onExpandedChange(gesture.dy < -5 || gesture.vy < -0.3);
          return;
        }
        const projectedHeight = dragStartHeight - gesture.dy - gesture.vy * 100;
        onExpandedChange(projectedHeight >= (collapsedHeight + expandedHeight) / 2);
      },
      onPanResponderTerminate: () => {
        onExpandedChange(expanded);
      },
    });
  }, [collapsedHeight, expanded, expandedHeight, height, onExpandedChange]);

  const contentGesture = useMemo(() => {
    let dragStartHeight = collapsedHeight;
    const panResponder = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponderCapture: (_event, gesture) => (
        expanded
          ? isAtTop && gesture.dy > 5
          : gesture.dy < -5
      ),
      onPanResponderGrant: () => {
        height.stopAnimation((currentHeight) => {
          dragStartHeight = currentHeight;
        });
      },
      onPanResponderMove: (_event, gesture) => {
        const nextHeight = dragStartHeight - gesture.dy;
        height.setValue(Math.min(expandedHeight, Math.max(collapsedHeight, nextHeight)));
      },
      onPanResponderRelease: (_event, gesture) => {
        const projectedHeight = dragStartHeight - gesture.dy - gesture.vy * 100;
        onExpandedChange(projectedHeight >= (collapsedHeight + expandedHeight) / 2);
      },
      onPanResponderTerminate: () => onExpandedChange(expanded),
    });
    return {
      panHandlers: panResponder.panHandlers,
    };
  }, [collapsedHeight, expanded, expandedHeight, height, isAtTop, onExpandedChange]);

  return (
    <Animated.View style={[styles.sheet, { height }]}>
      <View {...panResponder.panHandlers}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expanded ? 'Collapse map details' : 'Expand map details'}
          accessibilityState={{ expanded }}
          onPress={() => onExpandedChange(!expanded)}
          style={styles.handleTouch}
        >
          <View style={styles.handle} />
        </Pressable>
      </View>
      <View style={styles.scrollRegion} {...contentGesture.panHandlers}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          nestedScrollEnabled
          keyboardShouldPersistTaps="handled"
          onScroll={(event) => {
            const nextIsAtTop = event.nativeEvent.contentOffset.y <= 1;
            setIsAtTop((current) => current === nextIsAtTop ? current : nextIsAtTop);
          }}
          scrollEventThrottle={16}
          scrollEnabled={expanded}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 20,
    overflow: 'hidden',
    borderTopLeftRadius: Radii[24],
    borderTopRightRadius: Radii[24],
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: colors.border,
    backgroundColor: colors.white,
    elevation: 24,
    shadowColor: colors.deepPlum,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
  },
  handleTouch: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: Radii[8],
    backgroundColor: colors.border,
  },
  scrollRegion: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.twelve,
  },
});
