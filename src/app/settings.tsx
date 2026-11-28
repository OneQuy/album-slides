import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { useSettings } from '@/context/settings-context';
import { useTheme } from '@/hooks/use-theme';
import {
  ALBUM_COUNT_PRESETS,
  ARTWORK_SIZE_PRESETS,
  CARD_RATIO_PRESETS,
  DEFAULT_TOPIC_PROMPT,
  MAX_ALBUM_COUNT,
  MIN_ALBUM_COUNT,
  MOBILE_COLUMNS_PRESETS,
  MODEL_PRESETS,
  STOREFRONT_PRESETS,
  TEMPERATURE_PRESETS,
  WEB_COLUMNS_PRESETS,
} from '@/types/settings';

export default function SettingsScreen() {
  const theme = useTheme();
  const { settings, updateSettings, resetSettings } = useSettings();

  const inputStyle = [
    styles.input,
    {
      backgroundColor: theme.background,
      color: theme.text,
      borderColor: theme.backgroundSelected,
    },
  ];

  const decrementCount = () => {
    if (settings.albumCount > MIN_ALBUM_COUNT) {
      updateSettings({ albumCount: settings.albumCount - 1 });
    }
  };

  const incrementCount = () => {
    if (settings.albumCount < MAX_ALBUM_COUNT) {
      updateSettings({ albumCount: settings.albumCount + 1 });
    }
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <ThemedText type="subtitle">Settings</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Configure AI generation and Apple Music options. Changes save automatically.
              </ThemedText>
            </View>

            {/* Number of Albums */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Number of Albums</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {MIN_ALBUM_COUNT}–{MAX_ALBUM_COUNT}
                </ThemedText>
              </View>

              <View style={styles.stepperRow}>
                <Pressable
                  onPress={decrementCount}
                  disabled={settings.albumCount <= MIN_ALBUM_COUNT}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.albumCount <= MIN_ALBUM_COUNT) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    −
                  </ThemedText>
                </Pressable>

                <ThemedText type="subtitle" style={styles.stepperValue}>
                  {settings.albumCount}
                </ThemedText>

                <Pressable
                  onPress={incrementCount}
                  disabled={settings.albumCount >= MAX_ALBUM_COUNT}
                  style={({ pressed }) => [
                    styles.stepperButton,
                    { backgroundColor: theme.backgroundSelected },
                    (pressed || settings.albumCount >= MAX_ALBUM_COUNT) && styles.dimmed,
                  ]}>
                  <ThemedText type="default" style={styles.stepperButtonText}>
                    +
                  </ThemedText>
                </Pressable>
              </View>

              <View style={styles.chipsRow}>
                {ALBUM_COUNT_PRESETS.map((count) => {
                  const selected = settings.albumCount === count;
                  return (
                    <Pressable
                      key={count}
                      onPress={() => updateSettings({ albumCount: count })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {count} albums
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* AI Model */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">AI Model (OpenRouter)</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Enter any OpenRouter model ID or pick a preset below.
              </ThemedText>
              <TextInput
                value={settings.openRouterModel}
                onChangeText={(text) => updateSettings({ openRouterModel: text })}
                placeholder="openai/gpt-4o-mini"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {MODEL_PRESETS.map((model) => {
                  const selected = settings.openRouterModel.trim() === model;
                  return (
                    <Pressable
                      key={model}
                      onPress={() => updateSettings({ openRouterModel: model })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="code"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {model}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Temperature */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Creativity (Temperature)</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.temperature}
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {TEMPERATURE_PRESETS.map((preset) => {
                  const selected = settings.temperature === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      onPress={() => updateSettings({ temperature: preset.value })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Topic Prompt */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Topic Prompt</ThemedText>
                <Pressable
                  onPress={() => updateSettings({ topicPrompt: DEFAULT_TOPIC_PROMPT })}
                  style={({ pressed }) => pressed && styles.dimmed}>
                  <ThemedText type="linkPrimary">Reset Prompt</ThemedText>
                </Pressable>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Use <ThemedText type="code">{'{{albumCount}}'}</ThemedText> to automatically insert
                your configured album count.
              </ThemedText>
              <TextInput
                value={settings.topicPrompt}
                onChangeText={(text) => updateSettings({ topicPrompt: text })}
                multiline
                textAlignVertical="top"
                placeholder="Enter system prompt..."
                placeholderTextColor={theme.textSecondary}
                style={[inputStyle, styles.promptInput]}
              />
            </View>

            {/* Apple Music Storefront & Artwork */}
            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Apple Music Storefront</ThemedText>
              <TextInput
                value={settings.appleMusicStorefront}
                onChangeText={(text) =>
                  updateSettings({ appleMusicStorefront: text.toLowerCase() })
                }
                placeholder="us"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={5}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {STOREFRONT_PRESETS.map((code) => {
                  const selected = settings.appleMusicStorefront.trim().toLowerCase() === code;
                  return (
                    <Pressable
                      key={code}
                      onPress={() => updateSettings({ appleMusicStorefront: code })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="code"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {code.toUpperCase()}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Card Color Mode</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.useArtworkColors ? 'Color' : 'No Color'}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Use Apple Music artwork colors (bgColor, textColor1–3) or keep a neutral dark card.
              </ThemedText>
              <View style={styles.chipsRow}>
                <Pressable
                  onPress={() => updateSettings({ useArtworkColors: true })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: settings.useArtworkColors
                        ? theme.text
                        : theme.backgroundSelected,
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: settings.useArtworkColors ? theme.background : theme.text }}>
                    Color
                  </ThemedText>
                </Pressable>

                <Pressable
                  onPress={() => updateSettings({ useArtworkColors: false })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: !settings.useArtworkColors
                        ? theme.text
                        : theme.backgroundSelected,
                    },
                  ]}>
                  <ThemedText
                    type="small"
                    style={{ color: !settings.useArtworkColors ? theme.background : theme.text }}>
                    No Color
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Card Aspect Ratio (W/H)</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.cardAspectRatio}
                </ThemedText>
              </View>
              <ThemedText type="small" themeColor="textSecondary">
                Pick a preset or enter a custom width/height ratio (e.g. 4/5, 3/4, 9/16).
              </ThemedText>
              <TextInput
                value={settings.cardAspectRatio}
                onChangeText={(text) => updateSettings({ cardAspectRatio: text })}
                placeholder="4/5"
                placeholderTextColor={theme.textSecondary}
                autoCapitalize="none"
                autoCorrect={false}
                style={inputStyle}
              />
              <View style={styles.chipsRow}>
                {CARD_RATIO_PRESETS.map((preset) => {
                  const selected = settings.cardAspectRatio.trim() === preset.value;
                  return (
                    <Pressable
                      key={preset.value}
                      onPress={() => updateSettings({ cardAspectRatio: preset.value })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {preset.label}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <ThemedText type="smallBold">Items per Row</ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Configure how many album cards appear per row on Web and Mobile.
              </ThemedText>

              <View style={styles.sectionHeader}>
                <ThemedText type="small">Web</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.webColumns} / row
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {WEB_COLUMNS_PRESETS.map((cols) => {
                  const selected = settings.webColumns === cols;
                  return (
                    <Pressable
                      key={`web-${cols}`}
                      onPress={() => updateSettings({ webColumns: cols })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {cols}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.sectionHeader}>
                <ThemedText type="small">Mobile</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.mobileColumns} / row
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {MOBILE_COLUMNS_PRESETS.map((cols) => {
                  const selected = settings.mobileColumns === cols;
                  return (
                    <Pressable
                      key={`mobile-${cols}`}
                      onPress={() => updateSettings({ mobileColumns: cols })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {cols}
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.section, { backgroundColor: theme.backgroundElement }]}>
              <View style={styles.sectionHeader}>
                <ThemedText type="smallBold">Cover Artwork Size</ThemedText>
                <ThemedText type="code" themeColor="textSecondary">
                  {settings.artworkSize}×{settings.artworkSize}px
                </ThemedText>
              </View>
              <View style={styles.chipsRow}>
                {ARTWORK_SIZE_PRESETS.map((size) => {
                  const selected = settings.artworkSize === size;
                  return (
                    <Pressable
                      key={size}
                      onPress={() => updateSettings({ artworkSize: size })}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: selected ? theme.text : theme.backgroundSelected,
                        },
                      ]}>
                      <ThemedText
                        type="small"
                        style={{ color: selected ? theme.background : theme.text }}>
                        {size}px
                      </ThemedText>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Reset All */}
            <Pressable
              onPress={resetSettings}
              style={({ pressed }) => [
                styles.resetAllButton,
                { borderColor: theme.backgroundSelected },
                pressed && styles.dimmed,
              ]}>
              <ThemedText type="smallBold" style={styles.resetAllText}>
                Reset All Settings to Defaults
              </ThemedText>
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    alignItems: 'center',
  },
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.five,
    gap: Spacing.three,
  },
  header: {
    gap: Spacing.one,
  },
  section: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: Spacing.two,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: {
    fontSize: 22,
    fontWeight: '700',
  },
  stepperValue: {
    minWidth: 40,
    textAlign: 'center',
    fontSize: 28,
    lineHeight: 34,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + 2,
    borderRadius: Spacing.four,
  },
  input: {
    borderWidth: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + 2,
    fontSize: 15,
  },
  promptInput: {
    minHeight: 180,
    lineHeight: 20,
  },
  resetAllButton: {
    borderWidth: 1,
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetAllText: {
    color: '#e5484d',
  },
  dimmed: {
    opacity: 0.55,
  },
});
