import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type TextStyle } from 'react-native';

import { ThemedText, type ThemedTextProps } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export interface CopyExtraAction {
  id: string;
  label: string;
  value: string;
}

interface CopyableFieldProps {
  label: string;
  value: string;
  secondaryValue?: string;
  textType?: ThemedTextProps['type'];
  textColor?: ThemedTextProps['themeColor'];
  textStyle?: TextStyle;
  extraActions?: CopyExtraAction[];
}

export function CopyableField({
  label,
  value,
  secondaryValue,
  textType = 'default',
  textColor,
  textStyle,
  extraActions,
}: CopyableFieldProps) {
  const theme = useTheme();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(async (id: string, textToCopy: string) => {
    try {
      await Clipboard.setStringAsync(textToCopy);
      setCopiedId(id);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        setCopiedId(null);
      }, 1800);
    } catch {
      // Ignore clipboard write errors.
    }
  }, []);

  const mainCopied = copiedId === 'main';

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <ThemedText type="code" themeColor="textSecondary" style={styles.label}>
          {label}
        </ThemedText>

        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => handleCopy('main', value)}
            style={({ pressed }) => [
              styles.copyButton,
              { backgroundColor: theme.backgroundSelected },
              pressed && styles.pressed,
            ]}>
            <Ionicons
              name={mainCopied ? 'checkmark' : 'copy-outline'}
              size={14}
              color={mainCopied ? '#30a46c' : theme.text}
            />
            <ThemedText
              type="code"
              style={[styles.copyLabel, { color: mainCopied ? '#30a46c' : theme.text }]}>
              {mainCopied ? 'Copied' : 'Copy'}
            </ThemedText>
          </Pressable>

          {extraActions?.map((action) => {
            const isActionCopied = copiedId === action.id;
            return (
              <Pressable
                key={action.id}
                onPress={() => handleCopy(action.id, action.value)}
                style={({ pressed }) => [
                  styles.copyButton,
                  { backgroundColor: theme.backgroundSelected },
                  pressed && styles.pressed,
                ]}>
                <Ionicons
                  name={isActionCopied ? 'checkmark' : 'copy-outline'}
                  size={14}
                  color={isActionCopied ? '#30a46c' : theme.text}
                />
                <ThemedText
                  type="code"
                  style={[
                    styles.copyLabel,
                    { color: isActionCopied ? '#30a46c' : theme.text },
                  ]}>
                  {isActionCopied ? 'Copied' : action.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <ThemedText type={textType} themeColor={textColor} style={textStyle} selectable>
        {value}
      </ThemedText>

      {secondaryValue ? (
        <ThemedText type="small" themeColor="textSecondary" selectable>
          {secondaryValue}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  label: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.one + 2,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.two + 2,
    paddingVertical: Spacing.one,
    borderRadius: Spacing.three,
  },
  copyLabel: {
    fontSize: 12,
  },
  pressed: {
    opacity: 0.7,
  },
});
